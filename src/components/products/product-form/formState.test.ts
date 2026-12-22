import { test } from "node:test";
import assert from "node:assert/strict";
import type { Product } from "@/services/product.service";
import { PRICING_KEYS, toFormState, toPayload } from "./formState";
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
