
import { useEffect, useState, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import api from "../lib/api";

interface ProtectedRouteProps {
  children: ReactNode;
}

type AuthStatus = "checking" | "authenticated" | "unauthenticated" | "error";

export default function ProtectedRoute({
  children,
}: ProtectedRouteProps) {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let isMounted = true;

    async function verifySession() {
      const token = sessionStorage.getItem("sclaria_token");

      if (!token) {
        if (isMounted) setStatus("unauthenticated");
        return;
      }

      setStatus("checking");

      try {
        await api.get("/auth/me");

        if (isMounted) {
          setStatus("authenticated");
        }
      } catch (error: unknown) {
        if (!isMounted) return;

        const statusCode =
          typeof error === "object" &&
          error !== null &&
          "response" in error
            ? (
                error as {
                  response?: { status?: number };
                }
              ).response?.status
            : undefined;

        if (statusCode === 401 || statusCode === 403) {
          sessionStorage.removeItem("sclaria_token");
          sessionStorage.removeItem("sclaria_user");
          setStatus("unauthenticated");
        } else {
          setStatus("error");
        }
      }
    }

    void verifySession();

    return () => {
      isMounted = false;
    };
  }, [retry]);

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
          onClick={() => setRetry((value) => value + 1)}
          className="rounded-lg bg-blue-600 px-5 py-2 font-semibold hover:bg-blue-500"
        >
          Retry
        </button>
      </div>
    );
  }

  return <>{children}</>;
}
