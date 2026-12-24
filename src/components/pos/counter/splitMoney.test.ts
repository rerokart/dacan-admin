// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { splitMoney } from "./splitMoney";

const inr = (value: number, digits: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);

test("a plain amount splits into the rupee sign and the digits", () => {
  assert.deepEqual(splitMoney("₹4,455.00"), { sign: "", symbol: "₹", digits: "4,455.00", text: "₹4,455.00" });
});

test("Indian grouping from the real formatter is kept as is", () => {
  const text = inr(1234567, 2);
  assert.deepEqual(splitMoney(text), { sign: "", symbol: "₹", digits: "12,34,567.00", text });
});

test("a negative amount gives a minus sign drawn as a true minus", () => {
  const text = inr(-45, 0);
  assert.deepEqual(splitMoney(text), { sign: "−", symbol: "₹", digits: "45", text });
});

test("a minus written after the rupee sign is still the sign", () => {
  assert.deepEqual(splitMoney("₹-45.50"), { sign: "−", symbol: "₹", digits: "45.50", text: "₹-45.50" });
});

test("a true minus or an en dash in the text is read as the sign too", () => {
  assert.equal(splitMoney("−₹45")?.sign, "−");
  assert.equal(splitMoney("–₹45")?.sign, "−");
});

test("zero has no sign", () => {
  assert.deepEqual(splitMoney("₹0"), { sign: "", symbol: "₹", digits: "0", text: "₹0" });
});

test("text without a rupee sign keeps an empty symbol", () => {
  assert.deepEqual(splitMoney("120.00"), { sign: "", symbol: "", digits: "120.00", text: "120.00" });
});

test("spaces around the text and after the sign are dropped", () => {
  assert.deepEqual(splitMoney(" ₹\u00a099.99 "), { sign: "", symbol: "₹", digits: "99.99", text: "₹\u00a099.99" });
});

test("null, undefined and empty text give null", () => {
  assert.equal(splitMoney(null), null);
  assert.equal(splitMoney(undefined), null);
  assert.equal(splitMoney(""), null);
  assert.equal(splitMoney("   "), null);
});
