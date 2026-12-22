import { useEffect, useState } from "react";
import { Shield, Loader2, Clock3 } from "lucide-react";
import api from "../../lib/api";
import type { AuditLogRecord, PaginationInfo } from "../../types";

interface AuditLogsResponse {
  success: boolean;
  logs: AuditLogRecord[];
  pagination: PaginationInfo;
}

export default function AdminPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 0,
  });
  const [outcome, setOutcome] = useState<"" | "success" | "denied">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function fetchLogs() {
      try {
        setLoading(true);
        setError("");
        const response = await api.get<AuditLogsResponse>("/admin/audit-logs", {
          params: {
            page,
            limit: 15,
            ...(outcome ? { outcome } : {}),
          },
        });
        if (mounted) {
          setLogs(response.data.logs);
          setPagination(response.data.pagination);
        }
      } catch {
        if (mounted) {
          setError("Unable to load security audit logs.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    void fetchLogs();
    return () => {
      mounted = false;
    };
  }, [page, outcome]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Security & Administration
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Governance audit trail for role changes, account updates, and denied access attempts.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Filter audit outcome"
            value={outcome}
            onChange={(e) => {
              setPage(1);
              setOutcome(e.target.value as "" | "success" | "denied");
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
          >
            <option value="">All Outcomes</option>
            <option value="success">Success</option>
            <option value="denied">Denied</option>
          </select>

          <div className="inline-flex items-center gap-2 rounded-lg bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700">
            <Shield size={15} />
            Admin Only
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-slate-500">
            <Loader2 size={20} className="mr-2 animate-spin text-blue-600" />
            Loading audit logs...
          </div>
        ) : error ? (
          <div className="p-8 text-center text-sm text-red-600">{error}</div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No audit events recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[750px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Timestamp</th>
                  <th className="px-5 py-4 font-semibold">Actor</th>
                  <th className="px-5 py-4 font-semibold">Action</th>
                  <th className="px-5 py-4 font-semibold">Target</th>
                  <th className="px-5 py-4 font-semibold">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log._id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-sm text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} />
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-700">
                      {log.actorEmail ?? "System"}
                      {log.actorRole && (
                        <span className="ml-2 text-xs text-slate-400">
                          ({log.actorRole})
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-800">
                      {log.action}
                    </td>
                    <td className="px-5 py-4 text-sm text-slate-600">
                      {log.targetType}
                      {log.targetId ? `: ${log.targetId}` : ""}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          log.outcome === "success"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {log.outcome}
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
