import { useState, type ComponentType } from "react";
import {
  LayoutDashboard,
  ScanSearch,
  Mail,
  History,
  FileBarChart,
  Shield,
  Settings,
  Users,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import type { UserRole } from "../../types";

interface NavItem {
  label: string;
  path: string;
  icon: ComponentType<{ size?: number }>;
  roles: readonly UserRole[];
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

function getNavigationForRole(role: UserRole | undefined): NavGroup[] {
  const isAdmin = role === "Admin";
  const isAnalyst = role === "Analyst";

  const groups: NavGroup[] = [
    {
      title: "OVERVIEW",
      items: [
        {
          label: "Dashboard",
          path: "/",
          icon: LayoutDashboard,
          roles: ["Admin", "Analyst", "User"],
        },
      ],
    },
    {
      title: "THREAT DETECTION",
      items: [
        {
          label: "URL Scanner",
          path: "/scanner/url",
          icon: ScanSearch,
          roles: ["Admin", "Analyst", "User"],
        },
        {
          label: "Email Analyzer",
          path: "/scanner/email",
          icon: Mail,
          roles: ["Admin", "Analyst", "User"],
        },
      ],
    },
    {
      title: "INTELLIGENCE & RECORDS",
      items: [
        {
          label: isAdmin || isAnalyst ? "Scan History" : "My Scan History",
          path: "/history",
          icon: History,
          roles: ["Admin", "Analyst", "User"],
        },
        {
          label: "Threat Reports",
          path: "/reports",
          icon: FileBarChart,
          roles: ["Admin", "Analyst"],
        },
        {
          label: isAdmin ? "User Management" : "User Directory",
          path: "/users",
          icon: Users,
          roles: ["Admin", "Analyst"],
        },
        {
          label: "Security / Administration",
          path: "/admin",
          icon: Settings,
          roles: ["Admin"],
        },
      ],
    },
  ];

  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        role ? item.roles.includes(role) : false
      ),
    }))
    .filter((group) => group.items.length > 0);
}

export default function Sidebar() {
  const { user } = useAuth();
  const [collapsed, setCollapsed] = useState(false);

  const navigation = getNavigationForRole(user?.role);
  const initials = user?.name
    ? user.name
        .split(" ")
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "U";

  return (
    <aside
      className={`flex h-screen shrink-0 flex-col bg-[#101828] text-white transition-all duration-200 ${
        collapsed ? "w-20" : "w-64"
      }`}
    >
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600">
          <Shield size={23} />
        </div>
        {!collapsed && (
          <div>
            <h1 className="text-xl font-bold tracking-wide">SCLARIA</h1>
            <p className="text-[10px] tracking-[2px] text-slate-400">
              AI THREAT INTELLIGENCE
            </p>
          </div>
        )}
      </div>

      <nav className="flex-1 space-y-8 overflow-y-auto px-4 py-7">
        {navigation.map((group) => (
          <div key={group.title}>
            {!collapsed && (
              <p className="mb-3 px-3 text-[10px] font-bold tracking-[1.5px] text-slate-500">
                {group.title}
              </p>
            )}

            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;

                return (
                  <NavLink
                    key={item.path}
                    to={item.path}
                    end={item.path === "/"}
                    title={collapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                        collapsed ? "justify-center" : ""
                      } ${
                        isActive
                          ? "bg-blue-600 font-semibold text-white shadow-lg shadow-blue-900/30"
                          : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`
                    }
                  >
                    <Icon size={18} />
                    {!collapsed && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="flex items-center gap-3 rounded-lg bg-white/5 p-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-500 text-xs font-bold">
            {initials}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {user?.name ?? "Platform User"}
              </p>
              <p className="text-xs text-slate-400">
                {user?.role ? `${user.role} Account` : "User Account"}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="rounded p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
          >
            {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        </div>
      </div>
    </aside>
  );
}
