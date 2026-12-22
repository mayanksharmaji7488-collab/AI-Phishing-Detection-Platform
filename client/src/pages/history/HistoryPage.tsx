import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Clock3, Loader2, Search } from "lucide-react";
import api from "../../lib/api";
import type { PaginationInfo, ScanRecord } from "../../types";

interface ScansResponse {
  success: boolean;
  scope: "global" | "personal";
  scans: ScanRecord[];
  pagination: PaginationInfo;
}

export default function HistoryPage() {
  const [searchParams] = useSearchParams();
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [scope, setScope] = useState<"global" | "personal">("personal");
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });
  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [typeFilter, setTypeFilter] = useState<"" | "url" | "email">("");
  const [riskFilter, setRiskFilter] = useState<"" | "Low" | "Medium" | "High">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function fetchScans() {
      try {
        setLoading(true);
        setError("");
        const response = await api.get<ScansResponse>("/scans", {
          params: {
            page,
            limit: 10,
            ...(search.trim() ? { search: search.trim() } : {}),
            ...(typeFilter ? { type: typeFilter } : {}),
            ...(riskFilter ? { riskLevel: riskFilter } : {}),
          },
        });
        if (mounted) {
          setScans(response.data.scans);
          setScope(response.data.scope);
          setPagination(response.data.pagination);
        }
      } catch {
        if (mounted) {
          setError("Unable to load scan history.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void fetchScans();
    return () => {
      mounted = false;
    };
  }, [page, search, typeFilter, riskFilter]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {scope === "global" ? "Collective Scan History" : "My Scan History"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {scope === "global"
              ? "Viewing scan records across all registered users."
              : "Viewing your personal URL and email scan history."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by scan type"
            value={typeFilter}
            onChange={(e) => {
              setPage(1);
              setTypeFilter(e.target.value as "" | "url" | "email");
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
          >
            <option value="">All Types</option>
            <option value="url">URL</option>
            <option value="email">Email</option>
          </select>

          <select
            aria-label="Filter by risk level"
            value={riskFilter}
            onChange={(e) => {
              setPage(1);
              setRiskFilter(e.target.value as "" | "Low" | "Medium" | "High");
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
          >
            <option value="">All Risk Levels</option>
            <option value="Low">Low Risk</option>
            <option value="Medium">Medium Risk</option>
            <option value="High">High Risk</option>
          </select>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Search target..."
              className="w-44 bg-transparent text-sm outline-none"
            />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-slate-500">
            <Loader2 size={20} className="mr-2 animate-spin text-blue-600" />
            Loading scan history...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-red-600">{error}</div>
        ) : scans.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No scan records match your query.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Target</th>
                  <th className="px-5 py-4 font-semibold">Type</th>
                  {scope === "global" && (
                    <th className="px-5 py-4 font-semibold">User</th>
                  )}
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Risk Score</th>
                  <th className="px-5 py-4 font-semibold">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scans.map((scan) => (
                  <tr key={scan._id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-sm font-medium text-slate-800">
                      {scan.target}
                    </td>
                    <td className="px-5 py-4 text-sm uppercase text-slate-500">
                      {scan.type}
                    </td>
                    {scope === "global" && (
                      <td className="px-5 py-4 text-sm text-slate-500">
                        {typeof scan.userId === "object" && scan.userId?.email
                          ? scan.userId.email
                          : "—"}
                      </td>
                    )}
                    <td className="px-5 py-4 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} />
                        {new Date(scan.createdAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-slate-700">
                      {scan.riskScore}%
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          scan.riskLevel === "Low"
                            ? "bg-emerald-50 text-emerald-700"
                            : scan.riskLevel === "Medium"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-red-50 text-red-700"
                        }`}
                      >
                        {scan.classification}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 text-sm">
            <span className="text-slate-500">
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
