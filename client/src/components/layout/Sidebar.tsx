
import {
  LayoutDashboard,
  ScanSearch,
  Mail,
  History,
  FileBarChart,
  Shield,
  Settings,
  LogOut,
  ChevronLeft,
} from "lucide-react";
import { NavLink } from "react-router-dom";

const navigation = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Dashboard", path: "/", icon: LayoutDashboard },
    ],
  },
  {
    title: "THREAT DETECTION",
    items: [
      { label: "URL Scanner", path: "/scanner/url", icon: ScanSearch },
      { label: "Email Analyzer", path: "/scanner/email", icon: Mail },
    ],
  },
  {
    title: "MANAGEMENT",
    items: [
      { label: "Scan History", path: "/history", icon: History },
      { label: "Reports", path: "/reports", icon: FileBarChart },
      { label: "Administration", path: "/admin", icon: Settings },
    ],
  },
];

export default function Sidebar() {
  return (
    <aside className="flex h-screen w-64 shrink-0 flex-col bg-[#101828] text-white">
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600">
          <Shield size={23} />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-wide">SCLARIA</h1>
          <p className="text-[10px] tracking-[2px] text-slate-400">
            AI THREAT INTELLIGENCE
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-7">
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.5px] text-slate-500">
              {group.title}
            </p>

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                        isActive
                          ? "bg-blue-600 font-semibold text-white shadow-lg shadow-blue-900/30"
                          : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`
                    }
                  >
                    <Icon size={18} />
                    {item.label}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-4 flex items-center gap-3 rounded-lg bg-white/5 p-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-500 font-bold">
            U
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">Platform User</p>
            <p className="text-xs text-slate-400">User Account</p>
          </div>
          <ChevronLeft size={16} className="text-slate-500" />
        </div>

        <button
          type="button"
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-400 hover:bg-white/5 hover:text-white"
        >
          <LogOut size={17} />
          Sign out
        </button>
      </div>
    </aside>
  );
}
