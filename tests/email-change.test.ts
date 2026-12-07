import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { emailChangePlan } from "../lib/account";
import { emailChangeNotice } from "../lib/mail";

test("email change uses the same public result whether or not the address is registered", () => {
  const open = emailChangePlan(false);
  const taken = emailChangePlan(true);
  assert.equal(open.publicOk, "email_sent");
  assert.equal(taken.publicOk, "email_sent");
  assert.equal(open.issueToken, true);
  assert.equal(taken.issueToken, false);
  assert.equal(open.notifyCurrent, true);
  assert.equal(taken.notifyCurrent, true);
  const route = fs.readFileSync("app/api/account/email/request/route.ts", "utf8");
  assert.equal(route.includes("err=taken"), false);
  assert.match(route, /sendEmailChangeRequested/);
});

test("the notice to the current address does not say the new address is registered", () => {
  const notice = emailChangeNotice("other@example.com");
  assert.match(notice.subject, /email change requested/i);
  assert.match(notice.text, /other@example.com/);
  assert.match(notice.text, /change was not started/);
  assert.doesNotMatch(notice.text, /already|registered|taken|in use/i);
});
