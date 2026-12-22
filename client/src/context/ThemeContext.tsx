
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  ACCENT_STORAGE_KEY,
  getStoredAccentPreference,
  getStoredThemePreference,
  resolveThemePreference,
  THEME_STORAGE_KEY,
  type AccentPreference,
  type ResolvedTheme,
  type ThemePreference,
} from "../lib/themePreferences";

export {
  type AccentPreference,
  type ResolvedTheme,
  type ThemePreference,
} from "../lib/themePreferences";

interface ThemeContextValue {
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  accent: AccentPreference;
  setTheme: (next: ThemePreference) => void;
  setAccent: (next: AccentPreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemePreference>(() =>
    getStoredThemePreference()
  );
  const [accent, setAccentState] = useState<AccentPreference>(() =>
    getStoredAccentPreference()
  );

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      return window.matchMedia("(prefers-color-scheme: dark)").matches;
    }
    return false;
  });

  const resolvedTheme = resolveThemePreference(theme, systemPrefersDark);

  useEffect(() => {
    document.documentElement.classList.toggle(
      "dark",
      resolvedTheme === "dark"
    );
  }, [resolvedTheme]);

  useEffect(() => {
    document.documentElement.dataset.accent = accent;
  }, [accent]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;

    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const listener = (e: MediaQueryListEvent) => {
      setSystemPrefersDark(e.matches);
    };

    media.addEventListener("change", listener);

    return () => media.removeEventListener("change", listener);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);

    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const setAccent = useCallback((next: AccentPreference) => {
    setAccentState(next);

    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, next);
    } catch {
      // Ignore storage access errors
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{ theme, resolvedTheme, accent, setTheme, setAccent }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);

  if (!ctx) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }

  return ctx;
}
