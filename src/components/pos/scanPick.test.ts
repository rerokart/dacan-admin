// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { scanMissKind, scanPick, scanResponseItem } from "./scanPick";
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

test("the real pos/scan answer (variant_id next to product) selects the scanned variant", () => {
  const response = { status: 1, product: withOptions, variant_id: "v1", prices_include_gst: false };
  const item = scanResponseItem(response);
  assert.ok(item);
  assert.equal(item.selected_variant_id, "v1");
  assert.deepEqual(scanPick(item), { kind: "add", variantId: "v1" });
});

test("pos/scan answer for a product without options, or with no product", () => {
  const item = scanResponseItem({ status: 1, product: simple, variant_id: null });
  assert.ok(item);
  assert.deepEqual(scanPick(item), { kind: "add", variantId: undefined });
  assert.equal(scanResponseItem({ status: 1 }), null);
});

test("a loose product with 0.5 left is added", () => {
  const loose: POSScanItem = { ...simple, id: "p5", unit_of_measure: "metre", stock_quantity: 0.5 };
  assert.deepEqual(scanPick(loose), { kind: "add", variantId: undefined });
});

test("a scanned variant with 0 stock is out of stock even when the product has stock", () => {
  // Product stock 9, the scanned variant has 0 (and no stock key at all): never borrowed.
  assert.deepEqual(scanPick({ ...withOptions, variant_id: "v2" }), { kind: "out_of_stock" });
  const noStockKey = { ...variant("v3"), stock_quantity: undefined as unknown as number };
  assert.deepEqual(
    scanPick({ ...withOptions, variants: [noStockKey], variant_id: "v3" }),
    { kind: "out_of_stock" }
  );
});

test("scanMissKind: a 404 marked hidden is an item the POS hides (ISSUE-01)", () => {
  assert.equal(scanMissKind({ status: 404, reason: "hidden", message: "This item is hidden from the POS." }), "hidden");
});

test("scanMissKind: a plain 404 is a barcode nobody has", () => {
  assert.equal(scanMissKind({ status: 404, message: "No product with this barcode" }), "miss");
});

test("scanMissKind: other failures stay errors", () => {
  assert.equal(scanMissKind({ status: 500, message: "Something went wrong" }), "error");
  assert.equal(scanMissKind(new Error("Network Error")), "error");
  assert.equal(scanMissKind(null), "error");
});
