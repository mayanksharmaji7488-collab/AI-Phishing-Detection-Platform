import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  validateUrlInput,
  validateEmailInput,
} from "../src/lib/scannerValidation.ts";
import { PERMISSIONS, hasPermission } from "../src/lib/rbac.ts";

describe("Step 14 Frontend Scanner Validation & RBAC", () => {
  it("validates URL scanner inputs and rejects unsafe or malformed URLs", () => {
    assert.ok(validateUrlInput("") !== null);
    assert.ok(validateUrlInput("not-a-url") !== null);
    assert.ok(validateUrlInput("javascript:alert(1)") !== null);
    assert.ok(
      validateUrlInput(`https://example.com/${"x".repeat(2050)}`) !== null
    );
    assert.equal(validateUrlInput("https://example.com/login"), null);
    assert.equal(validateUrlInput("http://example.com"), null);
  });

  it("validates Email analyzer inputs and enforces size limits", () => {
    assert.ok(
      validateEmailInput({
        sender: "invalid-sender",
        subject: "Subject",
        body: "Body",
      }) !== null
    );
    assert.ok(
      validateEmailInput({
        sender: "user@example.com",
        subject: "",
        body: "Body",
      }) !== null
    );
    assert.ok(
      validateEmailInput({
        sender: "user@example.com",
        subject: "Subject",
        body: "",
      }) !== null
    );
    assert.ok(
      validateEmailInput({
        sender: "user@example.com",
        subject: "Subject",
        body: "a".repeat(50001),
      }) !== null
    );
    assert.equal(
      validateEmailInput({
        sender: "user@example.com",
        subject: "Monthly update",
        body: "Hello team",
      }),
      null
    );
  });

  it("grants scanning permissions to all three roles while restricting collective access", () => {
    for (const role of ["Admin", "Analyst", "User"] as const) {
      assert.equal(hasPermission(role, PERMISSIONS.SCAN_CREATE), true);
      assert.equal(hasPermission(role, PERMISSIONS.EMAIL_ANALYZE), true);
      assert.equal(hasPermission(role, PERMISSIONS.SCAN_READ_OWN), true);
    }

    assert.equal(hasPermission("User", PERMISSIONS.SCAN_READ_ALL), false);
    assert.equal(hasPermission("User", PERMISSIONS.DATA_EXPORT_ALL), false);
    assert.equal(hasPermission("Analyst", PERMISSIONS.SCAN_READ_ALL), true);
    assert.equal(hasPermission("Analyst", PERMISSIONS.DATA_EXPORT_ALL), true);
  });
});
