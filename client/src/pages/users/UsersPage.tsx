import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Search,
  Users,
  Shield,
  UserCheck,
  UserX,
  Loader2,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import api from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { PERMISSIONS } from "../../lib/rbac";
import type {
  DirectoryUser,
  PaginationInfo,
  UserRole,
  UserStatus,
} from "../../types";

interface ListUsersResponse {
  success: boolean;
  users: DirectoryUser[];
  pagination: PaginationInfo;
}

interface PendingAction {
  user: DirectoryUser;
  type: "role" | "status";
  nextRole?: "User" | "Analyst";
  nextStatus?: UserStatus;
}

function extractApiError(err: unknown, fallback: string): string {
  if (typeof err === "object" && err !== null && "response" in err) {
    const resp = (
      err as {
        response?: { status?: number; data?: { message?: string } };
      }
    ).response;
    if (resp?.data?.message) return resp.data.message;
    if (resp?.status === 403) return "You do not have permission to perform this action.";
    if (resp?.status === 404) return "User account not found.";
    if (resp?.status === 401) return "Your session has expired. Please sign in again.";
  }
  return fallback;
}

export default function UsersPage() {
  const [searchParams] = useSearchParams();
  const { user: currentUser, can } = useAuth();
  const canManageUsers = can(PERMISSIONS.USERS_MANAGE);

  const [users, setUsers] = useState<DirectoryUser[]>([]);
  const [pagination, setPagination] = useState<PaginationInfo>({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState(() => searchParams.get("search") || "");
  const [roleFilter, setRoleFilter] = useState<UserRole | "">("");
  const [statusFilter, setStatusFilter] = useState<UserStatus | "">("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setError("");
      const response = await api.get<ListUsersResponse>("/users", {
        params: {
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      });
      setUsers(response.data.users);
      setPagination(response.data.pagination);
    } catch (err) {
      setError(extractApiError(err, "Unable to load user directory."));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    let mounted = true;
    api
      .get<ListUsersResponse>("/users", {
        params: {
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        },
      })
      .then((response) => {
        if (!mounted) return;
        setError("");
        setUsers(response.data.users);
        setPagination(response.data.pagination);
      })
      .catch((err) => {
        if (!mounted) return;
        setError(extractApiError(err, "Unable to load user directory."));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [page, search, roleFilter, statusFilter]);

  async function executePendingAction() {
    if (!pendingAction) return;

    try {
      setSubmitting(true);
      setError("");
      setFeedback("");

      if (pendingAction.type === "role" && pendingAction.nextRole) {
        const res = await api.patch<{ success: boolean; message: string }>(
          `/admin/users/${pendingAction.user._id}/role`,
          { role: pendingAction.nextRole }
        );
        setFeedback(
          res.data.message ||
            `Updated ${pendingAction.user.email} to ${pendingAction.nextRole}.`
        );
      } else if (pendingAction.type === "status" && pendingAction.nextStatus) {
        const res = await api.patch<{ success: boolean; message: string }>(
          `/admin/users/${pendingAction.user._id}/status`,
          { status: pendingAction.nextStatus }
        );
        setFeedback(
          res.data.message ||
            `Updated ${pendingAction.user.email} status to ${pendingAction.nextStatus}.`
        );
      }

      setPendingAction(null);
      await fetchUsers();
    } catch (err) {
      setError(extractApiError(err, "Failed to update user account."));
      setPendingAction(null);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {canManageUsers ? "User Management" : "User Directory"}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {canManageUsers
              ? "Manage Analyst role assignments and account statuses."
              : "Read-only directory of registered platform accounts."}
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600">
          <Users size={15} className="text-blue-600" />
          <span>{pagination.total} Registered Users</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex min-w-[220px] flex-1 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
          <Search size={16} className="text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search by name or email..."
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>

        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value as UserRole | "");
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
        >
          <option value="">All Roles</option>
          <option value="Admin">Admin</option>
          <option value="Analyst">Analyst</option>
          <option value="User">User</option>
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as UserStatus | "");
          }}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </select>
      </div>

      {/* Feedback banners */}
      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-800">
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertTriangle size={18} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Confirmation dialog */}
      {pendingAction && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-sm">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h3 className="text-sm font-bold text-amber-950">
                Confirm Sensitive Operation
              </h3>
              <p className="mt-1 text-sm text-amber-900">
                {pendingAction.type === "role"
                  ? `Change role for ${pendingAction.user.email} from ${pendingAction.user.role} to ${pendingAction.nextRole}?`
                  : `${pendingAction.nextStatus === "disabled" ? "Disable" : "Enable"} account ${pendingAction.user.email}?`}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setPendingAction(null)}
                className="rounded-lg border border-amber-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void executePendingAction()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? "Updating..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center p-10 text-slate-500">
            <Loader2 size={20} className="mr-2 animate-spin text-blue-600" />
            Loading users...
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            No users found matching your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-5 py-4 font-semibold">Name</th>
                  <th className="px-5 py-4 font-semibold">Email</th>
                  <th className="px-5 py-4 font-semibold">Role</th>
                  <th className="px-5 py-4 font-semibold">Status</th>
                  <th className="px-5 py-4 font-semibold">Joined</th>
                  {canManageUsers && (
                    <th className="px-5 py-4 text-right font-semibold">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((item) => {
                  const isSelf = currentUser?.id === item._id;
                  const isAdminTarget = item.role === "Admin";

                  return (
                    <tr key={item._id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 text-sm font-semibold text-slate-800">
                        {item.name}
                        {isSelf && (
                          <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                            You
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-600">
                        {item.email}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.role === "Admin"
                              ? "bg-purple-50 text-purple-700"
                              : item.role === "Analyst"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          <Shield size={12} />
                          {item.role}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            item.status === "active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {item.status === "active" ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-sm text-slate-500">
                        {new Date(item.createdAt).toLocaleDateString()}
                      </td>
                      {canManageUsers && (
                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            {!isAdminTarget && !isSelf && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    user: item,
                                    type: "role",
                                    nextRole:
                                      item.role === "User" ? "Analyst" : "User",
                                  })
                                }
                                className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                              >
                                {item.role === "User"
                                  ? "Promote to Analyst"
                                  : "Demote to User"}
                              </button>
                            )}

                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() =>
                                  setPendingAction({
                                    user: item,
                                    type: "status",
                                    nextStatus:
                                      item.status === "active"
                                        ? "disabled"
                                        : "active",
                                  })
                                }
                                className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                  item.status === "active"
                                    ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                                    : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                                }`}
                              >
                                {item.status === "active" ? (
                                  <>
                                    <UserX size={13} />
                                    Disable
                                  </>
                                ) : (
                                  <>
                                    <UserCheck size={13} />
                                    Enable
                                  </>
                                )}
                              </button>
                            )}

                            {isSelf && (
                              <span className="text-xs text-slate-400">
                                Protected self-account
                              </span>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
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
