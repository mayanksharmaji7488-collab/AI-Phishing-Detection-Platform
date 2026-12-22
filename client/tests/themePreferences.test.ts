import test from "node:test";
import assert from "node:assert/strict";
import {
  isAccentPreference,
  resolveThemePreference,
} from "../src/lib/themePreferences.ts";

test("theme mode resolution supports Light, Dark, and System preferences", () => {
  assert.equal(resolveThemePreference("light", true), "light");
  assert.equal(resolveThemePreference("dark", false), "dark");
  assert.equal(resolveThemePreference("system", false), "light");
  assert.equal(resolveThemePreference("system", true), "dark");
});

test("accepts every supported accent and rejects unknown values", () => {
  for (const accent of ["zinc", "rose", "blue", "green", "orange"]) {
    assert.equal(isAccentPreference(accent), true);
  }
  assert.equal(isAccentPreference("purple"), false);
  assert.equal(isAccentPreference(null), false);
});
