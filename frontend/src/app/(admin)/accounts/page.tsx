"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { api } from "@/api/client";
import {
  Plus,
  Search,
  Users,
  Building,
  ShieldCheck,
  RefreshCw,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Edit2,
  Trash2,
} from "lucide-react";
import { DataTable, RowActions } from "@/components/DataTable";
import toast from "react-hot-toast";
import { FormRatingBadge } from '@/components/FormRatingBadge';

type FilterTab = "ALL" | "Customer" | "Supplier";

function extractPartyType(c: any): {
  type: "Customer" | "Supplier" | "Both";
  cleanCompany: string;
} {
  if (
    c.party_type === "Supplier" ||
    c.party_type === "Customer" ||
    c.party_type === "Both"
  ) {
    return { type: c.party_type, cleanCompany: c.company || "" };
  }
  const company = c.company || "";
  if (company.startsWith("[C]"))
    return { type: "Customer", cleanCompany: company.substring(3).trim() };
  if (company.startsWith("[V]"))
    return { type: "Supplier", cleanCompany: company.substring(3).trim() };
  if (company.startsWith("[B]"))
    return { type: "Both", cleanCompany: company.substring(3).trim() };

  if (c.group_name?.includes("Creditor"))
    return { type: "Supplier", cleanCompany: company };
  return { type: "Customer", cleanCompany: company };
}

export default function AccountsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterTab>("ALL");
  const [search, setSearch] = useState("");

  const { data: rawClients = [], isLoading, refetch } = useQuery({
    queryKey: ["clients"],
    refetchOnMount: "always",
    queryFn: () =>
      api
        .getClients()
        .then((data) =>
          Array.isArray(data)
            ? data
            : (data as any)?.items || (data as any)?.results || []
        ),
  });

  useEffect(() => {
    const handlePartyChanged = () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
    };
    window.addEventListener("vyavastha-parties-changed", handlePartyChanged);
    return () => window.removeEventListener("vyavastha-parties-changed", handlePartyChanged);
  }, [queryClient]);

  const clients = Array.isArray(rawClients) ? rawClients : [];

  const deleteMutation = useMutation({
    mutationFn: (id: number) => api.deleteClient(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["clients"] });
      window.dispatchEvent(new CustomEvent("vyavastha-parties-changed", { detail: { entity: "party", action: "delete" } }));
      toast.success("Party removed from directory");
    },
    onError: () => toast.error("Failed to delete party"),
  });

  const handleDelete = (id: number, name: string) => {
    if (confirm(`Are you sure you want to delete ${name || "this party"}?`)) {
      deleteMutation.mutate(id);
    }
  };

  const filteredClients = useMemo(() => {
    return clients.filter((c: any) => {
      const { type, cleanCompany } = extractPartyType(c);

      if (filter === "Customer" && type !== "Customer" && type !== "Both")
        return false;
      if (filter === "Supplier" && type !== "Supplier" && type !== "Both")
        return false;

      if (search.trim()) {
        const s = search.toLowerCase();
        const nameMatch = (c.name || c.party_name || "").toLowerCase().includes(s);
        const codeMatch = (c.party_code || "").toLowerCase().includes(s);
        const compMatch = cleanCompany.toLowerCase().includes(s);
        const phoneMatch = (c.phone || c.mobile_number || "").includes(s);
        const cityMatch = (c.city || "").toLowerCase().includes(s);
        const gstMatch = (c.gst_no || c.gstin || "").toLowerCase().includes(s);
        return nameMatch || codeMatch || compMatch || phoneMatch || cityMatch || gstMatch;
      }
      return true;
    });
  }, [clients, filter, search]);

  const totalParties = clients.length;
  const totalCustomers = clients.filter(
    (c: any) =>
      extractPartyType(c).type === "Customer" ||
      extractPartyType(c).type === "Both"
  ).length;
  const totalSuppliers = clients.filter(
    (c: any) =>
      extractPartyType(c).type === "Supplier" ||
      extractPartyType(c).type === "Both"
  ).length;
  const withGst = clients.filter(
    (c: any) => Boolean(c.gst_no || c.gstin)
  ).length;

  return (
    <div className="w-full space-y-5 font-sans pb-12">
      
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 pb-4 border-b border-white/[0.08]">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#4F8EF7]/10 border border-[#4F8EF7]/20 flex items-center justify-center text-[#4F8EF7] shrink-0">
            <Users size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F8EF7]">Enterprise Master</span>
              <span className="text-white/20">•</span>
              <span className="text-xs text-white/50">{totalParties} Registered Accounts</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">Party Master Directory</h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <button
            onClick={() => refetch()}
            className="p-2.5 rounded-xl border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06] text-white/60 hover:text-white transition-colors"
            title="Refresh Directory"
          >
            <RefreshCw size={15} />
          </button>
          <FormRatingBadge context="account" className="hidden sm:inline-flex" />
          <button
            onClick={() => router.push("/accounts/new")}
            className="flex items-center gap-2 bg-[#4F8EF7] hover:bg-[#3B7BE5] active:scale-[0.98] text-white px-5 py-2.5 rounded-xl text-sm font-bold transition-all shadow-lg shadow-[#4F8EF7]/20 cursor-pointer"
          >
            <Plus size={16} /> New Party Master
          </button>
        </div>
      </div>

      {/* ── KPI Row ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {[
          { label: "Total Parties", value: totalParties, icon: Users, color: "#4F8EF7", subtitle: `${totalCustomers} customers, ${totalSuppliers} vendors` },
          { label: "Active Customers", value: totalCustomers, icon: Building, color: "#38BDF8", subtitle: "Trade debtors & direct clients" },
          { label: "Active Suppliers", value: totalSuppliers, icon: Building, color: "#34D399", subtitle: "Trade creditors & contractors" },
          { label: "GST Compliant", value: withGst, icon: ShieldCheck, color: "#A855F7", subtitle: `${Math.round((withGst / (totalParties || 1)) * 100)}% tax verified` },
        ].map((kpi, idx) => {
          const Icon = kpi.icon;
          return (
            <div key={idx} className="bg-white/[0.03] border border-white/[0.08] rounded-2xl p-4 flex items-center gap-3.5 shadow-sm">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${kpi.color}15`, border: `1px solid ${kpi.color}30` }}>
                <Icon size={19} style={{ color: kpi.color }} />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-white/50 font-medium truncate">{kpi.label}</p>
                <p className="text-lg sm:text-xl font-bold leading-tight mt-0.5 text-white truncate">{kpi.value}</p>
                <p className="text-[10px] text-white/40 mt-0.5 truncate">{kpi.subtitle}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Filters & Search Bar (Edge-to-Edge) ───────────────────────── */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        
        {/* Segment Tabs */}
        <div className="flex bg-white/[0.04] border border-white/[0.08] p-1 rounded-xl gap-1">
          {[
            { id: "ALL", label: `All Parties (${totalParties})` },
            { id: "Customer", label: `Customers (${totalCustomers})` },
            { id: "Supplier", label: `Suppliers (${totalSuppliers})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id as FilterTab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? "bg-[#4F8EF7] text-white shadow-sm"
                  : "text-white/60 hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative flex-1 max-w-lg">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="text"
            placeholder="Search party name, code, contact person, mobile, city, GSTIN..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/[0.06] border border-white/[0.1] rounded-xl pl-9 pr-3.5 py-2 text-white text-xs sm:text-sm focus:outline-none focus:border-[#4F8EF7] transition-all placeholder:text-white/30"
          />
        </div>
      </div>

      {/* ── DataTable Container (Full width, zero side blanks) ──────── */}
      <div className="bg-white/[0.03] border border-white/[0.08] rounded-2xl overflow-hidden shadow-sm">
        <DataTable
          columns={[
            {
              key: "party_code",
              label: "Code",
              mono: true,
              render: (val, row) => (
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] text-white/90">
                  {val || row.code || "—"}
                </span>
              ),
            },
            {
              key: "name",
              label: "Party Details",
              render: (val, row) => {
                const { cleanCompany } = extractPartyType(row);
                return (
                  <div className="flex flex-col">
                    <span className="font-semibold text-white text-sm hover:text-[#4F8EF7] transition-colors">
                      {val || row.party_name}
                    </span>
                    <span className="text-[11px] text-white/45">
                      {cleanCompany || row.group_name || "Direct Client"}
                    </span>
                  </div>
                );
              },
            },
            {
              key: "party_type",
              label: "Type",
              render: (_val, row) => {
                const { type } = extractPartyType(row);
                const color =
                  type === "Customer"
                    ? "bg-blue-500/10 text-blue-400 border-blue-500/30"
                    : type === "Supplier"
                    ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                    : "bg-purple-500/10 text-purple-400 border-purple-500/30";
                return (
                  <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${color}`}>
                    {type}
                  </span>
                );
              },
            },
            {
              key: "phone",
              label: "Contact",
              render: (val: any, row: any) => (
                <div className="flex flex-col text-xs text-white/70">
                  <span className="font-medium">{String(row.contact_person || "—")}</span>
                  <span className="text-[11px] text-white/45 font-mono">{String(val || row.mobile_number || "—")}</span>
                </div>
              ),
            },
            {
              key: "city",
              label: "Location",
              render: (val: any, row: any) => (
                <div className="flex flex-col text-xs text-white/70">
                  <span>{String(val || "—")}</span>
                  <span className="text-[11px] text-white/45">{String(row.state_name || "")}</span>
                </div>
              ),
            },
            {
              key: "gst_no",
              label: "GSTIN",
              mono: true,
              render: (val: any, row: any) => {
                const gst = val || row.gstin;
                if (!gst) return <span className="text-white/30 text-xs">Unregistered</span>;
                return (
                  <span className="font-mono text-xs font-semibold text-[#4F8EF7] bg-[#4F8EF7]/10 px-2 py-0.5 rounded border border-[#4F8EF7]/20">
                    {String(gst)}
                  </span>
                );
              },
            },
            {
              key: "is_active",
              label: "Status",
              render: (val) => {
                const active = val !== false;
                return (
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${active ? "bg-emerald-400" : "bg-red-400"}`} />
                    <span className="text-xs text-white/70 font-medium">
                      {active ? "Active" : "Inactive"}
                    </span>
                  </div>
                );
              },
            },
          ]}
          rows={filteredClients}
          loading={isLoading}
          onRowClick={(row) => router.push(`/accounts/${row.id}`)}
          empty={
            <div className="p-12 text-center">
              <Users size={36} className="text-white/20 mx-auto mb-3" />
              <p className="text-sm font-semibold text-white/70">No parties match your criteria</p>
              <p className="text-xs text-white/40 mt-1">Try modifying your search or add a new party master record.</p>
              <button
                onClick={() => router.push("/accounts/new")}
                className="mt-4 px-4 py-2 bg-[#4F8EF7] text-white text-xs font-bold rounded-xl shadow-sm cursor-pointer"
              >
                Add New Party
              </button>
            </div>
          }
          actions={(row) => (
            <RowActions
              onEdit={() => router.push(`/accounts/${row.id}/edit`)}
              onDelete={() => handleDelete(row.id, row.name || row.party_name)}
            />
          )}
        />
        <div className="px-4 py-3 border-t border-white/[0.08] flex items-center justify-between text-xs text-white/40">
          <span>Showing {filteredClients.length} of {clients.length} parties</span>
          <span>Click any row to view ledger statement and profile</span>
        </div>
      </div>

    </div>
  );
}
