// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  addPaymentRow,
  cashChange,
  exchangeCreditRow,
  paymentProgressText,
  paymentSummary,
  quickNotes,
  saleBlockReason,
  withExchangeCredit,
  type PaymentRow,
} from "./paymentMath";

test("quick notes for 4,521", () => {
  assert.deepEqual(quickNotes(4521), [4521, 4530, 4550, 4600, 5000]);
});

test("quick notes for 500", () => {
  assert.deepEqual(quickNotes(500), [500, 2000]);
});

test("quick notes for 99.99", () => {
  assert.deepEqual(quickNotes(99.99), [99.99, 100, 500, 2000]);
});

test("quick notes for 0", () => {
  assert.deepEqual(quickNotes(0), []);
});

test("change and still due", () => {
  assert.deepEqual(cashChange(5000, 4521), { change: 479, stillDue: 0 });
  assert.deepEqual(cashChange(4400, 4521), { change: 0, stillDue: 121 });
  assert.deepEqual(cashChange(4521, 4521), { change: 0, stillDue: 0 });
  assert.deepEqual(cashChange(100.1, 100.05), { change: 0.05, stillDue: 0 });
});

test("payment sum", () => {
  const upi: PaymentRow = { method: "upi", amount: 2000, received: true };
  assert.deepEqual(paymentSummary([upi, { method: "cash", amount: 2521 }], 4521), { paid: 4521, left: 0, addsUp: true });
  assert.deepEqual(paymentSummary([{ method: "cash", amount: 4000 }], 4521), { paid: 4000, left: 521, addsUp: false });
  assert.equal(paymentSummary([{ method: "cash", amount: 4600 }], 4521).addsUp, false);
  // Float drift never breaks the sum: 0.1 + 0.2 pays 0.3 exactly.
  assert.equal(paymentSummary([{ method: "cash", amount: 0.1 }, { method: "upi", amount: 0.2, received: true }], 0.3).addsUp, true);
});

test("one row per method", () => {
  const rows: PaymentRow[] = [{ method: "cash", amount: 4000 }];
  const frozen = JSON.stringify(rows);
  assert.equal(addPaymentRow(rows, "cash", 4521), rows);
  const next = addPaymentRow(rows, "upi", 4521);
  assert.notEqual(next, rows);
  assert.equal(next.length, 2);
  assert.equal(next[1].method, "upi");
  assert.equal(next[1].amount, 521);
  assert.equal(JSON.stringify(rows), frozen);
});

test("a new row never starts below 0", () => {
  const next = addPaymentRow([{ method: "cash", amount: 4600 }], "card", 4521);
  assert.equal(next[1].amount, 0);
  assert.equal(addPaymentRow([], "cash", 4521)[0].amount, 4521);
});

test("block reasons in order", () => {
  const ok = {
    rows: [{ method: "upi", amount: 2000, received: true }, { method: "cash", amount: 2521, amount_received: 3000 }] as PaymentRow[],
    total: 4521,
    buyerProblem: null,
    quoteFresh: true,
    online: true,
  };
  assert.equal(saleBlockReason(ok), null);
  assert.equal(
    saleBlockReason({ ...ok, online: false, quoteFresh: false }),
    "No internet. Sales are paused until the connection is back.",
  );
  assert.equal(saleBlockReason({ ...ok, quoteFresh: false, rows: [] }), "Waiting for the latest total");
  assert.equal(
    saleBlockReason({ ...ok, rows: [{ method: "cash", amount: 4000, amount_received: 4000 }] }),
    "Payments must add up to the total (₹4,521.00)",
  );
  assert.equal(
    saleBlockReason({ ...ok, rows: [{ ...ok.rows[0], received: false }, ok.rows[1]] }),
    "Tick Received on the UPI payment",
  );
  assert.equal(
    saleBlockReason({ ...ok, rows: [{ method: "card", amount: 2000 }, ok.rows[1]] }),
    "Tick Received on the card payment",
  );
  assert.equal(
    saleBlockReason({ ...ok, rows: [{ method: "cash", amount: 4521, amount_received: 4400 }] }),
    "₹121 still due",
  );
  assert.equal(
    saleBlockReason({ ...ok, buyerProblem: "Enter the buyer's state" }),
    "Enter the buyer's state",
  );
});

test("cash with nothing typed in Received counts as exact", () => {
  assert.equal(saleBlockReason({ rows: [{ method: "cash", amount: 4521 }], total: 4521, buyerProblem: null, quoteFresh: true, online: true }), null);
});

test("exchange credit counts as paid", () => {
  const credit = exchangeCreditRow(1000);
  assert.deepEqual(credit, { method: "credit_note", amount: 1000 });
  const rows: PaymentRow[] = [credit, { method: "cash", amount: 3521 }];
  assert.equal(paymentSummary(rows, 4521).addsUp, true);
  assert.equal(paymentProgressText(rows, 4521), "Paid ₹4,521 of ₹4,521");
  assert.equal(paymentSummary([credit], 4521).addsUp, false);
  assert.equal(paymentProgressText([credit], 4521), "₹3,521 left to pay");
  // The next row starts with what the credit leaves.
  const withCash = addPaymentRow([credit], "cash", 4521);
  assert.deepEqual(withCash[1], { method: "cash", amount: 3521 });
  // Never a second exchange credit row.
  const same = [credit];
  assert.equal(addPaymentRow(same, "credit_note", 4521), same);
  assert.equal(addPaymentRow(withCash, "credit_note", 4521), withCash);
  // Nor a first one: only the exchange screen's fixed row is exchange credit.
  const none: PaymentRow[] = [];
  assert.equal(addPaymentRow(none, "credit_note", 4521), none);
  // The credit is not a typed payment: it blocks nothing by itself.
  assert.equal(saleBlockReason({ rows, total: 4521, buyerProblem: null, quoteFresh: true, online: true }), null);
});

test("the exchange credit row is fixed and first", () => {
  const typed: PaymentRow[] = [{ method: "cash", amount: 3521 }];
  assert.deepEqual(withExchangeCredit(typed, 1000), [{ method: "credit_note", amount: 1000 }, { method: "cash", amount: 3521 }]);
  // A stray credit row is replaced, never doubled.
  const stray: PaymentRow[] = [{ method: "credit_note", amount: 5 }, ...typed];
  assert.deepEqual(withExchangeCredit(stray, 1000), [{ method: "credit_note", amount: 1000 }, { method: "cash", amount: 3521 }]);
  // No credit (a normal sale): the rows as they are.
  assert.equal(withExchangeCredit(typed, undefined), typed);
  assert.equal(withExchangeCredit(typed, 0), typed);
});
