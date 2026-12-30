export const runtime = "nodejs";
import { NextResponse } from "next/server";
import dbConnect from "@/lib/db";
import { getDistributorAdminSession } from "@/lib/distributorAdminAuth";
import DistributorAccount from "@/models/DistributorAccount";
import { buildDistributorConnectedAppData } from "@/services/integrations/erpnext/distributorAppService";
import mongoose from "mongoose";
import { getDistributorCatalogue, getDistributorCatalogueItem } from "@/services/integrations/erpnext/distributorCatalogService";
import { getDistributorStock } from "@/services/integrations/erpnext/distributorStockService";
import { buildERPNextConfig, resolveERPNextConnection } from "@/services/integrations/erpnext/connectionService";
import { erpnextRequestWithConfig } from "@/services/integrations/erpnext/erpnextClient";

export async function GET(req) {
  const admin = getDistributorAdminSession(req);
  if (!admin) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  const params = new URL(req.url).searchParams;
  const ids = params.getAll("accountId");
  if (ids.length !== 1 || ids.some((id) => !mongoose.isValidObjectId(id))) return NextResponse.json({ message: "Select one distributor." }, { status: 400 });
  try {
    await dbConnect();
    const accounts = await DistributorAccount.find({ companyId: admin.companyId, _id: { $in: ids } }).lean();
    if (accounts.length !== new Set(ids).size) return NextResponse.json({ message: "One or more distributors are unavailable." }, { status: 403 });
    const connection = await resolveERPNextConnection({ companyId: admin.companyId });
    if (!connection) return NextResponse.json({ message: "Configure an active ERPNext connection first." }, { status: 400 });
    const config = buildERPNextConfig(connection);
    const view = params.get("view");
    if (view === "products" || view === "stock" || view === "product-detail") {
      const account = accounts[0];
      if (!account.erpCustomerName) return NextResponse.json({ message: "ERPNext customer mapping is missing." }, { status: 409 });
      const response = await erpnextRequestWithConfig(config, `/api/resource/Customer/${encodeURIComponent(account.erpCustomerName)}`, { method: "GET" });
      if (response?.data?.name !== account.erpCustomerName) return NextResponse.json({ message: "ERPNext customer mapping could not be verified." }, { status: 409 });
      if (view === "product-detail") {
        const itemCode = params.get("itemCode") || "";
        if (!itemCode) return NextResponse.json({ message: "Item code is required." }, { status: 400 });
        const product = await getDistributorCatalogueItem(admin.companyId, itemCode);
        if (!product) return NextResponse.json({ message: "Product not found." }, { status: 404 });
        return NextResponse.json({ success: true, product });
      }
      const options = { page: params.get("page"), pageSize: 20, search: params.get("search") || "" };
      const data = view === "products"
        ? await getDistributorCatalogue(admin.companyId, { ...options, itemGroup: params.get("filter") || "" })
        : await getDistributorStock({ companyId: admin.companyId, account, erpCustomer: response.data }, { ...options, warehouse: params.get("filter") || "" });
      return NextResponse.json({ success: true, data });
    }
    if (view) return NextResponse.json({ message: "Unknown workspace view." }, { status: 400 });
    const results = await Promise.all(accounts.map(async (account) => {
      try {
        if (!account.erpCustomerName) throw new Error("ERPNext customer mapping is missing.");
        const customer = await erpnextRequestWithConfig(config, `/api/resource/Customer/${encodeURIComponent(account.erpCustomerName)}`, { method: "GET" });
        if (customer?.data?.name !== account.erpCustomerName) throw new Error("ERPNext customer mapping could not be verified.");
        const data = await buildDistributorConnectedAppData({ companyId: admin.companyId, account, user: {}, strictCustomerMapping: true });
        return { id: String(account._id), name: account.displayName, code: account.distributorCode, data };
      } catch (error) {
        return { id: String(account._id), name: account.displayName, code: account.distributorCode, error: error.message || "Unable to load distributor data." };
      }
    }));
    return NextResponse.json({ success: true, results });
  } catch (error) {
    console.error("Admin distributor workspace error:", error);
    return NextResponse.json({ message: "Unable to load distributor data." }, { status: 500 });
  }
}
