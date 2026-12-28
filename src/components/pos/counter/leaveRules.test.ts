// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { exitHref, shouldGuardClick, billLossDetail, CLEAR_TITLE, LEAVE_TITLE, LEAVE_DETAIL, PENDING_DETAIL } from "./leaveRules";

const plain = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

test("a plain left click with lines on the bill is guarded", () => {
  assert.equal(shouldGuardClick(true, plain), true);
});

test("an empty bill never asks", () => {
  assert.equal(shouldGuardClick(false, plain), false);
});

test("a click that opens a new tab or window is left alone (the bill stays open)", () => {
  assert.equal(shouldGuardClick(true, { ...plain, metaKey: true }), false);
  assert.equal(shouldGuardClick(true, { ...plain, ctrlKey: true }), false);
  assert.equal(shouldGuardClick(true, { ...plain, shiftKey: true }), false);
  assert.equal(shouldGuardClick(true, { ...plain, altKey: true }), false);
  assert.equal(shouldGuardClick(true, { ...plain, button: 1 }), false);
});

test("Exit to admin goes to the dashboard for a Super Admin", () => {
  assert.equal(exitHref(true, new Set()), "/");
});

test("Exit to admin goes to the dashboard with analytics.view", () => {
  assert.equal(exitHref(false, new Set(["pos.view", "analytics.view"])), "/");
});

test("Exit to admin goes to the profile without analytics.view (the PermissionGuard rule)", () => {
  assert.equal(exitHref(false, new Set(["pos.view", "pos.create"])), "/profile");
});

test("the leave question keeps the plan's words (title, then detail)", () => {
  assert.equal(`${LEAVE_TITLE} ${LEAVE_DETAIL}`, "Leave this bill? Its lines will be lost.");
});

test("Clear bill and F2 ask with the plan's words and the same detail", () => {
  assert.equal(`${CLEAR_TITLE} ${LEAVE_DETAIL}`, "Clear this bill? Its lines will be lost.");
});

test("an unanswered sale warns that it may already be saved", () => {
  assert.equal(billLossDetail(false), LEAVE_DETAIL);
  assert.equal(billLossDetail(true), PENDING_DETAIL);
  assert.match(PENDING_DETAIL, /may already be saved/);
});
