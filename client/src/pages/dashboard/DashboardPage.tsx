import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
  ArrowUpRight,
  Globe,
  Mail,
  Activity,
  Clock3,
  Users,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import type { DashboardRange, DashboardSummary } from "../../types";

// The first segment/series is a UI accent. Amber and red remain semantic
// security severity colors and must not change with a user preference.
const threatColors = ["var(--accent)", "#f59e0b", "#ef4444"];

export default function DashboardPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<DashboardRange>("7d");
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    api
      .get<DashboardSummary>("/dashboard/summary", { params: { range } })
      .then((response) => {
        if (mounted) {
          setError("");
          setSummary(response.data);
        }
      })
      .catch(() => {
        if (mounted) {
          setError("Unable to load dashboard analytics.");
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, [range]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="flex items-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin text-blue-600" />
          <span className="text-sm font-medium">Loading security dashboard...</span>
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-red-200 bg-red-50 p-6 text-center text-red-700">
        <p className="font-semibold">{error || "Dashboard data unavailable."}</p>
      </div>
    );
  }

  const isGlobalScope = summary.scope === "global";

  const stats = [
    {
      title: isGlobalScope ? "Collective Scans" : "My Total Scans",
      value: summary.stats.totalScans.toLocaleString(),
      subtitle: isGlobalScope ? "Across all users" : "Personal scan total",
      icon: ScanSearch,
      color: "bg-blue-50 text-blue-600",
    },
    {
      title: "Safe Scans",
      value: summary.stats.safeScans.toLocaleString(),
      subtitle: "Verified benign targets",
      icon: ShieldCheck,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      title: "Threats Detected",
      value: summary.stats.threatsDetected.toLocaleString(),
      subtitle: "Suspicious & high-risk",
      icon: ShieldAlert,
      color: "bg-red-50 text-red-600",
    },
    {
      title: "Detection Rate",
      value: `${summary.stats.detectionRate}%`,
      subtitle: "Flagged scan percentage",
      icon: Activity,
      color: "bg-violet-50 text-violet-600",
    },
  ];

  if (isGlobalScope && typeof summary.stats.totalUsers === "number") {
    stats.push({
      title: "Total Users",
      value: summary.stats.totalUsers.toLocaleString(),
      subtitle: `${summary.stats.activeUsers ?? 0} active accounts`,
      icon: Users,
      color: "bg-amber-50 text-amber-600",
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm text-slate-500">
            Welcome back, {user?.name ?? "User"} ({user?.role})
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isGlobalScope
              ? "Collective Security Dashboard"
              : "Personal Security Dashboard"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isGlobalScope
              ? "Platform-wide phishing analytics and detection activity across all registered users."
              : "Monitor your personal scan activity and phishing detection results."}
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {isGlobalScope ? "Global Analytics Active" : "Personal Scope Active"}
        </div>
      </section>

      {/* Statistics */}
      <section
        className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
          isGlobalScope ? "xl:grid-cols-5" : "xl:grid-cols-4"
        }`}
      >
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500 dark:text-slate-400">
                  {stat.title}
                </p>
                <div className={`rounded-lg p-2.5 ${stat.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <h2 className="text-3xl font-bold text-slate-900 dark:text-white">
                  {stat.value}
                </h2>
              </div>

              <p className="mt-2 text-xs text-slate-400">{stat.subtitle}</p>
            </div>
          );
        })}
      </section>

      {/* Quick scan actions */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Link
          to="/scanner/url"
          className="group flex items-center justify-between rounded-xl bg-gradient-to-r from-blue-700 to-blue-500 p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
        >
          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
              <Globe size={22} />
            </div>
            <h3 className="text-lg font-bold">Scan a URL</h3>
            <p className="mt-1 text-sm text-blue-100">
              Check websites for potential phishing threats.
            </p>
          </div>
          <ArrowUpRight size={25} className="transition group-hover:translate-x-1" />
        </Link>

        <Link
          to="/scanner/email"
          className="group flex items-center justify-between rounded-xl bg-gradient-to-r from-violet-700 to-purple-500 p-6 text-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
        >
          <div>
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-white/15">
              <Mail size={22} />
            </div>
            <h3 className="text-lg font-bold">Analyze an Email</h3>
            <p className="mt-1 text-sm text-purple-100">
              Identify suspicious messages and phishing attempts.
            </p>
          </div>
          <ArrowUpRight size={25} className="transition group-hover:translate-x-1" />
        </Link>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-white">
                {isGlobalScope ? "Collective Scan Activity" : "My Scan Activity"}
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                {range === "7d"
                  ? "Last 7 days overview (UTC)"
                  : range === "30d"
                    ? "Last 30 days overview (UTC)"
                    : "Last 90 days overview (UTC)"}
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              {(["7d", "30d", "90d"] as DashboardRange[]).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setRange(opt)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    range === opt
                      ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                      : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
                  }`}
                >
                  {opt === "7d" ? "7 Days" : opt === "30d" ? "30 Days" : "90 Days"}
                </button>
              ))}
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary.weeklyActivity}>
                <defs>
                  <linearGradient id="scanGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--accent)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--accent)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="scans"
                  stroke="var(--accent)"
                  strokeWidth={3}
                  fill="url(#scanGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-bold text-slate-800 dark:text-white">Threat Distribution</h3>
          <p className="mt-1 text-xs text-slate-400">
            {isGlobalScope ? "Global scan classification" : "Personal scan classification"}
          </p>

          <div className="relative mt-3 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.threatDistribution}
                  dataKey="count"
                  nameKey="name"
                  innerRadius={57}
                  outerRadius={83}
                  paddingAngle={4}
                >
                  {summary.threatDistribution.map((entry, index) => (
                    <Cell key={entry.name} fill={threatColors[index]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3">
            {summary.threatDistribution.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: threatColors[index] }}
                  />
                  {item.name}
                </div>
                <span className="text-sm font-bold text-slate-800">
                  {item.value}% ({item.count})
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent scans */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-slate-800">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-white">
              {isGlobalScope ? "Recent Platform Scans" : "My Recent Scans"}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              {isGlobalScope
                ? "Latest scans across all registered accounts"
                : "Your most recent URL and email scans"}
            </p>
          </div>
          <Link to="/history" className="text-sm font-semibold text-blue-600 hover:text-blue-800">
            View all
          </Link>
        </div>

        <div className="overflow-x-auto">
          {summary.recentScans.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No scan records found yet.
            </div>
          ) : (
            <table className="w-full min-w-[650px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Target</th>
                  <th className="px-5 py-4 font-semibold">Type</th>
                  {isGlobalScope && (
                    <th className="px-5 py-4 font-semibold">Submitted By</th>
                  )}
                  <th className="px-5 py-4 font-semibold">Date</th>
                  <th className="px-5 py-4 font-semibold">Risk Score</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {summary.recentScans.map((scan) => (
                  <tr
                    key={scan._id}
                    className="group transition-colors duration-200 hover:bg-blue-50/70 dark:hover:bg-slate-800/90"
                  >
                    <td className="px-5 py-4 text-sm font-medium text-slate-800 transition-colors duration-200 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white">
                      {scan.target}
                    </td>
                    <td className="px-5 py-4 text-sm uppercase text-slate-500 transition-colors duration-200 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-100">
                      {scan.type}
                    </td>
                    {isGlobalScope && (
                      <td className="px-5 py-4 text-sm text-slate-500 transition-colors duration-200 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-100">
                        {typeof scan.userId === "object" && scan.userId?.email
                          ? scan.userId.email
                          : "—"}
                      </td>
                    )}
                    <td className="px-5 py-4 text-sm text-slate-500 transition-colors duration-200 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock3 size={14} />
                        {new Date(scan.createdAt).toLocaleString()}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-sm font-semibold text-slate-700 transition-colors duration-200 group-hover:text-slate-950 dark:text-slate-300 dark:group-hover:text-white">
                      {scan.riskScore}%
                    </td>
                    <td className="px-5 py-4 transition-colors duration-200">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          scan.riskLevel === "Low"
                            ? "bg-emerald-50 text-emerald-700"
                            : scan.riskLevel === "Medium"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-red-50 text-red-700"
                        }`}
                      >
                        {scan.riskLevel} Risk
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
