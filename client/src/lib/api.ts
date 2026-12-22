import axios from "axios";

export const TOKEN_STORAGE_KEY = "sclaria_token";
export const USER_STORAGE_KEY = "sclaria_user";
export const UNAUTHORIZED_EVENT = "sclaria:unauthorized";

export function clearStoredAuth(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
}

const api = axios.create({
  baseURL:
    import.meta.env?.VITE_API_URL || "http://localhost:5000/api",
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (
      typeof error === "object" &&
      error !== null &&
      "response" in error
    ) {
      const resp = error as {
        response?: { status?: number };
        config?: { url?: string };
      };
      const status = resp.response?.status;
      const url = resp.config?.url || "";

      if (
        status === 401 &&
        !url.includes("/auth/login") &&
        !url.includes("/auth/register")
      ) {
        clearStoredAuth();
        window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

export default api;
