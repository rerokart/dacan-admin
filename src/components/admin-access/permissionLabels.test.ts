// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { PERMISSION_LABELS, permissionLabel } from "./permissionLabels";

test("named permissions", () => {
  assert.equal(permissionLabel("pos.return", "Return"), "Make returns");
  assert.equal(permissionLabel("pos.cancel", "Cancel"), "Cancel bills");
  assert.equal(permissionLabel("products.view_cost", "View Cost"), "See cost price and margin");
  assert.equal(PERMISSION_LABELS["pos.return"], "Make returns");
  assert.equal(PERMISSION_LABELS["pos.cancel"], "Cancel bills");
  assert.equal(PERMISSION_LABELS["products.view_cost"], "See cost price and margin");
});

test("others keep the fallback", () => {
  assert.equal(permissionLabel("pos.view", "View"), "View");
  assert.equal(permissionLabel("", "Edit"), "Edit");
  // Inherited object keys are never treated as labels.
  assert.equal(permissionLabel("toString", "To String"), "To String");
  assert.equal(permissionLabel("constructor", "Constructor"), "Constructor");
});
