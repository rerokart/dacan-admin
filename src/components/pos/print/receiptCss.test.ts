// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { receiptPageCss } from "./receiptCss";

test("80 mm page", () => {
  const css = receiptPageCss("80mm");
  assert.ok(css.includes("80mm"));
  assert.ok(css.includes("margin: 0"));
  assert.ok(!css.includes("A4"));
  // No fixed height: the roll printer decides the length.
  assert.ok(!/size:\s*80mm\s+\d/.test(css));
  assert.ok(css.includes("72mm"));
});

test("A4 page", () => {
  const css = receiptPageCss("a4");
  assert.ok(css.includes("size: A4"));
  assert.ok(css.includes("margin: 10mm"));
  assert.ok(!css.includes("80mm"));
});
