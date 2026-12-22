export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type AccentPreference = "zinc" | "rose" | "blue" | "green" | "orange";

export const THEME_STORAGE_KEY = "sclaria_theme";
export const ACCENT_STORAGE_KEY = "sclaria_accent";

export function isAccentPreference(value: string | null): value is AccentPreference {
  return value === "zinc" || value === "rose" || value === "blue" || value === "green" || value === "orange";
}

export function getStoredThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(THEME_STORAGE_KEY);
    if (value === "light" || value === "dark" || value === "system") return value;
  } catch {
    // Storage can be unavailable in privacy-restricted browser contexts.
  }
  return "system";
}

export function getStoredAccentPreference(): AccentPreference {
  try {
    const value = localStorage.getItem(ACCENT_STORAGE_KEY);
    if (isAccentPreference(value)) return value;
  } catch {
    // Storage can be unavailable in privacy-restricted browser contexts.
  }
  return "blue";
}

export function resolveThemePreference(
  preference: ThemePreference,
  prefersDark: boolean
): ResolvedTheme {
  if (preference === "dark") return "dark";
  if (preference === "light") return "light";
  return prefersDark ? "dark" : "light";
}
