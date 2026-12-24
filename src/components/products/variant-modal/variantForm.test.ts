import { test } from "node:test";
import assert from "node:assert/strict";
import type { ProductVariant } from "@/services/product.service";
import { toFormState, toRequest, validate } from "./variantForm";

const HIDDEN_KEYS = [
  "pack_size",
  "weight_g",
  "package_length_mm",
  "package_width_mm",
  "package_height_mm",
  "package_weight_g",
];

const variant = {
  id: "v2",
  product_id: "p1",
  sku: "PRD-000001-RED",
  price: 120,
  stock_quantity: 1,
  display_order: 1,
  is_active: true,
  is_default: false,
  barcode: "2000000000022",
  pack_size: 2,
  weight_g: 90,
  option_values: [],
} as unknown as ProductVariant;

test("variant window never sends pack size, weight or package sizes", () => {
  const add = toRequest(toFormState(null), [], false) as unknown as Record<string, unknown>;
  const edit = toRequest(toFormState(variant), [], true, variant.sku, true) as unknown as Record<string, unknown>;
  for (const key of HIDDEN_KEYS) {
    assert.equal(key in add, false, `${key} sent on add`);
    assert.equal(key in edit, false, `${key} sent on edit`);
  }
  assert.equal(edit.barcode, "2000000000022");
});

test("variant form state has no hidden fields and no errors for them", () => {
  const state = toFormState(variant) as unknown as Record<string, unknown>;
  for (const key of [...HIDDEN_KEYS, "measures"]) assert.equal(key in state, false, `${key} in state`);
  const errors = validate(toFormState(variant), [], true, new Set(), variant.sku);
  assert.deepEqual(Object.keys(errors), []);
});

test("variant barcode: clearing a saved barcode is refused; a new variant may leave it blank", () => {
  const saved = toFormState(variant);
  const errors = validate({ ...saved, barcode: "" }, [], true, new Set(), variant.sku, saved);
  assert.equal(errors.barcode, "Every variant needs a barcode");
  assert.equal(validate({ ...toFormState(null), price: "10" }, [], false, new Set()).barcode, undefined);
});

// Decimal stock (POS billing, Task 27): the product's unit decides.
test("reorder level follows the product unit", () => {
  const state = { ...toFormState(variant), reorder_level: "0.5" };
  assert.equal(validate(state, [], true, new Set(), variant.sku, undefined, "metre").reorder_level, undefined);
  assert.equal(
    validate(state, [], true, new Set(), variant.sku, undefined, "piece").reorder_level,
    "This product is sold in whole units"
  );
  // No unit given: piece.
  assert.equal(validate(state, [], true, new Set(), variant.sku).reorder_level, "This product is sold in whole units");
  assert.equal(
    validate({ ...state, reorder_level: "0.1234" }, [], true, new Set(), variant.sku, undefined, "metre").reorder_level,
    "Enter up to 3 decimal places"
  );
});

test("stock on add follows the unit", () => {
  const state = { ...toFormState(null), price: "10", stock_quantity: "2.5" };
  assert.equal(validate(state, [], false, new Set(), "", undefined, "metre").stock_quantity, undefined);
  assert.equal(validate(state, [], false, new Set(), "", undefined, "piece").stock_quantity, "This product is sold in whole units");
  assert.equal(toRequest(state, [], false).stock_quantity, 2.5);
});

test("a saved fractional reorder level shows clean", () => {
  const state = toFormState({ ...variant, reorder_level: 0.30000000000000004 } as ProductVariant);
  assert.equal(state.reorder_level, "0.3");
});
