// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { prefillRefunds, refundCaps, returnableQuantity } from "./returnMath";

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
