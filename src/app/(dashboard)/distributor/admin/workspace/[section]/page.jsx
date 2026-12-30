"use client";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useEffect, useState } from "react";
import { FiGrid, FiList } from "react-icons/fi";
import DistributorListFilters from "@/components/distributor/DistributorListFilters";
import { ActionLink, Badge, DataTable, FormCard, MockInput, PageIntro, SectionHeading, StatGrid, Surface } from "@/components/distributor/DistributorUI";
import { accessRoles } from "@/components/distributor/mockData";
import { useAdminWorkspace } from "@/components/distributor/AdminWorkspaceProvider";
const sections = {
  dashboard: ["Dashboard"],
  products: ["Unit 3 finished goods", "Products", "Review the product information available for the selected distributor.", ["products"]],
  orders: ["Order history and reordering", "Sales Orders", "Track ERPNext Sales Orders and review their status and delivery dates.", ["orders"]],
  stock: ["Stock overview", "Stock Ledger", "Review the stock overview and stock requests available for the selected distributor.", ["stockItems", "materialRequests"]],
  finance: ["Finance and invoices", "Finance", "Monitor invoices, outstanding balance, ledger movement, and payment follow-up.", ["invoices", "ledgerEntries", "paymentUpdates"]],
  "credit-notes": ["Credit notes and adjustment status", "Credit Notes", "Track ERPNext Credit Note records, linked invoices, and adjustment status.", ["creditNotes"]],
  dispatch: ["Dispatch and complaints", "Delivery Notes", "Track Delivery Notes and follow invoice and delivery issues.", ["dispatches", "complaints", "dispatchReviews"]],
  notifications: ["Notification center", "Notification module", "Review order alerts, dispatch updates, finance reminders, and offers.", ["offers", "notifications"]],
  access: ["Distributor user access and OTP mapping", "Access", "Review distributor users and their role assignments.", ["teamMembers"]],
  profile: ["Distributor profile and account controls", "Profile", "Review ERPNext-linked customer details, team access, and saved delivery addresses.", ["teamMembers", "savedAddresses"]],
};
const tableInfo = {
  products: ["Products", "Product details available in the dashboard preview.", [["itemName", "Product"], ["itemCode", "Item code"], ["itemGroup", "Group"], ["stockUom", "UOM"], ["projectedQty", "Projected stock"]]],
  orders: ["Recent order timeline", "Review recent orders with their status and value.", [["id", "Sales Order"], ["postingDate", "Posting Date"], ["deliveryDate", "Delivery Date"], ["status", "Status"], ["grandTotal", "Grand Total"]]],
  stockItems: ["Stock overview", "Stock items in the dashboard preview.", [["itemCode", "Item"], ["warehouseCode", "Warehouse"], ["actualQty", "Actual quantity"], ["reservedQty", "Reserved"], ["projectedQty", "Projected"]]],
  materialRequests: ["Stock requests", "Requests submitted by this distributor.", [["requestNumber", "Request"], ["itemCode", "Item"], ["status", "Status"], ["erpSyncStatus", "ERP Sync"]]],
  invoices: ["Sales invoices", "Review invoices and payment status.", [["id", "Sales Invoice"], ["postingDate", "Posting Date"], ["dueDate", "Due Date"], ["remainingAmount", "Outstanding"], ["status", "Payment Status"]]],
  ledgerEntries: ["Ledger statement", "Invoice, payment and credit note movement.", [["date", "Posting Date"], ["ref", "Reference"], ["type", "Voucher Type"], ["amount", "Amount"], ["balance", "Running Balance"]]],
  paymentUpdates: ["Recent payment updates", "Distributor-submitted payment references and sync status.", [["updateNumber", "Update No."], ["invoiceNumber", "Sales Invoice"], ["amount", "Amount"], ["paymentMode", "Mode"], ["status", "Workflow"], ["erpSyncStatus", "ERP Sync"]]],
  creditNotes: ["Credit note tracker", "Credit notes, status and invoice reference.", [["id", "Credit note"], ["against", "Against invoice"], ["postingDate", "Posting Date"], ["amount", "Amount"], ["status", "Status"]]],
  dispatches: ["Shipment updates", "Shipment status, vehicle and delivery information.", [["id", "Delivery Note"], ["salesOrder", "Sales Order"], ["vehicle", "Vehicle No"], ["deliveryDate", "Delivery Date"], ["status", "Status"]]],
  complaints: ["Complaints and delivery issues", "Follow complaints linked to invoices and dispatches.", [["id", "Complaint"], ["invoice", "Sales Invoice"], ["type", "Issue Type"], ["status", "Status"]]],
  dispatchReviews: ["Dispatch reviews", "Distributor delivery reviews.", [["reviewNumber", "Review"], ["deliveryNoteNumber", "Delivery Note"], ["status", "Status"]]],
  teamMembers: ["Team access", "Users linked to this distributor.", [["name", "User"], ["role", "Role"], ["access", "Access"], ["lastActive", "Last active"]]],
};
function ResultTable({ type, rows, query }) {
  const [title, caption, columns] = tableInfo[type];
  const visible = rows.filter((row) => Object.values(row).some((value) => typeof value !== "object" && String(value ?? "").toLowerCase().includes(query.toLowerCase())));
  return <Surface className="p-5 sm:p-6"><SectionHeading title={title} caption={caption} />{!visible.length ? <p className="text-sm text-slate-500">No matching records available.</p> : <DataTable columns={columns.map(([key, label]) => ({ key, label }))} rows={visible.map((row) => Object.fromEntries(columns.map(([key]) => [key, key === "id" && ["orders", "invoices", "dispatches", "complaints"].includes(type) ? <Link href={`/distributor/admin/workspace/${{ orders: "orders", invoices: "finance", dispatches: "dispatch", complaints: "complaints" }[type]}/${encodeURIComponent(row.id)}`} className="font-semibold text-[#105B92] hover:underline">{row.id}</Link> : key === "status" || key === "erpSyncStatus" ? <Badge tone={row[key] === "Delivered" || row[key] === "Paid" || row[key] === "Synced" || row[key] === "Resolved" ? "green" : "blue"}>{row[key] || "—"}</Badge> : row[key] ?? "—"]))) } />}</Surface>;
}
function AccountCards({ type, rows }) {
  const titles = { offers: "Active schemes and offers", notifications: "Recent notifications", savedAddresses: "Saved delivery addresses" };
  const captions = { offers: "ERPNext promotional schemes currently valid for this distributor.", notifications: "Order alerts, dispatch updates, and finance reminders.", savedAddresses: "Saved addresses support dispatch planning." };
  return <Surface className="p-5 sm:p-6"><SectionHeading title={titles[type]} caption={captions[type]} />{rows.length ? <div className={type === "offers" ? "grid gap-4 lg:grid-cols-2" : "space-y-4"}>{rows.map((row, index) => <div key={row.id || index} className={`rounded-2xl border p-4 ${type === "offers" ? "border-emerald-200 bg-emerald-50/50" : type === "notifications" ? "border-blue-200 bg-blue-50/70" : "border-slate-200"}`}>{type === "offers" && <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-700">{row.schemeTag || "Offer"}</p>}<div className="flex items-center justify-between gap-3"><p className="mt-1 font-semibold text-slate-900">{row.title || row.label || "Update"}</p>{(row.time || row.type) && <Badge tone={row.tone}>{row.time || row.type}</Badge>}</div><p className="mt-2 text-sm text-slate-500">{row.body || row.description || row.address || ""}</p>{row.validity && <p className="mt-3 text-xs font-semibold text-slate-500">{row.validity}</p>}</div>)}</div> : <p className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-4 py-5 text-sm text-slate-500">No records available for this distributor.</p>}</Surface>;
}
function ProfileDetails({ result }) {
  const profile = result.data?.profile || {};
  return <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]"><Surface className="p-6"><div className="rounded-[2rem] bg-gradient-to-br from-[#105B92] to-[#0B2034] p-6 text-white"><p className="text-xs font-semibold uppercase tracking-widest text-blue-100">Mapped distributor</p><h2 className="mt-3 text-2xl font-semibold">{profile.name || result.name}</h2><p className="mt-2 text-sm text-blue-100">{profile.code || result.code}</p></div><div className="mt-5 grid gap-3">{[["Available credit", profile.availableCredit], ["Credit limit", profile.creditLimit]].map(([name, value]) => <div key={name} className="rounded-2xl bg-slate-50 p-4 text-sm"><p className="text-slate-500">{name}</p><p className="mt-1 font-semibold">{value || "Not available"}</p></div>)}</div></Surface><FormCard title="Business details" description="Customer details from the selected distributor and ERPNext mapping."><div className="grid gap-4 sm:grid-cols-2">{[["Customer name", profile.name], ["Customer / distributor code", profile.code], ["Contact mobile", profile.phone], ["Territory", profile.route], ["Default warehouse", profile.preferredWarehouse], ["Login mode", "Mobile OTP"]].map(([name, value]) => <MockInput key={name} label={name} value={value || "Not available"} />)}</div></FormCard></div>;
}
function AdminDashboard({ selected, results, loading, error }) {
  const actions = [["Browse Products", "products"], ["View Orders", "orders"], ["Stock Ledger", "stock"], ["Dispatch & Complaints", "dispatch"]];
  return <div className="space-y-6">
    <PageIntro eyebrow="Overview" title="Distributor dashboard" description="See orders, outstanding balances, stock and alerts for the distributor selected in the sidebar." actions={actions.map(([text, path]) => <ActionLink key={path} href={`/distributor/admin/workspace/${path}`}>{text}</ActionLink>)} />
    {!selected.length && <Surface className="p-5 text-sm text-slate-500">Select a distributor in the sidebar to see their dashboard.</Surface>}
    {loading && <Surface className="p-5 text-sm text-slate-500">Loading distributor data…</Surface>}
    {error && <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    {!loading && results.map((result) => <div key={result.id} className="space-y-5">
      <div><h2 className="text-xl font-semibold text-slate-900">{result.name}</h2><p className="text-sm text-slate-500">{result.code}</p></div>
      {result.error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{result.error}</div> : <>
        {result.data?.source?.mode !== "erpnext" && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">{result.data?.source?.label || "ERPNext data is unavailable."}</div>}
        <StatGrid items={result.data?.dashboardStats || []} />
        <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Surface className="p-5 sm:p-6"><SectionHeading title="Recent orders" caption="Recent ERPNext sales orders for this distributor." action={<ActionLink href="/distributor/admin/workspace/orders" tone="dark">View orders</ActionLink>} />
            {(result.data?.orders || []).length ? <DataTable columns={[{ key: "id", label: "Order" }, { key: "postingDate", label: "Date" }, { key: "status", label: "Status" }, { key: "grandTotal", label: "Amount" }]} rows={result.data.orders.map((order) => ({ ...order, status: <Badge tone={order.status === "Delivered" ? "green" : order.status === "Pending Approval" ? "amber" : "blue"}>{order.status}</Badge> }))} /> : <p className="text-sm text-slate-500">No recent orders available.</p>}
          </Surface>
          <Surface className="p-5 sm:p-6"><SectionHeading title="Alert center" caption="Operational updates and distributor notifications." /><div className="space-y-4">{(result.data?.notifications || []).length ? result.data.notifications.map((item, index) => <div key={item.id || index} className="rounded-2xl bg-slate-50 p-4"><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-900">{item.title}</p><Badge tone={item.tone}>{item.time}</Badge></div><p className="mt-2 text-sm text-slate-500">{item.body}</p></div>) : <p className="text-sm text-slate-500">No alerts available.</p>}</div></Surface>
        </div>
      </>}
    </div>)}
  </div>;
}
function CatalogueAndStock({ section, selected }) {
  const [query, setQuery] = useState(""), [filter, setFilter] = useState(""), [page, setPage] = useState(1), [view, setView] = useState("list");
  const [data, setData] = useState(null), [loading, setLoading] = useState(false), [error, setError] = useState("");
  const accountId = selected[0];
  useEffect(() => { setPage(1); setQuery(""); setFilter(""); setData(null); setError(""); }, [accountId, section]);
  useEffect(() => {
    if (!accountId) { setData(null); setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true); setError("");
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ accountId, view: section, page: String(page), search: query, filter });
        const response = await fetch(`/api/distributor/admin/workspace?${params}`, { headers: { Authorization: `Bearer ${localStorage.getItem("distributor-admin-token")}` }, signal: controller.signal });
        const body = await response.json(); if (!response.ok) throw new Error(body.message || "Unable to load data"); setData(body.data);
      } catch (err) { if (err.name !== "AbortError") setError(err.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, query ? 250 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [accountId, section, page, query, filter]);
  const products = section === "products", items = data?.items || [], total = data?.total || 0, pages = Math.max(1, Math.ceil(total / 20));
  const columns = products ? [{ key: "itemName", label: "Product" }, { key: "itemCode", label: "Item code" }, { key: "itemGroup", label: "Group" }, { key: "stockUom", label: "UOM" }, { key: "availableQty", label: "Availability" }] : [{ key: "postingDate", label: "Date" }, { key: "deliveryNote", label: "Delivery Note" }, { key: "itemCode", label: "Item" }, { key: "warehouseCode", label: "Warehouse" }, { key: "dispatchedQty", label: "Dispatched Qty" }, { key: "status", label: "Status" }];
  return <div className="space-y-6"><PageIntro eyebrow={products ? "Products" : "Stock Ledger"} title={products ? "Unit 3 finished goods" : "Submitted dispatch stock"} description={products ? "Enabled, saleable ERPNext Finished Goods from Unit-3 Gundale only when available quantity is greater than zero." : "Submitted ERPNext Delivery Note items for the selected distributor's mapped customer."} />
    {!accountId ? <Surface className="p-5 text-sm text-slate-500">Select a distributor in the sidebar to see their data.</Surface> : <><div className="flex flex-col gap-3 lg:flex-row lg:items-end"><div className="min-w-0 flex-1"><DistributorListFilters query={query} onQueryChange={(value) => { setQuery(value); setPage(1); }} placeholder={products ? "Search by item code, item name, or group" : "Search Delivery Note, item, order, or warehouse"} filterLabel={products ? "All item groups" : "All dispatch warehouses"} filterValue={filter} onFilterChange={(value) => { setFilter(value); setPage(1); }} filterOptions={products ? data?.categories || [] : data?.warehouses || []} /></div>{products && <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm"><span className="text-sm font-medium text-slate-500">{total} products</span><div className="flex rounded-xl bg-slate-100 p-1"><button type="button" aria-label="List view" onClick={() => setView("list")} className={`rounded-lg p-2 ${view === "list" ? "bg-white text-[#105B92] shadow-sm" : "text-slate-500"}`}><FiList /></button><button type="button" aria-label="Tile view" onClick={() => setView("grid")} className={`rounded-lg p-2 ${view === "grid" ? "bg-white text-[#105B92] shadow-sm" : "text-slate-500"}`}><FiGrid /></button></div></div>}</div>
      {error && <Surface className="p-5 text-sm text-rose-600">{error}</Surface>}{loading && <Surface className="p-8 text-center text-sm text-slate-500">Loading {products ? "catalogue" : "submitted dispatch stock"}…</Surface>}
      {!loading && !error && (items.length ? products ? view === "grid" ? <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">{items.map((item) => <Surface key={item.itemCode} className="overflow-hidden"><div className="bg-gradient-to-br from-blue-50 to-amber-50 p-5"><div className="flex items-center justify-between gap-3"><Badge>{item.itemGroup || "Item"}</Badge><Badge tone="green">{item.availableQty} available in Unit 3</Badge></div><h2 className="mt-4 text-xl font-semibold text-slate-900">{item.itemName}</h2><p className="mt-2 text-sm text-slate-500">{item.itemCode} - {item.stockUom || "UOM pending"}</p></div><div className="p-5"><ActionLink href={`/distributor/admin/workspace/products/${encodeURIComponent(item.itemCode)}`} tone="dark">View details</ActionLink></div></Surface>)}</div> : <Surface className="overflow-hidden"><div className="hidden grid-cols-[minmax(0,1.8fr)_minmax(120px,0.7fr)_minmax(130px,0.7fr)_auto] gap-4 border-b bg-slate-50 px-5 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 md:grid"><span>Product</span><span>UOM</span><span>Availability</span><span /></div><div className="divide-y divide-slate-100">{items.map((item) => <div key={item.itemCode} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-4 md:grid-cols-[minmax(0,1.8fr)_minmax(120px,0.7fr)_minmax(130px,0.7fr)_auto]"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate font-semibold text-slate-900">{item.itemName}</p><Badge>{item.itemGroup || "Item"}</Badge></div><p className="mt-1 text-sm text-slate-500">{item.itemCode}</p></div><p className="hidden text-sm font-semibold md:block">{item.stockUom || "Pending"}</p><Badge tone="green">{item.availableQty} available in Unit 3</Badge><ActionLink href={`/distributor/admin/workspace/products/${encodeURIComponent(item.itemCode)}`} tone="dark">Details</ActionLink></div>)}</div></Surface> : <Surface className="p-5 sm:p-6"><DataTable columns={columns} rows={items.map((item) => ({ ...item, dispatchedQty: `${item.dispatchedQty ?? "—"} ${item.uom || ""}`, status: <Badge tone="green">Submitted</Badge> }))} /></Surface> : <Surface className="p-6 text-center text-sm text-slate-500">No matching records available.</Surface>)}
      {!loading && total > 0 && <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm"><span className="text-slate-500">Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, total)} of {total}</span><div className="flex items-center gap-2"><button onClick={() => setPage(page - 1)} disabled={page <= 1} className="rounded-lg border px-3 py-2 disabled:opacity-40">Previous</button><span>{page} / {pages}</span><button onClick={() => setPage(page + 1)} disabled={page >= pages} className="rounded-lg border px-3 py-2 disabled:opacity-40">Next</button></div></div>}</>}
  </div>;
}
export default function AdminWorkspacePage() {
  const { section } = useParams(); const config = sections[section];
  const { selected, results, loading, error } = useAdminWorkspace();
  const [query, setQuery] = useState(""), [status, setStatus] = useState("");
  useEffect(() => { setQuery(""); setStatus(""); }, [section, selected[0]]);
  if (!config) return <p>Page not found.</p>;
  if (section === "dashboard") return <AdminDashboard selected={selected} results={results} loading={loading} error={error} />;
  if (section === "products" || section === "stock") return <CatalogueAndStock key={`${section}-${selected[0] || ""}`} section={section} selected={selected} />;
  return <div className="space-y-6"><PageIntro eyebrow={config[1]} title={config[0]} description={config[2]} />
    {!selected.length && <Surface className="p-5 text-sm text-slate-500">Select a distributor in the sidebar to see their data.</Surface>}

    {loading && <Surface className="p-5 text-sm text-slate-500">Loading distributor data…</Surface>}{error && <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{error}</div>}
    {!loading && results.map((result) => <section key={result.id} className="space-y-5"><div><h2 className="text-xl font-semibold">{result.name}</h2><p className="text-sm text-slate-500">{result.code}</p></div>{result.error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-700">{result.error}</div> : <>{result.data?.source?.mode !== "erpnext" && <div className="rounded-2xl bg-amber-50 p-4 text-sm text-amber-800">{result.data?.source?.label || "ERPNext data is unavailable."}</div>}{section === "orders" && <StatGrid items={[
        { label: "Open Sales Orders", value: String((result.data?.orders || []).length), change: "Distributor-linked orders" },
        { label: "Pending Approval", value: String((result.data?.orders || []).filter((order) => order.status === "Pending Approval").length), change: "Commercial review" },
        { label: "Delivery In Progress", value: String((result.data?.orders || []).filter((order) => ["Ready To Dispatch", "Dispatched"].includes(order.status)).length), change: "Delivery note planning active" },
        { label: "Completed", value: String((result.data?.orders || []).filter((order) => order.status === "Delivered").length), change: "Closed Sales Orders" },
      ]} />}{selected.length > 0 && ["orders", "dispatch"].includes(section) && <DistributorListFilters query={query} onQueryChange={setQuery} placeholder={section === "orders" ? "Search Sales Order number or date" : "Search delivery note, order, or vehicle"} filterLabel={section === "orders" ? "All order statuses" : "All delivery statuses"} filterValue={status} onFilterChange={setStatus} filterOptions={[...new Set((results[0]?.data?.[section === "orders" ? "orders" : "dispatches"] || []).map((row) => row.status).filter(Boolean))]} />}{section === "access" && <Surface className="p-5 sm:p-6"><SectionHeading title="Role model" caption="Role definitions keep access clear across ordering, finance, and account actions." /><div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">{accessRoles.map((role) => <div key={role.role} className="rounded-2xl border border-slate-200 p-4"><p className="font-semibold">{role.role}</p><p className="mt-2 text-sm text-slate-500">{role.scope}</p><p className="mt-2 text-xs text-slate-400">{role.modules}</p></div>)}</div><div className="mt-4"><ActionLink href="/distributor/admin/users" tone="dark">Manage users</ActionLink></div></Surface>}{section === "finance" && <StatGrid items={result.data?.financeSummary || []} />}{section === "profile" && <ProfileDetails result={result} />}{config[3].map((type) => tableInfo[type] ? <ResultTable key={type} type={type} rows={(result.data?.[type] || []).filter((row) => !status || !["orders", "dispatches"].includes(type) || row.status === status)} query={["orders", "dispatches"].includes(type) ? query : ""} /> : <AccountCards key={type} type={type} rows={(result.data?.[type] || []).filter((row) => !status || !["orders", "dispatches"].includes(type) || row.status === status)} query={["orders", "dispatches"].includes(type) ? query : ""} />)}</>}</section>)}
  </div>;
}
