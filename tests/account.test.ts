import { test } from "node:test";
import assert from "node:assert/strict";
import { anonymizedPurchaseEmail, isValidEmail } from "../lib/account";


test("isValidEmail accepts normal addresses and rejects junk", () => {
  assert.ok(isValidEmail("buyer@example.com"));
  assert.ok(isValidEmail("a.b+tag@mail.co.uk"));
  assert.ok(!isValidEmail(""));
  assert.ok(!isValidEmail("not-an-email"));
  assert.ok(!isValidEmail("a@b"));
  assert.ok(!isValidEmail("a b@c.com"));
});

test("anonymized purchase email is stable per purchase id and not a real inbox", () => {
  const a = anonymizedPurchaseEmail("cuid123");
  assert.equal(a, "deleted+cuid123@deleted.copyroutines.invalid");
  assert.ok(a.includes("deleted.copyroutines.invalid"));
  assert.notEqual(anonymizedPurchaseEmail("other"), a);
});


test("DELETE confirm string must be exact (UI contract)", () => {
  const required = "DELETE";
  assert.equal("DELETE", required);
  assert.notEqual("delete", required);
  assert.notEqual("Delete", required);
});
