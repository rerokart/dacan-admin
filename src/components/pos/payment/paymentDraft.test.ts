// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { draftFromRow, moneyText, rowProblem, rowsFromDrafts, type PaymentDraft } from "./paymentDraft";

const cash = (amountText: string, receivedText = ""): PaymentDraft => ({
  method: "cash",
  amountText,
  receivedText,
  reference: "",
  received: false,
});
const upi = (amountText: string, received = false, reference = ""): PaymentDraft => ({
  method: "upi",
  amountText,
  receivedText: "",
  reference,
  received,
});

test("box text for an amount", () => {
  assert.equal(moneyText(4521), "4521");
  assert.equal(moneyText(120.5), "120.50");
  assert.equal(moneyText(0.1 + 0.2), "0.30");
});

test("a new row starts with its amount and nothing received", () => {
  assert.deepEqual(draftFromRow({ method: "upi", amount: 521, received: false }), upi("521"));
  assert.deepEqual(draftFromRow({ method: "cash", amount: 4521 }), cash("4521"));
});

test("rows for the maths", () => {
  assert.deepEqual(rowsFromDrafts([cash("2521", "3000"), upi("2000", true, "1234")]), [
    { method: "cash", amount: 2521, amount_received: 3000 },
    { method: "upi", amount: 2000, reference: "1234", received: true },
  ]);
  // Blank received is exact; a bad amount reads as 0 (rowProblem names it)
  assert.deepEqual(rowsFromDrafts([cash("abc", "")]), [{ method: "cash", amount: 0 }]);
});

test("box problems", () => {
  assert.equal(rowProblem([]), "Add at least one payment");
  assert.equal(rowProblem([cash("")]), "Enter the Cash amount, more than 0 with up to 2 decimals");
  assert.equal(rowProblem([cash("0")]), "Enter the Cash amount, more than 0 with up to 2 decimals");
  assert.equal(rowProblem([upi("1.234")]), "Enter the UPI amount, more than 0 with up to 2 decimals");
  assert.equal(rowProblem([cash("100", "5,000")]), "Enter the cash received with up to 2 decimals");
  assert.equal(rowProblem([upi("100", true, "x".repeat(41))]), "Reference can be at most 40 characters");
  assert.equal(rowProblem([cash("100", ""), upi("50", false, "x".repeat(40))]), null);
});
