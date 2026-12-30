"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
const Context = createContext(null);
export function AdminWorkspaceProvider({ children }) {
  const pathname = usePathname();
  const [accounts, setAccounts] = useState([]), [selected, setSelected] = useState([]), [results, setResults] = useState([]), [loading, setLoading] = useState(false), [error, setError] = useState("");
  useEffect(() => {
    const token = localStorage.getItem("distributor-admin-token");
    if (!token) return;
    fetch("/api/distributor/admin/bulk-management", { headers: { Authorization: `Bearer ${token}` } }).then(async (response) => {
      const body = await response.json(); if (!response.ok) throw new Error(body.message); setAccounts(body.records || []);
    }).catch((err) => setError(err.message));
  }, [pathname === "/distributor/admin/signin", pathname === "/distributor/admin/register"]);
  useEffect(() => {
    if (!selected.length) { setResults([]); setLoading(false); return; }
    const controller = new AbortController();
    const query = new URLSearchParams(); selected.forEach((id) => query.append("accountId", id));
    setLoading(true); setError(""); setResults([]);
    fetch(`/api/distributor/admin/workspace?${query}`, { signal: controller.signal, headers: { Authorization: `Bearer ${localStorage.getItem("distributor-admin-token")}` } }).then(async (response) => {
      const body = await response.json(); if (!response.ok) throw new Error(body.message); setResults(body.results || []);
    }).catch((err) => { if (err.name !== "AbortError") setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selected]);
  return <Context.Provider value={{ accounts, selected, setSelected, results, loading, error }}>{children}</Context.Provider>;
}
export const useAdminWorkspace = () => useContext(Context);
