"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FiBell, FiLogOut, FiMenu, FiX } from "react-icons/fi";
import Select from "react-select";
import styles from "./DistributorAdminShell.module.css";
import { distributorMobileNav, distributorNavGroups } from "@/components/distributor/distributorNav";
import { AdminWorkspaceProvider, useAdminWorkspace } from "@/components/distributor/AdminWorkspaceProvider";
const links = [["Overview", ""], ["ERPNext connection", "setup"], ["Distributor accounts", "accounts"], ["Customer mapping", "mapping"], ["Distributor users", "users"], ["OTP readiness", "otp"], ["Operations", "operations"], ["Sync logs", "sync-logs"], ["ERPNext fields", "data-contract"], ["Bulk management", "bulk-management"]];
function Shell({ children }) {
  const pathname = usePathname(), router = useRouter();
  const [ready, setReady] = useState(false), [open, setOpen] = useState(false);
  const { accounts, selected, setSelected, results, loading } = useAdminWorkspace();
  const workspaceSection = pathname?.split("/")[4];
  const currentItem = distributorNavGroups.flatMap((group) => group.items).find((item) => (item.href === "/distributor" ? "dashboard" : item.href.split("/").pop()) === workspaceSection);
  const selectedResult = results.find((item) => item.id === selected[0]);
  const live = selectedResult?.data?.source?.mode === "erpnext";
  const currentProfile = selectedResult?.data?.profile || {};
  const isPublic = pathname === "/distributor/admin/signin" || pathname === "/distributor/admin/register";
  useEffect(() => { if (isPublic || localStorage.getItem("distributor-admin-token")) setReady(true); else router.replace("/distributor/admin/signin"); }, [isPublic, router]);
  if (!ready) return <div className="min-h-screen bg-slate-50" />;
  if (isPublic) return children;
  const navClass = (href) => `flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium ${(pathname === href || (href !== "/distributor/admin" && pathname.startsWith(`${href}/`))) ? "bg-[#105B92] text-white" : "text-slate-600 hover:bg-slate-100"}`;
  return <div className="min-h-screen bg-[#F6F8FB] text-slate-900">{open && <button aria-label="Close navigation" onClick={() => setOpen(false)} className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-slate-200 bg-white px-4 py-5 shadow-xl transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
      <div className="flex items-center justify-between"><Link href="/distributor/admin" className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#105B92] text-lg font-semibold text-white">EX</div><div><p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">ERPExpress</p><p className="text-lg font-semibold">Distributor App</p></div></Link><button onClick={() => setOpen(false)} aria-label="Close menu" className="lg:hidden"><FiX size={20} /></button></div>
      <div className="mt-6 rounded-3xl bg-slate-50 p-4">
        <label htmlFor="admin-distributor-filter" className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Account</label>
        <div className="relative z-20 mt-2">
          <Select
            inputId="admin-distributor-filter"
            instanceId="admin-distributor-filter"
            isSearchable
            options={accounts.map((account) => ({ value: account.id, label: account.displayName, code: account.distributorCode }))}
            value={(() => { const account = accounts.find((item) => item.id === selected[0]); return account ? { value: account.id, label: account.displayName, code: account.distributorCode } : null; })()}
            onChange={(option) => setSelected(option ? [option.value] : [])}
            formatOptionLabel={(option, { context }) => context === "menu" ? <span>{option.label} <span className="text-slate-400">({option.code})</span></span> : option.label}
            placeholder="Select distributor"
            noOptionsMessage={() => accounts.length ? "No distributors found" : "No distributor accounts available"}
            aria-label="Select distributor"
            styles={{
              control: (base, state) => ({ ...base, minHeight: 32, border: 0, borderRadius: 8, background: "transparent", boxShadow: state.isFocused ? "0 0 0 2px #105B92" : "none", cursor: "pointer", fontSize: 14, fontWeight: 600 }),
              valueContainer: (base) => ({ ...base, padding: 0 }),
              input: (base) => ({ ...base, margin: 0, padding: 0 }),
              indicatorsContainer: (base) => ({ ...base, height: 32 }),
              indicatorSeparator: () => ({ display: "none" }),
              dropdownIndicator: (base) => ({ ...base, padding: 4, color: "#64748b" }),
              menu: (base) => ({ ...base, zIndex: 30, borderRadius: 12, overflow: "hidden", minWidth: 240 }),
              menuList: (base) => ({ ...base, maxHeight: 240 }),
              option: (base, state) => ({ ...base, fontSize: 13, backgroundColor: state.isSelected ? "#e0f2fe" : state.isFocused ? "#f1f5f9" : "white", color: "#334155" }),
            }}
          />
        </div>
        <p className="mt-1 text-xs text-slate-500">{accounts.find((account) => account.id === selected[0])?.distributorCode || "No distributor selected"}</p>
        <p className="mt-2 inline-flex rounded-full bg-blue-100 px-2 py-1 text-[11px] font-semibold text-blue-700">Administrator</p>
      </div>
      <nav className="mt-6 flex-1 space-y-6 overflow-y-auto pb-6">{distributorNavGroups.map((group) => <div key={group.title}><p className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">{group.title}</p><div className="mt-3 space-y-1">{group.items.map((item) => { const Icon = item.icon; const section = item.href === "/distributor" ? "dashboard" : item.href.split("/").pop(); const href = `/distributor/admin/workspace/${section}`; return <Link key={href} href={href} onClick={() => setOpen(false)} className={navClass(href)}><Icon size={18} />{item.label}</Link>; })}</div></div>)}<div><p className="px-2 text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Administration</p><div className="mt-3 space-y-1">{links.map(([label, path]) => { const href = `/distributor/admin${path ? `/${path}` : ""}`; return <Link key={href} href={href} onClick={() => setOpen(false)} className={navClass(href)}>{label}</Link>; })}</div></div></nav>
      <button onClick={() => { localStorage.removeItem("distributor-admin-token"); router.replace("/distributor/admin/signin"); }} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 px-3 py-3 text-sm font-semibold text-slate-600"><FiLogOut />Sign out</button></aside>
    <div className="min-w-0 lg:pl-[280px]"><header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur"><div className="flex items-center justify-between px-4 py-4 sm:px-6"><div className="flex items-center gap-3"><button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-2xl border border-slate-200 p-2 text-slate-600 lg:hidden"><FiMenu size={20} /></button><div><p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Distributor App</p><h1 className="text-base font-semibold text-slate-900 sm:text-lg">{currentItem?.label || "Administration workspace"}</h1>{currentItem && <div className="mt-1 flex items-center gap-1 text-[11px] text-slate-500"><Link href="/distributor/admin/workspace/dashboard" className="hover:text-[#105B92]">Dashboard</Link>{workspaceSection !== "dashboard" && <><span>/</span><span className="font-semibold text-slate-700">{currentItem.label}</span></>}</div>}</div></div>{currentItem && <div className="flex items-center gap-3"><Link href="/distributor/admin/workspace/notifications" aria-label="View notifications" className="relative rounded-2xl border border-slate-200 bg-white p-2 text-slate-600"><FiBell size={18} />{selectedResult?.data?.notifications?.length > 0 && <span className="absolute -right-1 -top-1 rounded-full bg-[#105B92] px-1 text-[10px] text-white">{Math.min(selectedResult.data.notifications.length, 9)}</span>}</Link><div className="hidden items-center gap-3 sm:flex"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${live ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}>{loading ? "Loading" : live ? "Live ERPNext" : "Setup required"}</span><div className="text-right"><p className="text-sm font-semibold text-slate-900">{currentProfile.route || "No territory mapped"}</p><p className="text-xs text-slate-500">{live ? currentProfile.preferredWarehouse || "ERPNext customer linked" : "Select a mapped distributor"}</p></div></div></div>}</div></header><main className={`${styles.content} min-w-0 px-3 py-4 pb-28 sm:px-6 sm:py-6 sm:pb-28 lg:pb-6`}>{!pathname.startsWith("/distributor/admin/workspace/") && <p className="mb-5 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3 text-sm text-blue-800">Administration settings and records are company-wide. The selected distributor applies to the workspace pages above.</p>}{children}</main></div>
    <nav aria-label="Distributor admin mobile navigation" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-2 pt-2 backdrop-blur lg:hidden" style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}>
      <div className="flex items-stretch gap-1">
        {distributorMobileNav.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const section = item.href === "/distributor" ? "dashboard" : item.href.split("/").pop();
          const href = `/distributor/admin/workspace/${section}`;
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl px-1 py-2 text-center text-[11px] font-medium transition ${active ? "bg-blue-50 text-[#105B92]" : "text-slate-500"}`}><Icon size={18} /><span className="mt-1 leading-tight">{item.label}</span></Link>;
        })}
      </div>
    </nav>
  </div>;
}
export default function DistributorAdminShell({ children }) { return <AdminWorkspaceProvider><Shell>{children}</Shell></AdminWorkspaceProvider>; }
