import { useEffect, useRef, useState } from "react";
import {
  Bell,
  Search,
  LogOut,
  User as UserIcon,
  Settings,
  KeyRound,
  Sun,
  Moon,
  Monitor,
  CheckCheck,
  Loader2,
  ChevronDown,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme, type ThemePreference } from "../../context/ThemeContext";
import type { GlobalSearchResponse, NotificationItem } from "../../types";

export default function Navbar() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  // Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchResults, setSearchResults] = useState<
    GlobalSearchResponse["results"] | null
  >(null);

  // Notification state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState("");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Profile dropdown state
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement | null>(null);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) {
        setSearchOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Native buttons provide normal keyboard activation. Escape adds the
  // expected keyboard dismissal behavior for each of the popup menus.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setSearchOpen(false);
      setNotifOpen(false);
      setProfileOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Load initial unread notification count
  useEffect(() => {
    let mounted = true;
    api
      .get<{
        success: boolean;
        notifications: NotificationItem[];
        unreadCount: number;
      }>("/notifications")
      .then((res) => {
        if (!mounted) return;
        setNotifications(res.data.notifications);
        setUnreadCount(res.data.unreadCount);
      })
      .catch(() => {
        // Silent background fetch
      });
    return () => {
      mounted = false;
    };
  }, []);

  // Debounced search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get<GlobalSearchResponse>("/search", { params: { q: trimmed } })
        .then((res) => {
          if (cancelled) return;
          setSearchResults(res.data.results);
          setSearchOpen(true);
        })
        .catch(() => {
          if (cancelled) return;
          setSearchError("Search request failed.");
          setSearchOpen(true);
        })
        .finally(() => {
          if (!cancelled) setSearchLoading(false);
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery]);

  function handleSearchChange(value: string) {
    // Spaces alone don't change the query, so keep the current results
    if (value.trim() === searchQuery.trim()) {
      setSearchQuery(value);
      return;
    }
    const ready = value.trim().length >= 2;
    setSearchQuery(value);
    setSearchResults(null);
    setSearchError("");
    setSearchLoading(ready);
    setSearchOpen(ready);
  }

  async function refreshNotifications() {
    try {
      setNotifLoading(true);
      setNotifError("");
      const res = await api.get<{
        success: boolean;
        notifications: NotificationItem[];
        unreadCount: number;
      }>("/notifications");
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch {
      setNotifError("Unable to load notifications.");
    } finally {
      setNotifLoading(false);
    }
  }

  async function handleMarkOneRead(item: NotificationItem) {
    if (!item.read) {
      try {
        await api.patch(`/notifications/${item._id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Ignore
      }
    }
    if (item.link) {
      setNotifOpen(false);
      navigate(item.link);
    }
  }

  async function handleMarkAllRead() {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnreadCount(0);
    } catch {
      setNotifError("Failed to mark notifications as read.");
    }
  }

  const handleLogout = () => {
    setProfileOpen(false);
    logout();
    navigate("/login", { replace: true });
  };

  const initials = user?.name
    ? user.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .slice(0, 2)
        .toUpperCase()
    : "U";

  return (
    <header className="relative z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white px-5 sm:px-8 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <p className="text-xs text-slate-400">Security workspace</p>
        <h2 className="text-lg font-bold text-slate-800 dark:text-white">
          Threat Intelligence Center
        </h2>
      </div>

      <div className="flex items-center gap-3 sm:gap-4">
        {/* Global Search */}
        <div ref={searchRef} className="relative hidden md:block">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800">
            <Search size={16} className="text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => {
                if (searchQuery.trim().length >= 2) setSearchOpen(true);
              }}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder="Search scans or users..."
              aria-label="Global search"
              className="w-44 bg-transparent text-sm text-slate-800 outline-none dark:text-white"
            />
            {searchLoading && (
              <Loader2 size={14} className="animate-spin text-blue-600" />
            )}
          </div>

          {searchOpen && searchQuery.trim().length >= 2 && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {searchLoading ? (
                <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  Searching...
                </div>
              ) : searchError ? (
                <div className="p-4 text-xs text-red-600 dark:text-red-400">
                  {searchError}
                </div>
              ) : !searchResults ||
                (searchResults.scans.length === 0 &&
                  searchResults.users.length === 0) ? (
                <div className="p-4 text-xs text-slate-500 dark:text-slate-400">
                  No matching records found.
                </div>
              ) : (
                <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
                  {searchResults.scans.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Scans
                      </p>
                      {searchResults.scans.map((scan) => (
                        <button
                          key={scan._id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(
                              `/history?search=${encodeURIComponent(scan.target)}`
                            );
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                            {scan.target}
                          </span>
                          <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {scan.classification}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.users.length > 0 && (
                    <div className="p-2">
                      <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Users
                      </p>
                      {searchResults.users.map((u) => (
                        <button
                          key={u._id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            navigate(
                              `/users?search=${encodeURIComponent(u.email)}`
                            );
                          }}
                          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-200">
                              {u.name}
                            </p>
                            <p className="truncate text-[11px] text-slate-400">
                              {u.email}
                            </p>
                          </div>
                          <span className="ml-2 shrink-0 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                            {u.role}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div ref={notifRef} className="relative">
          <button
            type="button"
            aria-label="Notifications"
            aria-expanded={notifOpen}
            aria-haspopup="dialog"
            onClick={() => {
              const next = !notifOpen;
              setNotifOpen(next);
              setProfileOpen(false);
              if (next) void refreshNotifications();
            }}
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-500 dark:text-blue-400"
                  >
                    <CheckCheck size={14} />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto">
                {notifLoading ? (
                  <div className="flex items-center justify-center p-6 text-xs text-slate-500">
                    <Loader2 size={16} className="mr-2 animate-spin text-blue-600" />
                    Loading notifications...
                  </div>
                ) : notifError ? (
                  <div className="p-4 text-xs text-red-600 dark:text-red-400">
                    {notifError}
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No notifications yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {notifications.map((item) => (
                      <button
                        key={item._id}
                        type="button"
                        onClick={() => void handleMarkOneRead(item)}
                        className={`block w-full px-4 py-3 text-left transition hover:bg-slate-50 dark:hover:bg-slate-800 ${
                          !item.read ? "bg-blue-50/40 dark:bg-blue-950/20" : ""
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                            {item.title}
                          </span>
                          {!item.read && (
                            <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {item.message}
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Dropdown */}
        <div ref={profileRef} className="relative">
          <button
            type="button"
            aria-label="Profile menu"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => {
              setProfileOpen((prev) => !prev);
              setNotifOpen(false);
            }}
            className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white">
              {initials}
            </span>
            <span className="hidden max-w-[110px] truncate font-semibold text-slate-700 sm:block dark:text-slate-200">
              {user?.name ?? "Account"}
            </span>
            <ChevronDown size={15} className="text-slate-400" />
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {user?.email}
                </p>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
                  <UserIcon size={10} />
                  {user?.role}
                </span>
              </div>

              <div className="p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/settings");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Settings size={16} />
                  Account Settings
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen(false);
                    navigate("/settings#change-password");
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <KeyRound size={16} />
                  Change Password
                </button>
              </div>

              <div className="border-t border-slate-100 px-3 py-2.5 dark:border-slate-800">
                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Theme
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      { value: "light", label: "Light", icon: Sun },
                      { value: "dark", label: "Dark", icon: Moon },
                      { value: "system", label: "System", icon: Monitor },
                    ] as Array<{
                      value: ThemePreference;
                      label: string;
                      icon: typeof Sun;
                    }>
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setTheme(opt.value)}
                        className={`flex items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium transition ${
                          active
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                        }`}
                      >
                        <Icon size={12} />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
