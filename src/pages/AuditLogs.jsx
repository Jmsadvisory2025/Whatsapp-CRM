// src/pages/AuditLogs.jsx
// Route: /audit-logs (only visible & accessible to pranjalvejani2111@gmail.com)

import React, { useEffect, useState, useCallback, useRef } from "react";
import { Navigate } from "react-router-dom";
import axios from "axios";
import { canViewAuditLogs } from "../store/authUtils";
import {
  Search,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Layers,
  List,
  Building2,
  User,
  Globe,
  Monitor,
  Clock,
  AlertCircle,
  Code2,
  Calendar,
  Copy,
  Check,
  Eye,
} from "lucide-react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const CATEGORIES = [
  { value: "", label: "All Actions" },
  { value: "auth", label: "Auth" },
  { value: "client", label: "Client" },
  { value: "waba", label: "WABA" },
  { value: "template", label: "Template" },
  { value: "campaign", label: "Campaign" },
  { value: "message", label: "Message" },
  { value: "webhook", label: "Webhook" },
  { value: "api", label: "API" },
];

const STATUS_CODE_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "200", label: "200 OK" },
  { value: "201", label: "201 Created" },
  { value: "204", label: "204 No Content" },
  { value: "400", label: "400 Bad Request" },
  { value: "401", label: "401 Unauthorized" },
  { value: "403", label: "403 Forbidden" },
  { value: "404", label: "404 Not Found" },
  { value: "429", label: "429 Too Many Requests" },
  { value: "500", label: "500 Server Error" },
];

const PAGE_SIZE_OPTIONS = [25, 50, 100, 200];

const CATEGORY_COLORS = {
  auth: { bg: "#EFF6FF", color: "#165DFF", border: "#BFDBFE" },
  client: { bg: "#ECFDF5", color: "#047857", border: "#A7F3D0" },
  waba: { bg: "#F0FDF4", color: "#15803D", border: "#BBF7D0" },
  template: { bg: "#FFFBEB", color: "#B45309", border: "#FDE68A" },
  campaign: { bg: "#F5F3FF", color: "#6D28D9", border: "#DDD6FE" },
  message: { bg: "#F0F9FF", color: "#0369A1", border: "#BAE6FD" },
  webhook: { bg: "#FDF2F8", color: "#BE185D", border: "#FBCFE8" },
  api: { bg: "#F8FAFC", color: "#334155", border: "#CBD5E1" },
};

const METHOD_COLORS = {
  GET: { bg: "#EFF6FF", color: "#165DFF" },
  POST: { bg: "#ECFDF5", color: "#047857" },
  PUT: { bg: "#FFFBEB", color: "#B45309" },
  PATCH: { bg: "#FEF3C7", color: "#92400E" },
  DELETE: { bg: "#FEF2F2", color: "#B91C1C" },
};

const getStatusStyle = (code) => {
  const num = Number(code);
  if (num >= 200 && num < 300) {
    return { bg: "#ECFDF5", color: "#15803D", border: "#A7F3D0" };
  }
  if (num >= 300 && num < 400) {
    return { bg: "#EFF6FF", color: "#165DFF", border: "#BFDBFE" };
  }
  if (num >= 400 && num < 500) {
    return { bg: "#FFFBEB", color: "#B45309", border: "#FDE68A" };
  }
  if (num >= 500) {
    return { bg: "#FEF2F2", color: "#B91C1C", border: "#FECACA" };
  }
  return { bg: "#F1F5F9", color: "#475569", border: "#CBD5E1" };
};

const formatDateTime = (iso) => {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    return d.toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    });
  } catch {
    return iso;
  }
};

const formatShortDate = (yyyyMmDd) => {
  if (!yyyyMmDd) return "";
  try {
    const [y, m, d] = yyyyMmDd.split("-");
    const dt = new Date(Number(y), Number(m) - 1, Number(d));
    return dt.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return yyyyMmDd;
  }
};

function CompactDatePicker({ value, onChange, label }) {
  const inputRef = useRef(null);

  const openPicker = () => {
    if (!inputRef.current) return;
    if (typeof inputRef.current.showPicker === "function") {
      inputRef.current.showPicker();
    } else {
      inputRef.current.focus();
      inputRef.current.click();
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={openPicker}
        title={value ? `${label}: ${formatShortDate(value)}` : `Select ${label} date`}
        className={`h-9 inline-flex items-center gap-1.5 px-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer shrink-0 ${
          value
            ? "border-[#165DFF]/40 bg-blue-50/50 text-[#165DFF]"
            : "border-[#E5E7EB] bg-white text-[#64748B] hover:border-[#165DFF]/40 hover:text-[#165DFF]"
        }`}
      >
        <Calendar size={14} className="shrink-0" />
        <span>{value ? formatShortDate(value) : label}</span>
      </button>
      <input
        ref={inputRef}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        aria-label={`${label} date`}
        className="sr-only"
      />
    </div>
  );
}

function LogDetailModal({ log, onClose }) {
  const [copied, setCopied] = useState(false);

  if (!log) return null;

  const statusStyle = getStatusStyle(log.status_code);
  const methodStyle = METHOD_COLORS[log.method?.toUpperCase()] || {
    bg: "#F1F5F9",
    color: "#334155",
  };
  const catStyle = CATEGORY_COLORS[log.category] || CATEGORY_COLORS.api;

  const handleCopyMetadata = () => {
    navigator.clipboard?.writeText(JSON.stringify(log.metadata || {}, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#172033]/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden text-[#172033]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 bg-[#FAFAFC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wide"
              style={{ background: methodStyle.bg, color: methodStyle.color }}
            >
              {log.method || "—"}
            </span>
            <h3 className="text-sm font-bold text-[#172033] truncate">
              {log.action || "Audit Log Detail"}
            </h3>
            <span className="text-xs text-[#64748B] font-mono">#{log.id}</span>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-slate-200/70 transition-colors cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {/* Badges row */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
              style={{
                background: statusStyle.bg,
                color: statusStyle.color,
                borderColor: statusStyle.border,
              }}
            >
              HTTP {log.status_code ?? "—"}
            </span>
            {log.category && (
              <span
                className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold border capitalize"
                style={{
                  background: catStyle.bg,
                  color: catStyle.color,
                  borderColor: catStyle.border,
                }}
              >
                {log.category}
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 text-xs text-[#64748B] ml-auto">
              <Clock size={13} />
              {formatDateTime(log.created_at)}
            </span>
          </div>

          {/* Endpoint Path */}
          <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
              Request Path
            </div>
            <div className="font-mono text-xs text-[#172033] break-all">
              {log.path || "—"}
            </div>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                <User size={12} /> Actor
              </div>
              <div className="font-semibold text-[#172033] break-all">
                {log.actor_email || "—"}
              </div>
              {log.actor_id != null && (
                <div className="text-[11px] text-[#64748B] mt-0.5">
                  Actor ID: {log.actor_id}
                </div>
              )}
            </div>

            <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                <Building2 size={12} /> Client
              </div>
              <div className="font-semibold text-[#172033]">
                {!log.client_name || log.client_name === "TechProvider / Unassigned"
                  ? "TechProvider"
                  : log.client_name}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">
                {log.client_id != null ? `ID: ${log.client_id}` : "No client ID"}
                {log.client_phone_number_id
                  ? ` · Phone ID: ${log.client_phone_number_id}`
                  : ""}
              </div>
            </div>

            <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                <Globe size={12} /> IP Address
              </div>
              <div className="font-mono text-xs text-[#172033]">
                {log.ip_address || "—"}
              </div>
            </div>

            <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                <Monitor size={12} /> Device
              </div>
              <div className="text-xs text-[#172033]">{log.device || "—"}</div>
            </div>
          </div>

          {/* User Agent */}
          {log.user_agent && (
            <div className="bg-[#FAFAFC] border border-slate-200 rounded-xl p-3">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                User Agent
              </div>
              <div className="font-mono text-[11px] text-[#64748B] break-all">
                {log.user_agent}
              </div>
            </div>
          )}

          {/* Metadata JSON */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                <Code2 size={13} /> Metadata
              </div>
              <button
                onClick={handleCopyMetadata}
                className="inline-flex items-center gap-1 text-xs text-[#165DFF] hover:text-[#1248CC] font-semibold cursor-pointer"
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                {copied ? "Copied" : "Copy JSON"}
              </button>
            </div>
            <pre className="bg-[#0F172A] text-slate-100 rounded-xl p-3.5 text-xs font-mono overflow-x-auto max-h-56">
              {JSON.stringify(log.metadata ?? {}, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

function LogTable({ logs, onSelectLog, hideClientColumn = false }) {
  if (!logs || logs.length === 0) {
    return (
      <div className="py-12 text-center text-[#64748B] text-xs">
        No audit logs found matching your filters.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-[#FAFAFC] border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
            <th className="py-2.5 px-3.5 whitespace-nowrap">ID</th>
            <th className="py-2.5 px-3.5 whitespace-nowrap">Time</th>
            <th className="py-2.5 px-3.5">Actor</th>
            {!hideClientColumn && <th className="py-2.5 px-3.5">Client</th>}
            <th className="py-2.5 px-3.5">Category</th>
            <th className="py-2.5 px-3.5">Action / Path</th>
            <th className="py-2.5 px-3.5">Status</th>
            <th className="py-2.5 px-3.5">IP / Device</th>
            <th className="py-2.5 px-3.5 text-right">View</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-xs">
          {logs.map((log) => {
            const statusStyle = getStatusStyle(log.status_code);
            const methodStyle = METHOD_COLORS[log.method?.toUpperCase()] || {
              bg: "#F1F5F9",
              color: "#334155",
            };
            const catStyle =
              CATEGORY_COLORS[log.category] || CATEGORY_COLORS.api;

            return (
              <tr
                key={log.id}
                onClick={() => onSelectLog(log)}
                className="hover:bg-blue-50/30 cursor-pointer transition-colors"
              >
                <td className="py-2.5 px-3.5 whitespace-nowrap font-mono text-[11px] font-semibold text-[#172033]">
                  #{log.id}
                </td>
                <td className="py-2.5 px-3.5 whitespace-nowrap text-[#64748B] text-[11px]">
                  {formatDateTime(log.created_at)}
                </td>
                <td className="py-2.5 px-3.5">
                  <div
                    className="font-medium text-[#172033] max-w-[165px] truncate"
                    title={log.actor_email}
                  >
                    {log.actor_email || "—"}
                  </div>
                </td>
                {!hideClientColumn && (
                  <td className="py-2.5 px-3.5">
                    {log.client_name && log.client_name !== "TechProvider / Unassigned" ? (
                      <div
                        className="font-medium text-[#172033] max-w-[150px] truncate"
                        title={log.client_name}
                      >
                        {log.client_name}
                      </div>
                    ) : (
                      <span className="font-medium text-[#165DFF]">TechProvider</span>
                    )}
                  </td>
                )}
                <td className="py-2.5 px-3.5 whitespace-nowrap">
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border capitalize"
                    style={{
                      background: catStyle.bg,
                      color: catStyle.color,
                      borderColor: catStyle.border,
                    }}
                  >
                    {log.category || "—"}
                  </span>
                </td>
                <td className="py-2.5 px-3.5 max-w-[230px]">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                      style={{
                        background: methodStyle.bg,
                        color: methodStyle.color,
                      }}
                    >
                      {log.method || "—"}
                    </span>
                    <span
                      className="font-semibold text-[#172033] truncate"
                      title={log.action}
                    >
                      {log.action || "—"}
                    </span>
                  </div>
                  <div
                    className="font-mono text-[11px] text-[#64748B] truncate mt-0.5"
                    title={log.path}
                  >
                    {log.path || "—"}
                  </div>
                </td>
                <td className="py-2.5 px-3.5 whitespace-nowrap">
                  <span
                    className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border font-mono"
                    style={{
                      background: statusStyle.bg,
                      color: statusStyle.color,
                      borderColor: statusStyle.border,
                    }}
                  >
                    {log.status_code ?? "—"}
                  </span>
                </td>
                <td className="py-2.5 px-3.5">
                  <div className="font-mono text-[11px] text-[#172033]">
                    {log.ip_address || "—"}
                  </div>
                  <div
                    className="text-[10px] text-[#64748B] max-w-[140px] truncate"
                    title={log.device}
                  >
                    {log.device || "—"}
                  </div>
                </td>
                <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectLog(log);
                    }}
                    className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#64748B] hover:text-[#165DFF] hover:bg-blue-50 transition-colors cursor-pointer"
                    title="Inspect log details"
                  >
                    <Eye size={14} />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function AuditLogs() {
  const userEmail =
    localStorage.getItem("ownerEmail") || localStorage.getItem("orgEmail") || "";

  // Strictly restrict this page to pranjalvejani2111@gmail.com
  if (!canViewAuditLogs(userEmail)) {
    return <Navigate to="/" replace />;
  }

  const token = localStorage.getItem("accessToken");

  // Filter & query state
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [clientId, setClientId] = useState("all");
  const [category, setCategory] = useState("");
  const [statusCode, setStatusCode] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groupByClient, setGroupByClient] = useState(false);

  // Data state
  const [data, setData] = useState(null);
  const [allClients, setAllClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLog, setSelectedLog] = useState(null);
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const abortRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchLogs = useCallback(async () => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);

    try {
      const params = {
        page,
        page_size: pageSize,
      };
      if (clientId && clientId !== "all") params.client_id = clientId;
      if (category) params.category = category;
      if (statusCode) params.status_code = statusCode;
      if (debouncedSearch) params.search = debouncedSearch;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;
      if (groupByClient) params.group_by = "client";

      const res = await axios.get(`${API_BASE_URL}api/techprovider/audit-logs/`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        params,
        signal: controller.signal,
      });

      setData(res.data);
      const incomingClients = (res.data?.clients_summary || []).filter(
        (c) => c.client_id != null
      );
      if (incomingClients.length > 0) {
        setAllClients((prev) => {
          // If unfiltered (all clients & no category/search/date/status), refresh full counts
          if (
            clientId === "all" &&
            !category &&
            !statusCode &&
            !debouncedSearch &&
            !dateFrom &&
            !dateTo
          ) {
            return incomingClients;
          }
          // Otherwise merge so existing client options never disappear from the dropdown
          const map = new Map(prev.map((c) => [String(c.client_id), c]));
          incomingClients.forEach((c) => map.set(String(c.client_id), c));
          return Array.from(map.values());
        });
      }
    } catch (err) {
      if (axios.isCancel(err) || err?.name === "CanceledError") return;
      const status = err?.response?.status;
      const respData = err?.response?.data;
      if (status === 403) {
        setError(respData?.error || "Tech provider access required.");
      } else if (status === 401) {
        setError(
          respData?.detail ||
            "Authentication credentials were not provided or expired."
        );
      } else {
        setError(
          respData?.error ||
            respData?.detail ||
            "Failed to load audit logs. Please try again."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [
    token,
    page,
    pageSize,
    clientId,
    category,
    statusCode,
    debouncedSearch,
    dateFrom,
    dateTo,
    groupByClient,
  ]);

  useEffect(() => {
    fetchLogs();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchLogs]);

  const hasActiveFilters =
    clientId !== "all" ||
    Boolean(category) ||
    Boolean(statusCode) ||
    Boolean(searchInput) ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const handleClearFilters = () => {
    setClientId("all");
    setCategory("");
    setStatusCode("");
    setSearchInput("");
    setDebouncedSearch("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const totalCount = data?.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const clientsSummary = allClients;
  const results = data?.results || [];
  const groupedByClient = data?.grouped_by_client || [];

  return (
    <div className="min-h-screen w-full bg-[#FAFAFC] p-5 sm:p-6 lg:p-7 space-y-5 font-sans text-[#172033]">
      {/* ── PAGE HEADER (Matches TechProviderClients, Dashboard, Templates) ── */}
      <div className="flex items-center justify-between flex-wrap gap-3 pb-3.5 min-h-[56px] border-b border-[#E5E7EB]/80">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#172033] leading-tight">
            Audit Logs
          </h1>
          <p className="text-xs text-[#64748B] mt-1 font-normal">
            {totalCount.toLocaleString()} total events · Monitor API requests, auth, WABA & campaign activity
          </p>
        </div>

        {/* Right Toolbar */}
        <div className="flex items-center flex-wrap gap-2.5">
          {/* View Mode Segmented Tabs */}
          <div className="inline-flex items-center bg-slate-100/90 p-1 rounded-xl border border-slate-200/70">
            <button
              type="button"
              onClick={() => {
                setGroupByClient(false);
                setPage(1);
              }}
              className={`h-7 px-3 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                !groupByClient
                  ? "bg-[#165DFF] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#172033]"
              }`}
            >
              <List size={13} />
              <span>Flat List</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGroupByClient(true);
                setPage(1);
              }}
              className={`h-7 px-3 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                groupByClient
                  ? "bg-[#165DFF] text-white shadow-xs"
                  : "text-[#64748B] hover:text-[#172033]"
              }`}
            >
              <Layers size={13} />
              <span>Group by Client</span>
            </button>
          </div>

          <button
            type="button"
            onClick={fetchLogs}
            disabled={loading}
            className="h-9 flex items-center gap-1.5 text-xs font-semibold px-3.5 bg-white border border-[#E5E7EB] rounded-xl text-[#172033] hover:border-[#165DFF]/40 hover:text-[#165DFF] hover:bg-blue-50/30 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              size={13}
              className={
                loading ? "animate-spin text-[#165DFF]" : "text-[#64748B]"
              }
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* ── SINGLE-LINE COMPACT FILTER BAR ── */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-3.5 shadow-xs">
        <div className="flex flex-wrap xl:flex-nowrap items-center gap-2">
          {/* Global Search */}
          <div className="relative flex-1 min-w-[180px]">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search email, path, action, IP..."
              className="w-full h-9 pl-8 pr-2.5 text-xs rounded-xl border border-[#E5E7EB] focus:outline-none focus:ring-2 focus:ring-[#165DFF]/15 focus:border-[#165DFF] bg-white text-[#172033] placeholder:text-[#94A3B8]"
            />
          </div>

          {/* Client Dropdown */}
          <select
            value={clientId}
            onChange={(e) => {
              setClientId(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full sm:w-[155px] px-2.5 text-xs rounded-xl border border-[#E5E7EB] focus:outline-none focus:ring-2 focus:ring-[#165DFF]/15 focus:border-[#165DFF] bg-white text-[#172033] shrink-0"
          >
            <option value="all">All Clients</option>
            <option value="unassigned">TechProvider</option>
            {clientsSummary.map((c) => (
              <option key={c.client_id} value={String(c.client_id)}>
                {c.client_name || `Client #${c.client_id}`} ({c.log_count})
              </option>
            ))}
          </select>

          {/* Category (All Actions) Dropdown */}
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full sm:w-[125px] px-2.5 text-xs rounded-xl border border-[#E5E7EB] focus:outline-none focus:ring-2 focus:ring-[#165DFF]/15 focus:border-[#165DFF] bg-white text-[#172033] shrink-0"
          >
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Status Code Dropdown */}
          <select
            value={statusCode}
            onChange={(e) => {
              setStatusCode(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full sm:w-[125px] px-2.5 text-xs rounded-xl border border-[#E5E7EB] focus:outline-none focus:ring-2 focus:ring-[#165DFF]/15 focus:border-[#165DFF] bg-white text-[#172033] shrink-0"
          >
            {STATUS_CODE_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          {/* Date Range (From / To) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <CompactDatePicker
              label="From"
              value={dateFrom}
              onChange={(val) => {
                setDateFrom(val);
                setPage(1);
              }}
            />
            <span className="text-xs text-[#94A3B8]">–</span>
            <CompactDatePicker
              label="To"
              value={dateTo}
              onChange={(val) => {
                setDateTo(val);
                setPage(1);
              }}
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              title="Clear all filters"
              className="h-9 inline-flex items-center gap-1 px-2.5 rounded-xl text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer shrink-0"
            >
              <X size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* ── ERROR BANNER ── */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-rose-700 text-xs font-medium">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchLogs}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* ── TABLE / GROUPED CONTENT ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading && !data ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2.5 text-[#64748B] text-xs">
            <RefreshCw size={22} className="animate-spin text-[#165DFF]" />
            <span>Loading audit logs...</span>
          </div>
        ) : groupByClient ? (
          <div className="divide-y divide-slate-200">
            {groupedByClient.length === 0 ? (
              <div className="py-12 text-center text-[#64748B] text-xs">
                No grouped audit logs found matching your filters.
              </div>
            ) : (
              groupedByClient.map((group) => {
                const groupKey = String(group.client_id ?? "unassigned");
                const isCollapsed = Boolean(collapsedGroups[groupKey]);
                return (
                  <div key={groupKey}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupKey)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-[#FAFAFC] hover:bg-slate-100/70 transition-colors text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#165DFF] flex items-center justify-center">
                          <Building2 size={14} />
                        </div>
                        <div>
                          <div className="text-xs font-bold text-[#172033]">
                            {!group.client_name || group.client_name === "TechProvider / Unassigned"
                              ? "TechProvider"
                              : group.client_name}
                          </div>
                          <div className="text-[11px] text-[#64748B]">
                            {group.client_id != null
                              ? `Client ID: ${group.client_id}`
                              : "No Client"}
                            {group.client_phone_number_id
                              ? ` · Phone ID: ${group.client_phone_number_id}`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#165DFF]">
                          {group.logs?.length ?? 0} logs
                        </span>
                        {isCollapsed ? (
                          <ChevronDown size={15} className="text-[#64748B]" />
                        ) : (
                          <ChevronUp size={15} className="text-[#64748B]" />
                        )}
                      </div>
                    </button>
                    {!isCollapsed && (
                      <LogTable
                        logs={group.logs || []}
                        onSelectLog={setSelectedLog}
                        hideClientColumn
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className={loading ? "opacity-60 transition-opacity" : ""}>
            <LogTable logs={results} onSelectLog={setSelectedLog} />
          </div>
        )}

        {/* Pagination Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-slate-200 bg-[#FAFAFC] text-xs text-[#64748B]">
          <div>
            Page <span className="font-semibold text-[#172033]">{page}</span> of{" "}
            <span className="font-semibold text-[#172033]">{totalPages}</span>{" "}
            ({totalCount.toLocaleString()} records)
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-lg border border-[#E5E7EB] bg-white font-semibold text-[#172033] hover:border-[#165DFF]/40 hover:text-[#165DFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="h-8 inline-flex items-center gap-1 px-3 rounded-lg border border-[#E5E7EB] bg-white font-semibold text-[#172033] hover:border-[#165DFF]/40 hover:text-[#165DFF] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Log Detail Modal */}
      <LogDetailModal log={selectedLog} onClose={() => setSelectedLog(null)} />
    </div>
  );
}
