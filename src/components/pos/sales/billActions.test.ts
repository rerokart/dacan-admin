// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  billActions,
  cancelReasonProblem,
  PAYMENT_FILTERS,
  paymentMethodsText,
  searchFilters,
  type BillActionInput,
} from "./billActions";

const ALL = ["pos.view", "pos.create", "pos.cancel", "pos.return"];
const canOf = (keys: string[]) => (key: string | string[]) =>
  Array.isArray(key) ? key.some((k) => keys.includes(k)) : keys.includes(key);

const bill = (over: Partial<BillActionInput> = {}): BillActionInput => ({
  status: "completed",
  can_cancel: true,
  cancel_block_reason: null,
  return_window: { open: true, last_day: "2026-12-30" },
  has_returnable_lines: true,
  ...over,
});

const BLOCK = "Bills can only be cancelled on the day they were made. Use a return instead.";

test("cancel needs pos.cancel and can_cancel", () => {
  const allowed = billActions(bill(), canOf(ALL), true);
  assert.equal(allowed.cancel, true);
  assert.equal(allowed.cancelNote, null);

  const noPermission = billActions(bill({ can_cancel: false, cancel_block_reason: BLOCK }), canOf(["pos.view", "pos.create", "pos.return"]), true);
  assert.equal(noPermission.cancel, false);
  assert.equal(noPermission.cancelNote, null);

  const blocked = billActions(bill({ can_cancel: false, cancel_block_reason: BLOCK }), canOf(ALL), true);
  assert.equal(blocked.cancel, false);
  assert.equal(blocked.cancelNote, BLOCK);
});

test("make return needs pos.return, an open window and a returnable line", () => {
  assert.equal(billActions(bill(), canOf(ALL), true).makeReturn, true);
  assert.equal(billActions(bill(), canOf(["pos.view", "pos.create", "pos.cancel"]), true).makeReturn, false);
  assert.equal(
    billActions(bill({ return_window: { open: false, last_day: "2026-12-01" } }), canOf(ALL), true).makeReturn,
    false
  );
  assert.equal(
    billActions(bill({ return_window: { open: false, last_day: null } }), canOf(ALL), true).makeReturn,
    false
  );
  assert.equal(billActions(bill({ has_returnable_lines: false }), canOf(ALL), true).makeReturn, false);
});

test("email needs pos.create", () => {
  assert.equal(billActions(bill(), canOf(ALL), true).email, true);
  assert.equal(billActions(bill(), canOf(["pos.view", "pos.cancel", "pos.return"]), true).email, false);
});

test("offline turns all three off", () => {
  const offline = billActions(bill(), canOf(ALL), false);
  assert.equal(offline.cancel, false);
  assert.equal(offline.makeReturn, false);
  assert.equal(offline.email, false);
});

test("a cancelled bill offers none of them", () => {
  const cancelled = billActions(
    bill({ status: "cancelled", can_cancel: false, cancel_block_reason: "This bill was already cancelled" }),
    canOf(ALL),
    true
  );
  assert.equal(cancelled.cancel, false);
  assert.equal(cancelled.makeReturn, false);
  assert.equal(cancelled.email, false);
  assert.equal(cancelled.cancelNote, null);
});

test("payment methods read as words", () => {
  assert.equal(paymentMethodsText(["cash", "upi"]), "Cash, UPI");
  assert.equal(paymentMethodsText(["credit_note", "card"]), "Exchange credit, Card");
  assert.equal(paymentMethodsText([]), "-");
  assert.equal(paymentMethodsText(["cheque"]), "cheque");
  assert.deepEqual(
    PAYMENT_FILTERS.map((f) => f.value),
    ["", "cash", "upi", "card", "split", "credit_note"]
  );
});

test("cancel reason is 5 to 200 characters after trimming", () => {
  const message = "Give a reason of 5 to 200 characters";
  assert.equal(cancelReasonProblem(""), message);
  assert.equal(cancelReasonProblem("   abcd  "), message);
  assert.equal(cancelReasonProblem(" Wrong item billed "), null);
  assert.equal(cancelReasonProblem("x".repeat(200)), null);
  assert.equal(cancelReasonProblem("x".repeat(201)), message);
});

test("a search looks on every day; clearing it goes back to today", () => {
  assert.deepEqual(searchFilters("  RK/26-27/00001 ", "2026-12-24"), { q: "RK/26-27/00001", date_from: "", date_to: "" });
  assert.deepEqual(searchFilters("   ", "2026-12-24"), { q: "", date_from: "2026-12-24", date_to: "2026-12-24" });
});
