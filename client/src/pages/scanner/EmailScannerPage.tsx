import { useState, type FormEvent } from "react";
import {
  Mail,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
  Loader2,
  Clock3,
  Link2,
} from "lucide-react";
import api from "../../lib/api";
import { validateEmailInput } from "../../lib/scannerValidation";
import type { EmailAnalysisResult } from "../../types";

interface ScanEmailResponse {
  success: boolean;
  scanId: string;
  result: EmailAnalysisResult;
  message?: string;
}

export default function EmailScannerPage() {
  const [sender, setSender] = useState("");
  const [replyTo, setReplyTo] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [headers, setHeaders] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<EmailAnalysisResult | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const validationError = validateEmailInput({ sender, subject, body });
    if (validationError) {
      setError(validationError);
      return;
    }

    try {
      setLoading(true);
      const response = await api.post<ScanEmailResponse>("/scans/email", {
        sender: sender.trim(),
        replyTo: replyTo.trim() || undefined,
        subject: subject.trim(),
        body: body.trim(),
        headers: headers.trim() || undefined,
      });
      setResult(response.data.result);
      setScanId(response.data.scanId);
    } catch (err: unknown) {
      if (typeof err === "object" && err !== null && "response" in err) {
        const resp = (
          err as { response?: { data?: { message?: string } } }
        ).response;
        setError(resp?.data?.message || "Failed to analyze email.");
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
        <h1 className="text-2xl font-bold text-slate-900">Email Analyzer</h1>
        <p className="mt-1 text-sm text-slate-500">
          Analyze email metadata, sender/Reply-To mismatches, authentication headers, suspicious language, and embedded URLs.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="sender-input"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Sender Address *
            </label>
            <input
              id="sender-input"
              type="text"
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              placeholder="support@example.com"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="replyto-input"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Reply-To Address (Optional)
            </label>
            <input
              id="replyto-input"
              type="text"
              value={replyTo}
              onChange={(e) => setReplyTo(e.target.value)}
              placeholder="billing@other-domain.com"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="subject-input"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Subject *
          </label>
          <input
            id="subject-input"
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Urgent: Verify your account within 24 hours"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="body-input"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Email Body *
          </label>
          <textarea
            id="body-input"
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Paste the email content here..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="headers-input"
            className="mb-1.5 block text-sm font-semibold text-slate-700"
          >
            Raw Authentication Headers (Optional)
          </label>
          <textarea
            id="headers-input"
            rows={3}
            value={headers}
            onChange={(e) => setHeaders(e.target.value)}
            placeholder="Authentication-Results: spf=fail dkim=fail dmarc=fail"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertTriangle size={17} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 size={17} className="animate-spin" />
              Analyzing Email...
            </>
          ) : (
            <>
              <Mail size={17} />
              Analyze Email
            </>
          )}
        </button>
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
              <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <Clock3 size={13} />
                Analyzed at {new Date(result.analyzedAt).toLocaleString()}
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
              <p className="text-xs text-slate-400">Sender Domain</p>
              <p className="mt-0.5 font-mono font-semibold text-slate-800">
                {result.senderAnalysis.senderDomain || "unknown"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-400">Reply-To Mismatch</p>
              <p
                className={`mt-0.5 font-semibold ${
                  result.senderAnalysis.replyToMismatch
                    ? "text-red-600"
                    : "text-slate-700"
                }`}
              >
                {result.senderAnalysis.replyToMismatch ? "Yes (Mismatch)" : "No"}
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-3">
              <p className="text-xs text-slate-400">Auth Headers (SPF / DKIM / DMARC)</p>
              <p className="mt-0.5 font-mono text-xs font-semibold text-slate-800">
                {result.senderAnalysis.authentication.spf} /{" "}
                {result.senderAnalysis.authentication.dkim} /{" "}
                {result.senderAnalysis.authentication.dmarc}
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

          {result.extractedUrls.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-bold text-slate-800">
                Extracted URLs ({result.extractedUrls.length})
              </h3>
              <div className="space-y-2">
                {result.extractedUrls.map((item) => (
                  <div
                    key={item.url}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                  >
                    <span className="inline-flex items-center gap-1.5 break-all font-mono text-slate-700">
                      <Link2 size={13} className="shrink-0 text-slate-400" />
                      {item.normalizedUrl}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold ${
                        item.classification === "Safe"
                          ? "bg-emerald-50 text-emerald-700"
                          : item.classification === "Suspicious"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {item.classification} ({item.riskScore}/100)
                    </span>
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
