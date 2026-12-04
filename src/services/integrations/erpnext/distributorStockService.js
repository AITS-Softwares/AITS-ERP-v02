import dbConnect from "@/lib/db";
import DistributorDispatchStockLine from "@/models/DistributorDispatchStockLine";
import DistributorDispatchStockState from "@/models/DistributorDispatchStockState";
import { buildERPNextConfig, resolveERPNextConnection } from "@/services/integrations/erpnext/connectionService";
import { erpnextRequestWithConfig } from "@/services/integrations/erpnext/erpnextClient";

const TTL = 10 * 60 * 1000;
const ERP_PAGE_SIZE = 500;
const READ_CONCURRENCY = 10;
const value = (input) => Number.isFinite(Number(input)) ? Number(input) : 0;
const text = (input) => String(input || "").trim();
function escapeRegex(input) { return String(input || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

function customerMappingError() {
  const error = new Error("This distributor account is not mapped to an ERPNext Customer");
  error.statusCode = 409;
  return error;
}

async function listSubmittedDeliveryNotes(config, customerCode, start) {
  const params = new URLSearchParams({
    fields: JSON.stringify(["name", "posting_date", "posting_time", "customer", "customer_name", "status", "modified"]),
    filters: JSON.stringify([
      ["Delivery Note", "customer", "=", customerCode],
      ["Delivery Note", "docstatus", "=", 1],
      ["Delivery Note", "is_return", "=", 0],
    ]),
    limit_page_length: String(ERP_PAGE_SIZE),
    limit_start: String(start),
    order_by: "posting_date desc, posting_time desc, name desc",
  });
  const response = await erpnextRequestWithConfig(config, `/api/resource/Delivery%20Note?${params}`, { method: "GET" });
  return Array.isArray(response?.data) ? response.data : [];
}

async function readDeliveryNote(config, name) {
  const response = await erpnextRequestWithConfig(
    config,
    `/api/resource/Delivery%20Note/${encodeURIComponent(name)}`,
    { method: "GET" }
  );
  return response?.data || null;
}

async function mapWithConcurrency(items, concurrency, mapper) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await mapper(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results;
}

async function sync(session, customerCode) {
  const { companyId } = session;
  const connection = await resolveERPNextConnection({ companyId });
  if (!connection) throw new Error("ERPNext connection is not configured");
  const config = buildERPNextConfig(connection), syncedAt = new Date();
  const stateFilter = { companyId, customerCode };
  await DistributorDispatchStockState.findOneAndUpdate(stateFilter, { $set: { status: "syncing", lastError: "" } }, { upsert: true });

  try {
    let start = 0, deliveryNotes = [];
    while (true) {
      const page = await listSubmittedDeliveryNotes(config, customerCode, start);
      deliveryNotes.push(...page);
      if (page.length < ERP_PAGE_SIZE) break;
      start += page.length;
    }

    const details = await mapWithConcurrency(deliveryNotes, READ_CONCURRENCY, (delivery) => readDeliveryNote(config, delivery.name));
    const mapped = details.filter(Boolean).flatMap((delivery) => {
      if (Number(delivery.docstatus) !== 1 || Number(delivery.is_return || 0) !== 0 || text(delivery.customer) !== customerCode) return [];
      return (Array.isArray(delivery.items) ? delivery.items : [])
        .filter((item) => text(item.item_code))
        .map((item, index) => ({
          companyId,
          customerCode,
          deliveryNote: text(delivery.name),
          lineId: text(item.name) || `${text(delivery.name)}-${index + 1}`,
          postingDate: text(delivery.posting_date),
          itemCode: text(item.item_code),
          itemName: text(item.item_name),
          warehouseCode: text(item.warehouse),
          dispatchedQty: value(item.stock_qty ?? item.qty),
          uom: text(item.stock_uom || item.uom),
          salesOrder: text(item.against_sales_order || delivery.against_sales_order),
          status: "Submitted",
          syncedAt,
        }));
    });

    for (let index = 0; index < mapped.length; index += 500) {
      await DistributorDispatchStockLine.bulkWrite(mapped.slice(index, index + 500).map((row) => ({
        updateOne: {
          filter: { companyId, customerCode, deliveryNote: row.deliveryNote, lineId: row.lineId },
          update: { $set: row },
          upsert: true,
        },
      })));
    }

    await DistributorDispatchStockLine.deleteMany({ companyId, customerCode, syncedAt: { $lt: syncedAt } });
    await DistributorDispatchStockState.findOneAndUpdate(stateFilter, { $set: { lastSyncedAt: new Date(), recordCount: mapped.length, status: "ready", lastError: "" } }, { upsert: true });
  } catch (error) {
    await DistributorDispatchStockState.findOneAndUpdate(stateFilter, { $set: { status: "failed", lastError: error.message || "Dispatch stock sync failed" } }, { upsert: true });
    throw error;
  }
}

async function ensure(session, customerCode) {
  await dbConnect();
  const state = await DistributorDispatchStockState.findOne({ companyId: session.companyId, customerCode }).lean();
  if (!(state?.status === "ready" && state.lastSyncedAt && Date.now() - new Date(state.lastSyncedAt).getTime() < TTL)) await sync(session, customerCode);
}

export async function getDistributorStock(session, { page = 1, pageSize = 20, search = "", warehouse = "" } = {}) {
  const customerCode = text(session.erpCustomer?.name);
  if (!customerCode) throw customerMappingError();

  await ensure(session, customerCode);
  const safePage = Math.max(1, Number(page) || 1), safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 20));
  const filter = { companyId: session.companyId, customerCode };
  if (warehouse) filter.warehouseCode = warehouse;
  if (search.trim()) {
    const term = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ deliveryNote: term }, { itemCode: term }, { itemName: term }, { warehouseCode: term }, { salesOrder: term }];
  }

  const [items, total, warehouses, state] = await Promise.all([
    DistributorDispatchStockLine.find(filter).sort({ postingDate: -1, deliveryNote: -1, lineId: 1 }).skip((safePage - 1) * safePageSize).limit(safePageSize).lean(),
    DistributorDispatchStockLine.countDocuments(filter),
    DistributorDispatchStockLine.distinct("warehouseCode", { companyId: session.companyId, customerCode }),
    DistributorDispatchStockState.findOne({ companyId: session.companyId, customerCode }).lean(),
  ]);
  return { items, total, page: safePage, pageSize: safePageSize, warehouses: warehouses.filter(Boolean).sort(), syncedAt: state?.lastSyncedAt || null, customerCode };
}
