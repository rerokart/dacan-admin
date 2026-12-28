// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  RETURN_REASONS,
  checkReturnQuantity,
  creditNoteFromApi,
  exchangeProblem,
  exchangeStep,
  overrideReasonProblem,
  pausedRecheck,
  RETURN_RECHECK_MS,
  returnSaveProblem,
  windowClosedMessage,
  prefillRefunds,
  refundCaps,
  refundProblem,
  refundOverCap,
  returnLineSignature,
  returnableQuantity,
} from "./returnMath";

test("returnable quantity", () => {
  assert.equal(returnableQuantity({ quantity: 2.5, returned_quantity: 1, is_returnable: true }), 1.5);
  assert.equal(returnableQuantity({ quantity: 0.3, returned_quantity: 0.1, is_returnable: true }), 0.2);
  assert.equal(returnableQuantity({ quantity: 2.5, returned_quantity: 0, is_returnable: false }), 0);
  assert.equal(returnableQuantity({ quantity: 2, returned_quantity: 3, is_returnable: true }), 0);
  assert.equal(returnableQuantity({ quantity: 4, is_returnable: true }), 4);
});

const paid = [
  { method: "upi" as const, amount: 2000 },
  { method: "cash" as const, amount: 2521 },
];

test("refund caps", () => {
  assert.deepEqual(refundCaps(paid, []), { cash: 2521, upi: 2000, card: 0 });
  assert.deepEqual(refundCaps(paid, [{ method: "upi", amount: 600 }]), { cash: 2521, upi: 1400, card: 0 });
  assert.deepEqual(refundCaps([...paid, { method: "credit_note", amount: 1000 }], []), { cash: 3521, upi: 2000, card: 0 });
  assert.deepEqual(refundCaps([{ method: "card", amount: 100.1 }], [{ method: "card", amount: 100.05 }]), { cash: 0, upi: 0, card: 0.05 });
});

test("prefill in payment order", () => {
  assert.deepEqual(prefillRefunds(paid, [], 4521), [
    { method: "upi", amount: 2000 },
    { method: "cash", amount: 2521 },
  ]);
  assert.deepEqual(prefillRefunds(paid, [], 3000), [
    { method: "upi", amount: 2000 },
    { method: "cash", amount: 1000 },
  ]);
  assert.deepEqual(prefillRefunds(paid, [{ method: "upi", amount: 600 }], 3000), [
    { method: "upi", amount: 1400 },
    { method: "cash", amount: 1600 },
  ]);
  assert.deepEqual(prefillRefunds(paid, [], 1180), [{ method: "upi", amount: 1180 }]);
});

test("exchange credit merges into cash at its place in the payment order", () => {
  const exchangePaid = [
    { method: "credit_note" as const, amount: 1000 },
    { method: "card" as const, amount: 180 },
    { method: "cash" as const, amount: 20 },
  ];
  assert.deepEqual(prefillRefunds(exchangePaid, [], 1200), [
    { method: "cash", amount: 1020 },
    { method: "card", amount: 180 },
  ]);
});

const wire = {
  product_name: "Copper wire",
  unit_of_measure: "metre",
  quantity: 2.5,
  returned_quantity: 1.25,
  is_returnable: true,
};

test("return quantity", () => {
  assert.deepEqual(checkReturnQuantity("1.25", wire), { value: 1.25 });
  assert.deepEqual(checkReturnQuantity(" 0.5 ", wire), { value: 0.5 });
  assert.deepEqual(checkReturnQuantity("1.5", wire), {
    error: "Only 1.25 m of Copper wire can be returned from this bill",
  });
  const hinge = { product_name: "Hinge", unit_of_measure: "piece", quantity: 4, returned_quantity: 0, is_returnable: true };
  assert.deepEqual(checkReturnQuantity("0.5", hinge), { error: "This product is sold in whole units" });
  assert.deepEqual(checkReturnQuantity("5", hinge), { error: "Only 4 of Hinge can be returned from this bill" });
  assert.deepEqual(checkReturnQuantity("1", { ...hinge, is_returnable: false }), { error: "This item can't be returned" });
  assert.deepEqual(checkReturnQuantity("1.2345", wire), { error: "Enter up to 3 decimal places" });
  assert.deepEqual(checkReturnQuantity("", wire), { error: "Enter a number" });
  assert.deepEqual(checkReturnQuantity("0", wire), { error: "Enter more than 0" });
  // 0.1 + 0.2 returned of 0.3 leaves exactly 0: nothing more can come back
  assert.deepEqual(checkReturnQuantity("0.001", { ...wire, quantity: 0.3, returned_quantity: 0.30000000000000004 }), {
    error: "Only 0 m of Copper wire can be returned from this bill",
  });
});

const caps = { cash: 2521, upi: 600, card: 0 };

test("refund rows", () => {
  assert.equal(
    refundProblem([{ method: "cash", amount: 1100 }], 1180, caps),
    "Refunds must add up to \u20b91,180.00"
  );
  assert.equal(
    refundProblem(
      [
        { method: "upi", amount: 700, note: "UPI refund ref 1234" },
        { method: "cash", amount: 480 },
      ],
      1180,
      caps
    ),
    "UPI refunds can be at most \u20b9600.00 on this bill"
  );
  assert.equal(
    refundProblem(
      [
        { method: "upi", amount: 600, note: "  " },
        { method: "cash", amount: 580 },
      ],
      1180,
      caps
    ),
    "Add a note for UPI and card refunds"
  );
  assert.equal(
    refundProblem([{ method: "upi", amount: 600, note: "x".repeat(101) }, { method: "cash", amount: 580 }], 1180, caps),
    "Refund note can be at most 100 characters"
  );
  assert.equal(
    refundProblem(
      [
        { method: "upi", amount: 600, note: "UPI refund ref 1234" },
        { method: "cash", amount: 580 },
      ],
      1180,
      caps
    ),
    null
  );
  assert.equal(
    refundProblem([{ method: "cash", amount: 580 }, { method: "cash", amount: 600 }], 1180, caps),
    "Add one refund per method"
  );
  assert.equal(
    refundProblem([{ method: "cash", amount: null }], 1180, caps),
    "Refund amount must be more than 0, with up to 2 decimals"
  );
  assert.equal(refundProblem([{ method: "cash", amount: 0.1 }, { method: "upi", amount: 0.2, note: "ref" }], 0.3, caps), null);
  // Nothing to refund (an exchange that costs as much): no rows is right
  assert.equal(refundProblem([], 0, caps), null);
});

test("return reasons", () => {
  assert.deepEqual(RETURN_REASONS, [
    { value: "changed_mind", label: "Changed mind" },
    { value: "wrong_item", label: "Wrong item given" },
    { value: "defective", label: "Defective" },
    { value: "other", label: "Other" },
  ]);
});

test("return key signature follows lines, kind and refunds", () => {
  const lines = [{ order_item_id: "a", quantity: 1.25, condition: "good" as const }];
  const refunds = [{ method: "cash" as const, amount: 100 }];
  const base = returnLineSignature(lines, "refund", refunds);
  assert.equal(returnLineSignature([...lines], "refund", [...refunds]), base);
  assert.notEqual(returnLineSignature([{ ...lines[0], condition: "damaged" }], "refund", refunds), base);
  assert.notEqual(returnLineSignature(lines, "refund", [{ method: "cash", amount: 99 }]), base);
  assert.notEqual(returnLineSignature(lines, "exchange", refunds), base);
});

test("credit note from the server's keys", () => {
  const note = creditNoteFromApi({
    id: "cn1",
    credit_note_number: "CN/26-27/00001",
    lines: [{ name: "Copper wire", option: "Red", quantity: 1.25, unit_of_measure: "metre" }],
    totals: { taxable_value: 100, cgst_amount: 9, sgst_amount: 9, tax_amount: 18, round_off: 0, total: 118 },
  });
  assert.equal(note.lines[0].product_name, "Copper wire");
  assert.equal(note.lines[0].variant_name, "Red");
  assert.equal(note.totals.total_amount, 118);
  assert.equal(note.totals.taxable_amount, 100);
  assert.equal(note.totals.cgst_amount, 9);
});

test("late return reason and closed window", () => {
  assert.equal(overrideReasonProblem(" abc "), "Give a reason for allowing a late return");
  assert.equal(overrideReasonProblem("Customer was travelling"), null);
  assert.equal(overrideReasonProblem("x".repeat(201)), "Give a reason for allowing a late return");
  assert.equal(windowClosedMessage("2026-12-30", () => "30 Dec 2026"), "Return window ended on 30 Dec 2026");
  assert.equal(windowClosedMessage(null, () => ""), "Returns are switched off in Settings \u2192 Returns");
});

test("why Save return is off", () => {
  const ready = {
    picked: 1,
    lineError: null,
    missingCondition: false,
    reason: "defective" as const,
    reasonNote: "",
    windowOpen: true,
    closedMessage: "Return window ended on 30 Dec 2026",
    canOverride: false,
    overrideAllowed: false,
    overrideReason: "",
    quoteReady: true,
    refundIssue: null,
  };
  assert.equal(returnSaveProblem(ready), null);
  assert.equal(returnSaveProblem({ ...ready, picked: 0 }), "Pick at least one item to return");
  assert.equal(returnSaveProblem({ ...ready, missingCondition: true }), "Choose Good or Damaged for each item");
  assert.equal(returnSaveProblem({ ...ready, reason: "" }), "Pick a reason for the return");
  assert.equal(returnSaveProblem({ ...ready, reason: "other", reasonNote: " " }), "Add a note for Other");
  assert.equal(returnSaveProblem({ ...ready, windowOpen: false }), "Return window ended on 30 Dec 2026");
  assert.equal(returnSaveProblem({ ...ready, windowOpen: false, canOverride: true, overrideAllowed: true, overrideReason: "ok" }),
    "Give a reason for allowing a late return");
  assert.equal(
    returnSaveProblem({ ...ready, windowOpen: false, canOverride: true, overrideAllowed: true, overrideReason: "Customer was travelling" }),
    null
  );
  assert.equal(returnSaveProblem({ ...ready, quoteReady: false }), "Waiting for the latest credit value");
  assert.equal(returnSaveProblem({ ...ready, refundIssue: "Refunds must add up to \u20b91,180.00" }), "Refunds must add up to \u20b91,180.00");
});

test("exchange: what happens to the difference", () => {
  assert.equal(exchangeStep(1180), "pay");
  assert.equal(exchangeStep(0), "even");
  assert.equal(exchangeStep(-590), "refund");
  assert.equal(exchangeStep(0.001), "even");
  assert.equal(exchangeStep(null), null);
});

test("exchange problems in order", () => {
  const ok = { itemCount: 1, cartError: null, newBillError: null, difference: 1180, buyerProblem: null, refundIssue: null };
  assert.equal(exchangeProblem(ok), null);
  assert.equal(exchangeProblem({ ...ok, itemCount: 0, cartError: "Only 2 left" }), "Add the new items for the exchange");
  assert.equal(exchangeProblem({ ...ok, cartError: "This product is sold in whole units", newBillError: "x" }), "This product is sold in whole units");
  assert.equal(exchangeProblem({ ...ok, newBillError: "Only 1 left of Lock", difference: null }), "Only 1 left of Lock");
  assert.equal(exchangeProblem({ ...ok, difference: null, buyerProblem: "Enter the buyer's state" }), "Waiting for the latest total");
  assert.equal(exchangeProblem({ ...ok, buyerProblem: "Enter the buyer's state" }), "Enter the buyer's state");
  // Refund rows count only when the new bill costs less.
  assert.equal(exchangeProblem({ ...ok, refundIssue: "Refunds must add up to ₹590.00" }), null);
  assert.equal(exchangeProblem({ ...ok, difference: 0, refundIssue: "Refunds must add up to ₹590.00" }), null);
  assert.equal(exchangeProblem({ ...ok, difference: -590, refundIssue: "Refunds must add up to ₹590.00" }), "Refunds must add up to ₹590.00");
  assert.equal(exchangeProblem({ ...ok, difference: -590 }), null);
});

test("paused recheck: the bill, and the quote once one is asked, every 5 s", () => {
  assert.equal(RETURN_RECHECK_MS, 5000);
  // Paused with the browser online (a dropped request, or the offline event that ended).
  assert.deepEqual(pausedRecheck({ online: false, browserOnline: true, quoteAsked: false }), ["bill"]);
  assert.deepEqual(pausedRecheck({ online: false, browserOnline: true, quoteAsked: true }), ["bill", "quote"]);
  // Not paused: nothing to ask.
  assert.deepEqual(pausedRecheck({ online: true, browserOnline: true, quoteAsked: true }), []);
  // The browser itself is offline: the queries wait and resume on their own.
  assert.deepEqual(pausedRecheck({ online: false, browserOnline: false, quoteAsked: true }), []);
});

test("a refund row over its cap says so at the row", () => {
  assert.equal(refundOverCap("cash", 700, 600), "Cash refunds can be at most \u20b9600.00 on this bill");
  assert.equal(refundOverCap("cash", 600, 600), null);
  assert.equal(refundOverCap("upi", null, 600), null);
});
