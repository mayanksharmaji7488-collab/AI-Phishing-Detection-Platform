
import {
  ShieldCheck,
  ShieldAlert,
  ScanSearch,
  ArrowUpRight,
  ArrowDownRight,
  Globe,
  Mail,
  Activity,
  Clock3,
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

const weeklyData = [
  { day: "Mon", scans: 42 },
  { day: "Tue", scans: 58 },
  { day: "Wed", scans: 47 },
  { day: "Thu", scans: 76 },
  { day: "Fri", scans: 64 },
  { day: "Sat", scans: 89 },
  { day: "Sun", scans: 72 },
];

const threatData = [
  { name: "Safe", value: 65 },
  { name: "Suspicious", value: 23 },
  { name: "High Risk", value: 12 },
];

const threatColors = ["#2563eb", "#f59e0b", "#ef4444"];

const recentScans = [
  {
    target: "example-secure.com",
    type: "URL Scan",
    date: "Today, 10:42 AM",
    risk: "Low",
    score: 12,
  },
  {
    target: "verify-account-login.net",
    type: "URL Scan",
    date: "Today, 09:18 AM",
    risk: "High",
    score: 91,
  },
  {
    target: "Payment verification message",
    type: "Email Scan",
    date: "Yesterday, 04:35 PM",
    risk: "Medium",
    score: 48,
  },
  {
    target: "company-support.org",
    type: "URL Scan",
    date: "Yesterday, 02:10 PM",
    risk: "Low",
    score: 18,
  },
];

const stats = [
  {
    title: "Total Scans",
    value: "1,284",
    change: "+12.8%",
    icon: ScanSearch,
    color: "bg-blue-50 text-blue-600",
    positive: true,
  },
  {
    title: "Safe Scans",
    value: "834",
    change: "+8.2%",
    icon: ShieldCheck,
    color: "bg-emerald-50 text-emerald-600",
    positive: true,
  },
  {
    title: "Threats Detected",
    value: "450",
    change: "+18.4%",
    icon: ShieldAlert,
    color: "bg-red-50 text-red-600",
    positive: false,
  },
  {
    title: "Detection Rate",
    value: "35.0%",
    change: "+4.6%",
    icon: Activity,
    color: "bg-violet-50 text-violet-600",
    positive: true,
  },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-7">
      {/* Page heading */}
      <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-sm text-slate-500">
            Welcome to Sclaria
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Security Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor suspicious activity and protect against phishing threats.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Monitoring Active
        </div>
      </section>

      {/* Statistics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  {stat.title}
                </p>
                <div className={`rounded-lg p-2.5 ${stat.color}`}>
                  <Icon size={21} />
                </div>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <h2 className="text-3xl font-bold text-slate-900">
                  {stat.value}
                </h2>
                <span
                  className={`flex items-center gap-1 text-xs font-semibold ${
                    stat.positive ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  {stat.positive ? (
                    <ArrowUpRight size={15} />
                  ) : (
                    <ArrowDownRight size={15} />
                  )}
                  {stat.change}
                </span>
              </div>

              <p className="mt-2 text-xs text-slate-400">
                Illustrative dashboard data
              </p>
            </div>
          );
        })}
      </section>

      {/* Quick scan actions */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <a
          href="/scanner/url"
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
        </a>

        <a
          href="/scanner/email"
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
        </a>
      </section>

      {/* Charts */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800">Scan Activity</h3>
              <p className="mt-1 text-xs text-slate-400">
                Weekly scan overview
              </p>
            </div>
            <span className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Last 7 days
            </span>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={weeklyData}>
                <defs>
                  <linearGradient id="scanGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#94a3b8", fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="scans"
                  stroke="#2563eb"
                  strokeWidth={3}
                  fill="url(#scanGradient)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-800">Threat Distribution</h3>
          <p className="mt-1 text-xs text-slate-400">
            Illustrative scan classification
          </p>

          <div className="relative mt-3 h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={threatData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={57}
                  outerRadius={83}
                  paddingAngle={4}
                >
                  {threatData.map((entry, index) => (
                    <Cell key={entry.name} fill={threatColors[index]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value) => `${value}%`} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3">
            {threatData.map((item, index) => (
              <div key={item.name} className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: threatColors[index] }}
                  />
                  {item.name}
                </div>
                <span className="text-sm font-bold text-slate-800">
                  {item.value}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Recent scans */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <div>
            <h3 className="font-bold text-slate-800">Recent Scans</h3>
            <p className="mt-1 text-xs text-slate-400">
              Sample scan records for interface preview
            </p>
          </div>
          <a href="/history" className="text-sm font-semibold text-blue-600 hover:text-blue-800">
            View all
          </a>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[650px] text-left">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-5 py-4 font-semibold">Target</th>
                <th className="px-5 py-4 font-semibold">Type</th>
                <th className="px-5 py-4 font-semibold">Date</th>
                <th className="px-5 py-4 font-semibold">Risk Score</th>
                <th className="px-5 py-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentScans.map((scan) => (
                <tr key={scan.target} className="hover:bg-slate-50">
                  <td className="px-5 py-4 text-sm font-medium text-slate-800">
                    {scan.target}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-500">
                    {scan.type}
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <Clock3 size={14} />
                      {scan.date}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm font-semibold text-slate-700">
                    {scan.score}%
                  </td>
                  <td className="px-5 py-4">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${
                        scan.risk === "Low"
                          ? "bg-emerald-50 text-emerald-700"
                          : scan.risk === "Medium"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-red-50 text-red-700"
                      }`}
                    >
                      {scan.risk} Risk
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <footer className="pb-2 text-center text-xs text-slate-400">
        Sclaria AI Threat Intelligence Platform · Development Preview
      </footer>
    </div>
  );
}
