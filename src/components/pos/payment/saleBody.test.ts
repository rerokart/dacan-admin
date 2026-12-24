// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { moneyFromText, paymentsBody } from "./saleBody";

test("cash sends the cash part and the notes handed over", () => {
  assert.deepEqual(paymentsBody([{ method: "cash", amount: 4521, amount_received: 5000 }]), [
    { method: "cash", amount: 4521, amount_received: 5000 },
  ]);
});

test("cash with nothing typed in Received counts as exact and sends no received amount", () => {
  assert.deepEqual(paymentsBody([{ method: "cash", amount: 4521 }]), [{ method: "cash", amount: 4521 }]);
});

test("UPI and card send the reference, never the Received tick", () => {
  const body = paymentsBody([
    { method: "upi", amount: 2000, reference: " 1234 ", received: true },
    { method: "card", amount: 521, reference: "", received: true },
  ]);
  assert.deepEqual(body, [
    { method: "upi", amount: 2000, reference: "1234" },
    { method: "card", amount: 521 },
  ]);
  for (const row of body) assert.equal("received" in row, false);
});

test("UPI and card never send a received amount", () => {
  assert.deepEqual(paymentsBody([{ method: "upi", amount: 100, amount_received: 200, received: true }]), [
    { method: "upi", amount: 100 },
  ]);
});

test("amounts go out rounded to the paise", () => {
  assert.deepEqual(paymentsBody([{ method: "cash", amount: 0.1 + 0.2, amount_received: 100.1 + 0.2 }]), [
    { method: "cash", amount: 0.3, amount_received: 100.3 },
  ]);
});

test("exchange credit rows are never sent (the server adds them)", () => {
  assert.deepEqual(
    paymentsBody([
      { method: "credit_note", amount: 1000 },
      { method: "cash", amount: 500 },
    ]),
    [{ method: "cash", amount: 500 }]
  );
});

test("money typed in a box", () => {
  assert.equal(moneyFromText("4521"), 4521);
  assert.equal(moneyFromText(" 120.50 "), 120.5);
  assert.equal(moneyFromText(".5"), 0.5);
  assert.equal(moneyFromText("0"), 0);
  assert.equal(moneyFromText(""), null);
  assert.equal(moneyFromText("1.234"), null);
  assert.equal(moneyFromText("-5"), null);
  assert.equal(moneyFromText("1e3"), null);
  assert.equal(moneyFromText("4,521"), null);
  assert.equal(moneyFromText("abc"), null);
});
