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
