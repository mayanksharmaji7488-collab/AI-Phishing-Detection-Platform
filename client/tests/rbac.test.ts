import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

// Provide minimal browser globals for importing client/src/lib/api.ts in Node.
const store = new Map<string, string>();
(globalThis as unknown as Record<string, unknown>).sessionStorage = {
  getItem: (key: string) => store.get(key) ?? null,
  setItem: (key: string, val: string) => {
    store.set(key, String(val));
  },
  removeItem: (key: string) => {
    store.delete(key);
  },
  clear: () => {
    store.clear();
  },
};

(globalThis as unknown as Record<string, unknown>).window = {
  dispatchEvent: () => true,
  addEventListener: () => {},
  removeEventListener: () => {},
};

import {
  PERMISSIONS,
  hasPermission,
  hasRole,
  getRolePermissions,
} from "../src/lib/rbac.ts";
import {
  clearStoredAuth,
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from "../src/lib/api.ts";

describe("Step 13 Frontend RBAC & Session Utilities", () => {
  beforeEach(() => {
    store.clear();
  });

  it("Admin has all permissions and passes all role checks", () => {
    for (const perm of Object.values(PERMISSIONS)) {
      assert.equal(hasPermission("Admin", perm), true);
    }
    assert.equal(hasRole("Admin", ["Admin"]), true);
    assert.equal(hasRole("Admin", ["Admin", "Analyst"]), true);
    assert.equal(getRolePermissions("Admin").length, 13);
  });

  it("Analyst has collective read/export permissions but no management permissions", () => {
    assert.equal(hasPermission("Analyst", PERMISSIONS.DASHBOARD_READ_GLOBAL), true);
    assert.equal(hasPermission("Analyst", PERMISSIONS.USERS_READ_ALL), true);
    assert.equal(hasPermission("Analyst", PERMISSIONS.DATA_EXPORT_ALL), true);

    assert.equal(hasPermission("Analyst", PERMISSIONS.USERS_MANAGE), false);
    assert.equal(hasPermission("Analyst", PERMISSIONS.SECURITY_MANAGE), false);

    assert.equal(hasRole("Analyst", ["Admin", "Analyst"]), true);
    assert.equal(hasRole("Analyst", ["Admin"]), false);
  });

  it("User has personal-only permissions and is denied privileged roles", () => {
    assert.equal(hasPermission("User", PERMISSIONS.SCAN_CREATE), true);
    assert.equal(hasPermission("User", PERMISSIONS.EMAIL_ANALYZE), true);
    assert.equal(hasPermission("User", PERMISSIONS.SCAN_READ_OWN), true);

    assert.equal(hasPermission("User", PERMISSIONS.SCAN_READ_ALL), false);
    assert.equal(hasPermission("User", PERMISSIONS.USERS_READ_ALL), false);
    assert.equal(hasPermission("User", PERMISSIONS.USERS_MANAGE), false);

    assert.equal(hasRole("User", ["Admin", "Analyst"]), false);
    assert.equal(hasRole(null, ["Admin", "Analyst", "User"]), false);
  });

  it("clearStoredAuth removes token and user from sessionStorage", () => {
    store.set(TOKEN_STORAGE_KEY, "jwt-token-123");
    store.set(USER_STORAGE_KEY, JSON.stringify({ id: "1", role: "User" }));

    clearStoredAuth();

    assert.equal(store.get(TOKEN_STORAGE_KEY), undefined);
    assert.equal(store.get(USER_STORAGE_KEY), undefined);
  });
});
