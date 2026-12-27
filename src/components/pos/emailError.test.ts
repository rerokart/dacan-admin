// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { EMAIL_SERVER_DOWN, emailErrorText } from "./emailError";

test("emailErrorText: a 502 from the server says email isn't working, not the address (ISSUE-04)", () => {
  assert.equal(emailErrorText({ status: 502, message: "Couldn't send the email. Check the address and try again." }), EMAIL_SERVER_DOWN);
  assert.equal(emailErrorText({ status: 500, message: "Something went wrong" }), EMAIL_SERVER_DOWN);
});

test("emailErrorText: a 4xx keeps the server's message", () => {
  assert.equal(emailErrorText({ status: 400, message: "Enter a valid email address" }), "Enter a valid email address");
  assert.equal(emailErrorText({ status: 429, message: "Too many emails" }), "Too many emails");
});

test("emailErrorText: no message falls back to the address hint", () => {
  assert.equal(emailErrorText({ status: 400 }), "Couldn't send the email. Check the address and try again.");
  assert.equal(emailErrorText(null), "Couldn't send the email. Check the address and try again.");
});
