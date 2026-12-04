import mongoose from "mongoose";

const schema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  customerCode: { type: String, required: true, trim: true },
  lastSyncedAt: { type: Date, default: null },
  recordCount: { type: Number, default: 0 },
  status: { type: String, enum: ["ready", "syncing", "failed"], default: "ready" },
  lastError: { type: String, default: "" },
}, { timestamps: true, collection: "distributor_dispatch_stock_states" });

schema.index({ companyId: 1, customerCode: 1 }, { unique: true });

export default mongoose.models.DistributorDispatchStockState || mongoose.model("DistributorDispatchStockState", schema);
