import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import api, {
  clearStoredAuth,
  TOKEN_STORAGE_KEY,
  UNAUTHORIZED_EVENT,
  USER_STORAGE_KEY,
} from "../lib/api";
import {
  getRolePermissions,
  hasPermission,
  hasRole,
  type Permission,
} from "../lib/rbac";
import type { AuthUser, UserRole } from "../types";

export type AuthStatus =
  | "checking"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthMeResponse {
  success: boolean;
  user: AuthUser;
  permissions?: Permission[];
}

interface AuthContextValue {
  user: AuthUser | null;
  permissions: readonly string[];
  status: AuthStatus;
  refreshSession: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
  hasRole: (allowedRoles: readonly UserRole[]) => boolean;
  can: (permission: Permission) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [permissions, setPermissions] = useState<readonly string[]>([]);
  const [status, setStatus] = useState<AuthStatus>(() =>
    sessionStorage.getItem(TOKEN_STORAGE_KEY)
      ? "checking"
      : "unauthenticated"
  );

  const clearSessionState = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    setPermissions([]);
    setStatus("unauthenticated");
  }, []);

  const refreshSession = useCallback(async () => {
    const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);

    if (!token) {
      clearSessionState();
      return;
    }

    setStatus("checking");

    try {
      const response = await api.get<AuthMeResponse>("/auth/me");
      const freshUser = response.data.user;
      const freshPermissions =
        response.data.permissions ?? getRolePermissions(freshUser.role);

      sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser));
      setUser(freshUser);
      setPermissions(freshPermissions);
      setStatus("authenticated");
    } catch (error: unknown) {
      const statusCode =
        typeof error === "object" &&
        error !== null &&
        "response" in error
          ? (error as { response?: { status?: number } }).response?.status
          : undefined;

      if (statusCode === 401 || statusCode === 403) {
        clearSessionState();
      } else {
        setStatus("error");
      }
    }
  }, [clearSessionState]);

  const setSession = useCallback((token: string, nextUser: AuthUser) => {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
    setPermissions(getRolePermissions(nextUser.role));
    setStatus("authenticated");
  }, []);

  const logout = useCallback(() => {
    clearSessionState();
  }, [clearSessionState]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refreshSession();
  }, [refreshSession]);

  useEffect(() => {
    const handleUnauthorized = () => {
      clearSessionState();
    };

    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [clearSessionState]);

  const checkRole = useCallback(
    (allowedRoles: readonly UserRole[]) => hasRole(user?.role, allowedRoles),
    [user?.role]
  );

  const can = useCallback(
    (permission: Permission) =>
      hasPermission(user?.role, permission, permissions),
    [user?.role, permissions]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        permissions,
        status,
        refreshSession,
        setSession,
        logout,
        hasRole: checkRole,
        can,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
