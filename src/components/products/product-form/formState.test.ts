import { test } from "node:test";
import assert from "node:assert/strict";
import type { Product } from "@/services/product.service";
import { PRICING_KEYS, sameValue, toFormState, toPayload } from "./formState";
import { validate } from "./validate";

const HIDDEN_KEYS = [
  "pack_size",
  "weight_g",
  "package_length_mm",
  "package_width_mm",
  "package_height_mm",
  "package_weight_g",
];

const product = {
  id: "p1",
  sku: "PRD-000001",
  name: "Door handle",
  slug: "door-handle",
  short_description: "",
  description: "",
  category_id: "locks",
  status: "draft",
  default_variant_id: "v1",
  variants: [
    {
      id: "v1",
      product_id: "p1",
      sku: "PRD-000001",
      price: 100,
      stock_quantity: 3,
      display_order: 0,
      is_active: true,
      is_default: true,
      barcode: "2000000000015",
      pack_size: 4,
      weight_g: 250,
      package_length_mm: 10,
    },
  ],
  base_price: 100,
  has_variants: false,
  stock_quantity: 3,
  low_stock_threshold: 10,
  is_active: false,
  average_rating: 0,
  total_reviews: 0,
  created_at: "",
  updated_at: "",
} as unknown as Product;

test("pack size, weight and package fields are never sent (create or edit)", () => {
  for (const state of [toFormState(undefined), toFormState(product)]) {
    const payload = toPayload(state, true, true) as Record<string, unknown>;
    for (const key of HIDDEN_KEYS) assert.equal(key in payload, false, `${key} sent`);
    assert.equal(payload.barcode, state.barcode.trim() || null);
  }
});

test("the form no longer holds the hidden fields", () => {
  const state = toFormState(product) as unknown as Record<string, unknown>;
  for (const key of HIDDEN_KEYS) assert.equal(key in state, false, `${key} in form state`);
  for (const key of HIDDEN_KEYS) assert.equal((PRICING_KEYS as readonly string[]).includes(key), false);
});

test("story video: sent as the clean YouTube link, blank as null", () => {
  const base = toFormState(undefined);
  assert.equal(toPayload({ ...base, story_video_url: "" }, true, false).story_video_url, null);
  assert.equal(
    toPayload({ ...base, story_video_url: " youtu.be/dQw4w9WgXcQ?si=x " }, true, false).story_video_url,
    "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
  );
  const saved = toFormState({ ...product, story_video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
  assert.equal(saved.story_video_url, "https://www.youtube.com/watch?v=dQw4w9WgXcQ");
});

test("story video: a link that isn't YouTube is a Content tab error", () => {
  const base = toFormState(undefined);
  assert.deepEqual(validate({ ...base, name: "X", category_id: "c", story_video_url: "https://vimeo.com/1" }, true, true).story_video_url, {
    tab: "content",
    message: "Paste a YouTube link",
  });
  assert.equal(validate({ ...base, name: "X", category_id: "c", story_video_url: "" }, true, true).story_video_url, undefined);
});

test("barcode: clearing a saved barcode on edit is a Pricing tab error; blank on create is fine", () => {
  const saved = toFormState({ ...product, variants: [{ ...product.variants![0], barcode: "2000000000015" }] } as Product);
  assert.equal(saved.barcode, "2000000000015");
  assert.deepEqual(validate({ ...saved, barcode: "  " }, true, false, product.sku, saved).barcode, {
    tab: "pricing",
    message: "Every variant needs a barcode",
  });
  assert.equal(validate(saved, true, false, product.sku, saved).barcode, undefined);
  const base = toFormState(undefined);
  assert.equal(validate({ ...base, name: "X", category_id: "c" }, true, true).barcode, undefined);
});

// Decimal stock (POS billing, Task 27): loose units take up to 3 decimals.
const ready = (overrides: Partial<ReturnType<typeof toFormState>>) => ({
  ...toFormState(undefined),
  name: "Copper wire",
  category_id: "c",
  ...overrides,
});

test("initial stock and reorder level follow the unit", () => {
  const metre = validate(ready({ unit_of_measure: "metre", stock_quantity: "12.5", low_stock_threshold: "2.25" }), true, true);
  assert.equal(metre.stock_quantity, undefined);
  assert.equal(metre.low_stock_threshold, undefined);

  const piece = validate(ready({ unit_of_measure: "piece", stock_quantity: "12.5", low_stock_threshold: "2.25" }), true, true);
  assert.deepEqual(piece.stock_quantity, { tab: "pricing", message: "This product is sold in whole units" });
  assert.deepEqual(piece.low_stock_threshold, { tab: "pricing", message: "This product is sold in whole units" });

  const tooFine = validate(ready({ unit_of_measure: "metre", stock_quantity: "1.2345" }), true, true);
  assert.deepEqual(tooFine.stock_quantity, { tab: "pricing", message: "Enter up to 3 decimal places" });

  // Blank and 0 are still fine (0 stock, level 0).
  const blank = validate(ready({ unit_of_measure: "metre", stock_quantity: "", low_stock_threshold: "0" }), true, true);
  assert.equal(blank.stock_quantity, undefined);
  assert.equal(blank.low_stock_threshold, undefined);
});

test("min, max and step stay whole", () => {
  const errors = validate(ready({ unit_of_measure: "metre", order_qty_step: "1.5" }), true, true);
  assert.deepEqual(errors.quantity, { tab: "limits", message: "Quantities must be whole numbers, 1 or more" });
});

test("server floats show clean", () => {
  const floaty = {
    ...product,
    unit_of_measure: "metre",
    low_stock_threshold: 2.675000000000001,
    variants: [{ ...product.variants![0], stock_quantity: 0.30000000000000004 }],
  } as Product;
  const state = toFormState(floaty);
  assert.equal(state.stock_quantity, "0.3");
  assert.equal(state.low_stock_threshold, "2.675");
});

test("payload sends decimals as numbers", () => {
  const payload = toPayload(ready({ unit_of_measure: "metre", low_stock_threshold: "2.5" }), true, false);
  assert.equal(payload.low_stock_threshold, 2.5);
});

test("a new product is returnable", () => {
  const payload = toPayload(toFormState(), true, false) as Record<string, unknown>;
  assert.equal(payload.is_returnable, true);
  assert.equal(toFormState().is_returnable, true);
});

test("the saved flag is read", () => {
  assert.equal(toFormState({ ...product, is_returnable: false } as Product).is_returnable, false);
  assert.equal(toFormState({ ...product, is_returnable: true } as Product).is_returnable, true);
  // An answer without the key (older server) reads as returnable, like the column default.
  assert.equal(toFormState(product).is_returnable, true);
});

test("edit sends the flag only when changed", () => {
  // The same diff ProductForm makes: payload of the edited state against the saved one.
  const diff = (saved: ReturnType<typeof toFormState>, edited: ReturnType<typeof toFormState>) => {
    const before = toPayload(saved, true, false) as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(toPayload(edited, true, false)).filter(([key, value]) => !sameValue(value, before[key]))
    );
  };
  const saved = toFormState(product);
  assert.equal("is_returnable" in diff(saved, { ...saved }), false);
  assert.deepEqual(diff(saved, { ...saved, is_returnable: false }), { is_returnable: false });
  const savedOff = toFormState({ ...product, is_returnable: false } as Product);
  assert.deepEqual(diff(savedOff, { ...savedOff, is_returnable: true }), { is_returnable: true });
});

test("hardware rows follow the catalogue order, whatever order they were typed in", () => {
  const state = {
    ...toFormState(undefined),
    hardware: {
      c_thread_pitch: { value: "1.50", unit: "mm" },
      material: { value: "Brass", unit: "" },
      zeta_unknown: { value: "x", unit: "" },
      length: { value: " ", unit: "mm" },
      hole_count: { value: "4", unit: "" },
    },
  };
  const order = ["material", "length", "c_thread_pitch", "hole_count"];
  const rows = (toPayload(state, false, false, order).specifications ?? []) as unknown as Record<string, unknown>[];
  assert.deepEqual(
    rows.map((r) => [r.field_key, r.value, r.unit, r.display_order]),
    [
      ["material", "Brass", null, 0],
      ["c_thread_pitch", "1.5", "mm", 1],
      ["hole_count", "4", null, 2],
      ["zeta_unknown", "x", null, 3],
    ]
  );
});
