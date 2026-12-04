import dbConnect from "@/lib/db";
import DistributorCatalogItem from "@/models/DistributorCatalogItem";
import DistributorCatalogState from "@/models/DistributorCatalogState";
import { buildERPNextConfig, resolveERPNextConnection } from "@/services/integrations/erpnext/connectionService";
import { erpnextRequestWithConfig } from "@/services/integrations/erpnext/erpnextClient";

const CACHE_TTL_MS = 10 * 60 * 1000;
const ERP_PAGE_SIZE = 500;
const DISTRIBUTOR_WAREHOUSE = "Unit-3 Gundale - VCIPL";
const DISTRIBUTOR_ITEM_TYPE = "Finished Goods";
const CATALOGUE_SCHEMA_VERSION = 5;
const syncInFlight = new Map();

function query(options = {}) {
  const params = new URLSearchParams({ fields: JSON.stringify(options.fields || []) });
  if (options.filters?.length) params.set("filters", JSON.stringify(options.filters));
  if (options.limitStart) params.set("limit_start", String(options.limitStart));
  params.set("limit_page_length", String(options.limit || ERP_PAGE_SIZE));
  params.set("order_by", options.orderBy || "item_name asc");
  return `?${params.toString()}`;
}

async function list(config, doctype, options) {
  const payload = await erpnextRequestWithConfig(config, `/api/resource/${encodeURIComponent(doctype)}${query(options)}`, { method: "GET" });
  return Array.isArray(payload?.data) ? payload.data : [];
}

function mapItem(item, syncedAt, baseUrl) {
  const image = String(item.image || "").trim();
  return {
    itemCode: String(item.item_code || item.name || "").trim(),
    itemName: String(item.item_name || item.item_code || item.name || "").trim(),
    itemGroup: String(item.item_group || "").trim(),
    itemType: String(item.custom_item_type || "").trim(),
    isSalesItem: Number(item.is_sales_item) === 1 || item.is_sales_item === true,
    stockUom: String(item.stock_uom || "").trim(),
    warehouseCode: DISTRIBUTOR_WAREHOUSE,
    imageUrl: image ? (image.startsWith("http") ? image : `${baseUrl}${image.startsWith("/") ? "" : "/"}${image}`) : "",
    description: String(item.description || ""),
    syncedAt,
  };
}

async function syncCatalogue(companyId) {
  const connection = await resolveERPNextConnection({ companyId });
  if (!connection) throw new Error("ERPNext connection is not configured");
  const config = buildERPNextConfig(connection);
  const startedAt = new Date();
  await DistributorCatalogState.findOneAndUpdate({ companyId }, { $set: { status: "syncing", lastError: "" } }, { upsert: true });
  try {
    let offset = 0, all = [];
    while (true) {
      const page = await list(config, "Item", { fields: ["name", "item_code", "item_name", "item_group", "custom_item_type", "stock_uom", "description", "image", "is_sales_item", "is_stock_item"], filters: [["Item", "disabled", "=", 0], ["Item", "is_stock_item", "=", 1], ["Item", "is_sales_item", "=", 1], ["Item", "custom_item_type", "=", DISTRIBUTOR_ITEM_TYPE]], limitStart: offset });
      all = all.concat(page.map((item) => mapItem(item, startedAt, config.baseUrl)).filter((item) => item.itemCode));
      if (page.length < ERP_PAGE_SIZE) break;
      offset += page.length;
    }
    // A product is distributor-visible only when ERPNext has a Bin for it in
    // the dedicated Unit 3 finished-goods warehouse. Stock from every other
    // warehouse, including the Unit 3 WIP warehouse, is deliberately excluded.
    const unit3BinByItem = new Map();
    for (let index = 0; index < all.length; index += 250) {
      const itemCodes = all.slice(index, index + 250).map((item) => item.itemCode);
      let binOffset = 0;
      while (true) {
        const bins = await list(config, "Bin", { fields: ["item_code", "warehouse", "actual_qty", "reserved_qty", "projected_qty"], filters: [["Bin", "item_code", "in", itemCodes], ["Bin", "warehouse", "=", DISTRIBUTOR_WAREHOUSE]], limit: 1000, limitStart: binOffset, orderBy: "item_code asc" }).catch(() => []);
        for (const bin of bins) unit3BinByItem.set(String(bin.item_code || ""), bin);
        if (bins.length < 1000) break;
        binOffset += bins.length;
      }
    }
    const unit3Items = all.filter((item) => unit3BinByItem.has(item.itemCode));
    for (const item of unit3Items) {
      const bin = unit3BinByItem.get(item.itemCode);
      item.availableQty = Number(bin.actual_qty || 0) - Number(bin.reserved_qty || 0);
    }
    const visibleItems = unit3Items.filter((item) => item.availableQty > 0);
    for (let index = 0; index < visibleItems.length; index += 500) {
      await DistributorCatalogItem.bulkWrite(visibleItems.slice(index, index + 500).map((item) => ({ updateOne: { filter: { companyId, itemCode: item.itemCode }, update: { $set: item }, upsert: true } })));
    }
    await DistributorCatalogItem.deleteMany({ companyId, syncedAt: { $lt: startedAt } });
    await DistributorCatalogState.findOneAndUpdate({ companyId }, { $set: { lastSyncedAt: new Date(), itemCount: visibleItems.length, schemaVersion: CATALOGUE_SCHEMA_VERSION, status: "ready", lastError: "" } }, { upsert: true });
  } catch (error) {
    await DistributorCatalogState.findOneAndUpdate({ companyId }, { $set: { status: "failed", lastError: error.message || "Catalogue sync failed" } }, { upsert: true });
    throw error;
  }
}

function syncCatalogueOnce(companyId) {
  const key = String(companyId);
  if (syncInFlight.has(key)) return syncInFlight.get(key);
  const task = syncCatalogue(companyId).finally(() => syncInFlight.delete(key));
  syncInFlight.set(key, task);
  return task;
}

async function ensureCatalogue(companyId) {
  await dbConnect();
  const state = await DistributorCatalogState.findOne({ companyId }).lean();
  const isFresh = state?.schemaVersion === CATALOGUE_SCHEMA_VERSION && state?.status === "ready" && state.lastSyncedAt && Date.now() - new Date(state.lastSyncedAt).getTime() < CACHE_TTL_MS;
  if (!isFresh) await syncCatalogueOnce(companyId);
}

function escapeRegex(value) { return String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

export async function getDistributorCatalogue(companyId, { page = 1, pageSize = 20, search = "", itemGroup = "", salesOnly = false } = {}) {
  await ensureCatalogue(companyId);
  const safePage = Math.max(1, Number(page) || 1), safePageSize = Math.min(50, Math.max(1, Number(pageSize) || 20));
  const filter = { companyId, itemType: DISTRIBUTOR_ITEM_TYPE, warehouseCode: DISTRIBUTOR_WAREHOUSE, availableQty: { $gt: 0 } };
  if (salesOnly) filter.isSalesItem = true;
  if (itemGroup) filter.itemGroup = itemGroup;
  if (search.trim()) { const term = new RegExp(escapeRegex(search.trim()), "i"); filter.$or = [{ itemCode: term }, { itemName: term }, { itemGroup: term }]; }
  const [items, total, groups, state] = await Promise.all([
    DistributorCatalogItem.find(filter).sort({ itemName: 1, itemCode: 1 }).skip((safePage - 1) * safePageSize).limit(safePageSize).lean(),
    DistributorCatalogItem.countDocuments(filter),
    DistributorCatalogItem.distinct("itemGroup", { companyId, itemType: DISTRIBUTOR_ITEM_TYPE, warehouseCode: DISTRIBUTOR_WAREHOUSE, availableQty: { $gt: 0 } }),
    DistributorCatalogState.findOne({ companyId }).lean(),
  ]);
  return { items, total, page: safePage, pageSize: safePageSize, categories: groups.filter(Boolean).sort(), syncedAt: state?.lastSyncedAt || null };
}

export async function getDistributorCatalogueItem(companyId, itemCode) {
  await ensureCatalogue(companyId);
  const cached = await DistributorCatalogItem.findOne({ companyId, itemCode, itemType: DISTRIBUTOR_ITEM_TYPE, warehouseCode: DISTRIBUTOR_WAREHOUSE, availableQty: { $gt: 0 } }).lean();
  if (!cached) return null;
  const connection = await resolveERPNextConnection({ companyId });
  const config = buildERPNextConfig(connection);
  const [detail, prices, bins] = await Promise.all([
    erpnextRequestWithConfig(config, `/api/resource/Item/${encodeURIComponent(itemCode)}`, { method: "GET" }).then((result) => result?.data).catch(() => null),
    list(config, "Item Price", { fields: ["price_list_rate", "price_list", "currency"], filters: [["Item Price", "item_code", "=", itemCode], ["Item Price", "selling", "=", 1]], limit: 1, orderBy: "modified desc" }).catch(() => []),
    list(config, "Bin", { fields: ["actual_qty", "reserved_qty", "projected_qty", "warehouse"], filters: [["Bin", "item_code", "=", itemCode], ["Bin", "warehouse", "=", DISTRIBUTOR_WAREHOUSE]], limit: 1, orderBy: "modified desc" }).catch(() => []),
  ]);
  const price = prices[0], bin = bins[0];
  const availableQty = bin ? Number(bin.actual_qty || 0) - Number(bin.reserved_qty || 0) : null;
  if (!(availableQty > 0)) return null;
  return { ...cached, description: detail?.description || cached.description, standardRate: price?.price_list_rate ?? null, priceList: price?.price_list || "", currency: price?.currency || "", actualQty: bin?.actual_qty ?? null, reservedQty: bin?.reserved_qty ?? null, projectedQty: bin?.projected_qty ?? null, availableQty, stock: bin ? `${availableQty} available in Unit 3` : "Unit 3 stock pending", reorderLevel: detail?.reorder_levels?.[0]?.warehouse_reorder_level ?? null, gstRate: detail?.taxes?.[0]?.tax_rate ?? null };
}
