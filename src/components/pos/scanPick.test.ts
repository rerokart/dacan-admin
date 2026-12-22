// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { scanPick } from "./scanPick";
import type { POSScanItem } from "@/services/pos.service";

const variant = (id: string, stock = 5) => ({ id, variant_name: id, variant_type: "", sku: id, price: 10, stock_quantity: stock });
const simple: POSScanItem = { id: "p1", name: "Hinge", sku: "RK-1", price: 10, stock_quantity: 4, has_variants: false, variants: [] };
const withOptions: POSScanItem = {
  id: "p2",
  name: "Lock",
  sku: "RK-2",
  price: 10,
  stock_quantity: 9,
  has_variants: true,
  variants: [variant("v1"), variant("v2", 0)],
};

test("product without options is added as is", () => {
  assert.deepEqual(scanPick(simple), { kind: "add", variantId: undefined });
});

test("the matched variant is selected by selected_variant_id or variant_id", () => {
  assert.deepEqual(scanPick({ ...withOptions, selected_variant_id: "v1" }), { kind: "add", variantId: "v1" });
  assert.deepEqual(scanPick({ ...withOptions, variant_id: "v1" }), { kind: "add", variantId: "v1" });
});

test("a single variant in the answer is the match", () => {
  assert.deepEqual(scanPick({ ...withOptions, variants: [variant("v9")] }), { kind: "add", variantId: "v9" });
});

test("several variants and no selected id: let the cashier choose", () => {
  assert.deepEqual(scanPick(withOptions), { kind: "choose" });
  assert.deepEqual(scanPick({ ...withOptions, selected_variant_id: "missing" }), { kind: "choose" });
});

test("out of stock is refused", () => {
  assert.deepEqual(scanPick({ ...withOptions, selected_variant_id: "v2" }), { kind: "out_of_stock" });
  assert.deepEqual(scanPick({ ...simple, stock_quantity: 0 }), { kind: "out_of_stock" });
});
