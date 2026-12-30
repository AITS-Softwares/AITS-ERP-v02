"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useAdminWorkspace } from "@/components/distributor/AdminWorkspaceProvider";
import { ActionLink, Badge, KeyValueGrid, PageIntro, StatePanel, Surface } from "@/components/distributor/DistributorUI";

export default function AdminProductDetailPage() {
  const { id } = useParams();
  const { selected } = useAdminWorkspace();
  const [product, setProduct] = useState(null), [message, setMessage] = useState("");
  useEffect(() => {
    setProduct(null);
    if (!selected[0]) { setMessage("Select a distributor in the sidebar."); return; }
    const controller = new AbortController();
    setMessage("Loading item detail...");
    const params = new URLSearchParams({ accountId: selected[0], view: "product-detail", itemCode: id });
    fetch(`/api/distributor/admin/workspace?${params}`, { headers: { Authorization: `Bearer ${localStorage.getItem("distributor-admin-token")}` }, signal: controller.signal }).then(async (response) => {
      const payload = await response.json(); if (!response.ok) throw new Error(payload.message || "Product not found"); setProduct(payload.product); setMessage("");
    }).catch((error) => { if (error.name !== "AbortError") setMessage(error.message || "Could not load product"); });
    return () => controller.abort();
  }, [id, selected[0]]);
  if (!product) return <PageIntro eyebrow="Item detail" title={message.startsWith("Loading") ? "Loading item" : "Product details"} description={message} actions={<ActionLink href="/distributor/admin/workspace/products">Back to products</ActionLink>} />;
  return <div className="space-y-6"><PageIntro eyebrow="Item detail" title={product.itemName} description={product.description || "ERPNext Item detail for distributor pricing and stock review."} actions={<><ActionLink href="/distributor/admin/workspace/products">Back to products</ActionLink><Badge tone="green">{product.stock || "Stock pending"}</Badge></>} /><div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]"><Surface className="p-6"><KeyValueGrid items={[{ label: "Item code", value: product.itemCode }, { label: "Item group", value: product.itemGroup || "Pending" }, { label: "Stock UOM", value: product.stockUom || "Pending" }, { label: "Standard rate", value: product.standardRate ?? "Pending" }, { label: "Projected quantity", value: product.projectedQty ?? "Pending" }, { label: "GST rate", value: product.gstRate ? `${product.gstRate}%` : "Pending" }]} /></Surface><Surface className="p-6"><div className="space-y-3"><p className="text-sm font-semibold text-slate-900">Commercial summary</p><StatePanel tone="blue" title={`Distributor rate: ${product.standardRate ?? "Pending"}`} description={product.priceList ? `Price list: ${product.priceList}` : "Pricing rules will be applied in the next phase."} /><div className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Stock, price and master data are requested for this item.</div></div></Surface></div></div>;
}
