import mongoose from "mongoose";

const schema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  customerCode: { type: String, required: true, trim: true, index: true },
  deliveryNote: { type: String, required: true, trim: true },
  lineId: { type: String, required: true, trim: true },
  postingDate: { type: String, default: "", trim: true },
  itemCode: { type: String, required: true, trim: true },
  itemName: { type: String, default: "", trim: true },
  warehouseCode: { type: String, default: "", trim: true },
  dispatchedQty: { type: Number, default: 0 },
  uom: { type: String, default: "", trim: true },
  salesOrder: { type: String, default: "", trim: true },
  status: { type: String, default: "Submitted", trim: true },
  syncedAt: { type: Date, required: true },
}, { timestamps: true, collection: "distributor_dispatch_stock_lines" });

schema.index({ companyId: 1, customerCode: 1, deliveryNote: 1, lineId: 1 }, { unique: true });
schema.index({ companyId: 1, customerCode: 1, postingDate: -1, deliveryNote: 1 });

export default mongoose.models.DistributorDispatchStockLine || mongoose.model("DistributorDispatchStockLine", schema);
