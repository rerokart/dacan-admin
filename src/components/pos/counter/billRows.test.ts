// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { rowAfterRemove } from "./billRows";

test("rowAfterRemove: the next row takes the focus", () => {
  assert.equal(rowAfterRemove(["a", "b", "c"], "a"), "b");
  assert.equal(rowAfterRemove(["a", "b", "c"], "b"), "c");
});

test("rowAfterRemove: the last row gives the focus to the row above", () => {
  assert.equal(rowAfterRemove(["a", "b", "c"], "c"), "b");
});

test("rowAfterRemove: the only row leaves no row (the scan box takes the focus)", () => {
  assert.equal(rowAfterRemove(["a"], "a"), null);
});

test("rowAfterRemove: a line that isn't on the bill gives no row", () => {
  assert.equal(rowAfterRemove(["a", "b"], "x"), null);
  assert.equal(rowAfterRemove([], "a"), null);
});
