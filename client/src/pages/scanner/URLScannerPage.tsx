import { useState, type FormEvent } from "react";
import {
  Globe,
  ScanSearch,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Loader2,
  Clock3,
  Lock,
  Unlock,
} from "lucide-react";
import api from "../../lib/api";
import { validateUrlInput } from "../../lib/scannerValidation";
import type { UrlAnalysisResult } from "../../types";

interface ScanUrlResponse {
  success: boolean;
  scanId: string;
  result: UrlAnalysisResult;
  message?: string;
}

export default function URLScannerPage() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<UrlAnalysisResult | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validationError = validateUrlInput(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setLoading(true);
      const response = await api.post<ScanUrlResponse>("/scans/url", {
        url: url.trim(),
      });
      setResult(response.data.result);
      setScanId(response.data.scanId);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "response" in err) {
        const resp = (
          err as { response?: { data?: { message?: string } } }
        ).response;
        setError(resp?.data?.message || "Failed to analyze URL.");
      } else {
        setError("Unable to connect to the detection service.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">URL Scanner</h1>
        <p className="mt-1 text-sm text-slate-500">
          Inspect URLs for phishing patterns, lookalike brand impersonation, suspicious TLDs, and obfuscation.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <label
          htmlFor="url-input"
          className="mb-2 block text-sm font-semibold text-slate-700"
        >
          Target URL
        </label>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Globe
              size={18}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="url-input"
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com/login"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-3 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <ScanSearch size={17} />
                Scan URL
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle size={17} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {result && (
        <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {result.classification === "Safe" ? (
                  <ShieldCheck size={22} className="text-emerald-600" />
                ) : result.classification === "Suspicious" ? (
                  <AlertTriangle size={22} className="text-amber-600" />
                ) : (
                  <ShieldAlert size={22} className="text-red-600" />
                )}
                <h2 className="text-lg font-bold text-slate-900">
                  Classification: {result.classification}
                </h2>
              </div>
              <p className="break-all text-xs text-slate-500">
                Normalized URL: <span className="font-mono">{result.normalizedUrl}</span>
              </p>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-xs uppercase tracking-wider text-slate-400">
                  Risk Score
                </p>
                <p className="text-3xl font-bold text-slate-900">
                  {result.riskScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </p>
              </div>
              <span
                className={`rounded-full px-3.5 py-1.5 text-xs font-bold ${
                  result.riskLevel === "Low"
                    ? "bg-emerald-50 text-emerald-700"
                    : result.riskLevel === "Medium"
                      ? "bg-amber-50 text-amber-700"
                      : "bg-red-50 text-red-700"
                }`}
              >
                {result.riskLevel} Risk
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-400">Hostname</p>
              <p className="mt-0.5 truncate font-mono font-semibold text-slate-800">
                {result.hostname}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-400">Transport Protocol</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-slate-800">
                {result.isHttps ? (
                  <>
                    <Lock size={14} className="text-emerald-600" />
                    HTTPS (not proof of safety)
                  </>
                ) : (
                  <>
                    <Unlock size={14} className="text-amber-600" />
                    HTTP (Unencrypted)
                  </>
                )}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-400">Analyzed At</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 font-medium text-slate-700">
                <Clock3 size={14} />
                {new Date(result.analyzedAt).toLocaleString()}
              </p>
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-sm font-bold text-slate-800">
              Detection Reasons
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-600">
              {result.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>

          {result.indicators.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-800">
                Suspicious Indicators ({result.indicators.length})
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {result.indicators.map((ind) => (
                  <div
                    key={ind.code}
                    className="rounded-lg border border-slate-200 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-800">
                        {ind.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          ind.severity === "high"
                            ? "bg-red-50 text-red-700"
                            : ind.severity === "medium"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        +{ind.weight}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{ind.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {scanId && (
            <p className="text-xs text-slate-400">
              Persisted Scan ID: <span className="font-mono">{scanId}</span> · Heuristic analysis does not guarantee phishing identification.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
