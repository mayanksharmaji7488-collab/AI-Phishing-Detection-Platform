import { describe, it, beforeEach } from "node:test";
import assert from "node:assert/strict";

const store = new Map<string, string>();
const dispatchedEvents: string[] = [];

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

(globalThis as unknown as Record<string, unknown>).CustomEvent = class {
  type: string;
  constructor(type: string) {
    this.type = type;
  }
};

(globalThis as unknown as Record<string, unknown>).window = {
  dispatchEvent: (evt: { type: string }) => {
    dispatchedEvents.push(evt.type);
    return true;
  },
  addEventListener: () => {},
  removeEventListener: () => {},
};

import api, {
  TOKEN_STORAGE_KEY,
  UNAUTHORIZED_EVENT,
  USER_STORAGE_KEY,
} from "../src/lib/api.ts";

describe("Step 15 Frontend Session & 401 Interceptor QA", () => {
  beforeEach(() => {
    store.clear();
    dispatchedEvents.length = 0;
  });

  it("clears stored auth and emits unauthorized event on 401 from protected endpoints", async () => {
    store.set(TOKEN_STORAGE_KEY, "expired-jwt");
    store.set(USER_STORAGE_KEY, JSON.stringify({ id: "1", role: "User" }));

    const handlers = (
      api.interceptors.response as unknown as {
        handlers: Array<{ rejected?: (err: unknown) => Promise<never> }>;
      }
    ).handlers;
    const rejected = handlers[0]?.rejected;
    assert.ok(rejected);

    await assert.rejects(() =>
      rejected({
        response: { status: 401 },
        config: { url: "/auth/me" },
      })
    );

    assert.equal(store.get(TOKEN_STORAGE_KEY), undefined);
    assert.equal(store.get(USER_STORAGE_KEY), undefined);
    assert.deepEqual(dispatchedEvents, [UNAUTHORIZED_EVENT]);
  });

  it("does not clear session or emit unauthorized event on /auth/login 401", async () => {
    store.set(TOKEN_STORAGE_KEY, "existing-token");

    const handlers = (
      api.interceptors.response as unknown as {
        handlers: Array<{ rejected?: (err: unknown) => Promise<never> }>;
      }
    ).handlers;
    const rejected = handlers[0]?.rejected;
    assert.ok(rejected);

    await assert.rejects(() =>
      rejected({
        response: { status: 401 },
        config: { url: "/auth/login" },
      })
    );

    assert.equal(store.get(TOKEN_STORAGE_KEY), "existing-token");
    assert.deepEqual(dispatchedEvents, []);
  });
});
