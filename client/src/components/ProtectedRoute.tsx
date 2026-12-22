import type { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import type { Permission } from "../lib/rbac";
import type { UserRole } from "../types";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: readonly UserRole[];
  requiredPermission?: Permission;
}

export default function ProtectedRoute({
  children,
  allowedRoles,
  requiredPermission,
}: ProtectedRouteProps) {
  const { status, refreshSession, hasRole, can } = useAuth();

  if (status === "checking") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-slate-700 border-t-blue-500" />
          <p className="mt-4 text-sm text-slate-300">
            Verifying your session...
          </p>
        </div>
      </div>
    );
  }

  if (status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-slate-950 text-white">
        <p>Unable to verify your session. Please check your connection.</p>
        <button
          onClick={() => void refreshSession()}
          className="rounded-lg bg-blue-600 px-5 py-2 font-semibold hover:bg-blue-500"
        >
          Retry
        </button>
      </div>
    );
  }

  const roleAuthorized = !allowedRoles || hasRole(allowedRoles);
  const permissionAuthorized = !requiredPermission || can(requiredPermission);

  if (!roleAuthorized || !permissionAuthorized) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-2xl font-bold text-slate-900">
          403 – Access Denied
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          You do not have permission to view this page with your current role.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
