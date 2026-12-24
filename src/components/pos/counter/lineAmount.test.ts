// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { POSQuoteLine } from "@/services/pos.service";
import { lineAmount, quoteLineFor } from "./lineAmount";

const hinge = { product_id: "p1", quantity: 2 };
const wire = { product_id: "p2", variant_id: "v2", quantity: 2.5 };

const line = (over: Partial<POSQuoteLine>): POSQuoteLine => ({
  index: 0,
  error: null,
  product_id: "p1",
  variant_id: "default-v1",
  quantity: 2,
  unit_price: 120,
  gross: 240,
  ...over,
});

test("a current quote whose line matches gives that line's gross, exact", () => {
  const current = [line({})];
  assert.deepEqual(lineAmount(hinge, 0, current, current), { amount: 240, state: "exact" });
});

test("only the last-known quote matches, with the same quantity: its gross, exact-old (drawn muted)", () => {
  const last = [line({})];
  assert.deepEqual(lineAmount(hinge, 0, undefined, last), { amount: 240, state: "exact-old" });
});

test("a quantity changed since the last-known quote is pending (never worked out locally)", () => {
  const last = [line({ quantity: 1, gross: 120 })];
  assert.deepEqual(lineAmount(hinge, 0, undefined, last), { amount: null, state: "pending" });
});

test("a current quote with another quantity at that index is pending too", () => {
  const current = [line({ quantity: 1, gross: 120 })];
  assert.deepEqual(lineAmount(hinge, 0, current, current), { amount: null, state: "pending" });
});

test("another product at the cart line's index is pending", () => {
  const current = [line({ product_id: "p9" })];
  assert.deepEqual(lineAmount(hinge, 0, current, current), { amount: null, state: "pending" });
});

test("another variant at the cart line's index is pending", () => {
  const current = [line({ index: 0, product_id: "p2", variant_id: "v3", quantity: 2.5, gross: 45 })];
  assert.deepEqual(lineAmount(wire, 0, current, current), { amount: null, state: "pending" });
});

test("a cart line without a variant matches the product's default variant the server names", () => {
  const current = [line({ variant_id: "anything" })];
  assert.equal(lineAmount(hinge, 0, current, current).state, "exact");
});

test("a line with an error is pending, current or last-known", () => {
  const bad = [line({ error: "Only 1 left of Hinge" })];
  assert.deepEqual(lineAmount(hinge, 0, bad, bad), { amount: null, state: "pending" });
  assert.deepEqual(lineAmount(hinge, 0, undefined, bad), { amount: null, state: "pending" });
});

test("an error-only line (no figures) is pending", () => {
  const bad: POSQuoteLine[] = [{ index: 0, error: "Product not found" }];
  assert.deepEqual(lineAmount(hinge, 0, bad, bad), { amount: null, state: "pending" });
});

test("a loose quantity (2.5 m) shows the server's gross, not quantity × rate", () => {
  const current = [line({ index: 0, product_id: "p2", variant_id: "v2", quantity: 2.5, unit_price: 18, gross: 45.01 })];
  assert.deepEqual(lineAmount(wire, 0, current, current), { amount: 45.01, state: "exact" });
});

test("the quote line is found by its index field, not its position", () => {
  const current = [
    line({ index: 1, product_id: "p2", variant_id: "v2", quantity: 2.5, gross: 45 }),
    line({ index: 0 }),
  ];
  assert.deepEqual(lineAmount(hinge, 0, current, current), { amount: 240, state: "exact" });
  assert.deepEqual(lineAmount(wire, 1, current, current), { amount: 45, state: "exact" });
});

test("no quote at all is pending", () => {
  assert.deepEqual(lineAmount(hinge, 0, undefined, undefined), { amount: null, state: "pending" });
});

test("a current quote that doesn't match does not fall back to the last-known one", () => {
  const current = [line({ quantity: 3, gross: 360 })];
  const last = [line({})];
  assert.deepEqual(lineAmount(hinge, 0, current, last), { amount: null, state: "pending" });
});

test("quoteLineFor gives the matching line without an error, or null", () => {
  const current = [line({})];
  assert.equal(quoteLineFor(hinge, 0, current)?.unit_price, 120);
  assert.equal(quoteLineFor(hinge, 0, [line({ error: "x" })]), null);
  assert.equal(quoteLineFor(hinge, 1, current), null);
  assert.equal(quoteLineFor(hinge, 0, undefined), null);
});
