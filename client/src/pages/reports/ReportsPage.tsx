import { useState } from "react";
import { Download, FileSpreadsheet, FileJson, ShieldCheck } from "lucide-react";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { PERMISSIONS } from "../../lib/rbac";

export default function ReportsPage() {
  const { can } = useAuth();
  const [downloading, setDownloading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const canExport = can(PERMISSIONS.DATA_EXPORT_ALL);

  async function handleExport(format: "csv" | "json") {
    try {
      setDownloading(format);
      setError("");

      const response = await api.get("/scans/export", {
        params: { format },
        responseType: format === "csv" ? "blob" : "json",
      });

      const blob =
        format === "csv"
          ? (response.data as Blob)
          : new Blob([JSON.stringify(response.data, null, 2)], {
              type: "application/json",
            });

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `sclaria-detection-report.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Failed to export collective detection report.");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Threat Reports</h1>
          <p className="mt-1 text-sm text-slate-500">
            Export collective scan records and download detection reports.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700">
          <ShieldCheck size={16} />
          Admin & Analyst Access
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <FileSpreadsheet size={22} />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Export Collective Scans (CSV)
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Download all platform scan records in spreadsheet-compatible CSV format.
          </p>
          <button
            type="button"
            disabled={!canExport || downloading !== null}
            onClick={() => void handleExport("csv")}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
          >
            <Download size={16} />
            {downloading === "csv" ? "Exporting CSV..." : "Download CSV Report"}
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <FileJson size={22} />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Download Detection Report (JSON)
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Download structured JSON detection logs and metadata for external SIEM tools.
          </p>
          <button
            type="button"
            disabled={!canExport || downloading !== null}
            onClick={() => void handleExport("json")}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
          >
            <Download size={16} />
            {downloading === "json" ? "Exporting JSON..." : "Download JSON Report"}
          </button>
        </div>
      </div>
    </div>
  );
}
