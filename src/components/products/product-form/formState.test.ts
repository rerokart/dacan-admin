import { test } from "node:test";
import assert from "node:assert/strict";
import type { Product } from "@/services/product.service";
import type { SpecField } from "@/services/specFields.service";
import { PRICING_KEYS, moveUnknownFields, sameValue, toFormState, toPayload } from "./formState";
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

// Custom specification fields (Task 9)
const specProduct = {
  ...product,
  specifications: [
    { id: "s1", product_id: "p1", group_name: "Material and finish", name: "Material", value: "Brass", unit: null, display_order: 0, field_key: "material" },
    { id: "s2", product_id: "p1", group_name: "Fasteners", name: "Thread type", value: "M5", unit: null, display_order: 1, field_key: "c_thread_type" },
    { id: "s3", product_id: "p1", group_name: "Old group", name: "Retired", value: "12", unit: "mm", display_order: 2, field_key: "c_retired" },
    { id: "s4", product_id: "p1", group_name: "Extra", name: "Finish note", value: "Matte", unit: null, display_order: 3, field_key: null },
  ],
} as unknown as Product;

test("a loaded hardware row keeps its saved name and group", () => {
  const state = toFormState(specProduct);
  assert.deepEqual(state.hardware.c_retired, { value: "12", unit: "mm", name: "Retired", group: "Old group" });
});

test("rows of a field the catalogue doesn't know become free rows; known fields stay", () => {
  const state = toFormState(specProduct);
  const moved = moveUnknownFields(state, ["material", "c_thread_type"]);
  assert.deepEqual(Object.keys(moved.hardware).sort(), ["c_thread_type", "material"]);
  assert.deepEqual(moved.specifications, [
    { group_name: "Extra", name: "Finish note", value: "Matte", unit: "" },
    { group_name: "Old group", name: "Retired", value: "12", unit: "mm" },
  ]);
  // Saved without a field key, so nothing is lost on save.
  const rows = (toPayload(moved, false, false, ["material", "c_thread_type"]).specifications ?? []) as unknown as Record<string, unknown>[];
  assert.deepEqual(
    rows.map((r) => [r.field_key ?? null, r.name, r.value]),
    [
      ["material", "material", "Brass"],
      ["c_thread_type", "c_thread_type", "M5"],
      [null, "Finish note", "Matte"],
      [null, "Retired", "12"],
    ]
  );
});

test("no catalogue, or nothing unknown: the same state comes back", () => {
  const state = toFormState(specProduct);
  assert.equal(moveUnknownFields(state, []), state);
  assert.equal(moveUnknownFields(state, ["material", "c_thread_type", "c_retired"]), state);
});

test("a moved row without a saved name keeps its key as the name", () => {
  const state = { ...toFormState(undefined), hardware: { c_gone: { value: "4", unit: "" } } };
  assert.deepEqual(moveUnknownFields(state, ["material"]).specifications, [
    { group_name: "", name: "c_gone", value: "4", unit: "" },
  ]);
});

test("moving the same unknown row on both sides of the edit diff sends no specification change", () => {
  const known = ["material", "c_thread_type"];
  const saved = moveUnknownFields(toFormState(specProduct), known);
  const edited = moveUnknownFields(toFormState(specProduct), known);
  assert.equal(sameValue(toPayload(saved, false, false, known).specifications, toPayload(edited, false, false, known).specifications), true);
});

const specField = (over: Partial<SpecField>): SpecField => ({
  key: "x",
  label: "X",
  kind: "list",
  group: "Fasteners",
  units: [],
  builtin: false,
  is_active: true,
  family: null,
  ...over,
});

test("hardware checks use the field's label and type from the catalogue", () => {
  const fields = [
    specField({ key: "c_pieces", label: "Pieces per pack", kind: "count" }),
    specField({ key: "c_pitch", label: "Thread pitch", kind: "measure", units: ["mm"], family: "length" }),
    specField({ key: "c_thread", label: "Thread type", kind: "list" }),
  ];
  const errors = validate(
    ready({
      hardware: {
        c_pieces: { value: "2.5", unit: "" },
        c_pitch: { value: "0", unit: "" },
        c_thread: { value: "M5", unit: "" },
      },
    }),
    true,
    true,
    "",
    undefined,
    fields
  );
  assert.deepEqual(errors["hw-c_pieces"], { tab: "specs", message: "Pieces per pack: a whole number from 0 to 10000" });
  assert.deepEqual(errors["hw-c_pitch"], {
    tab: "specs",
    message: "Thread pitch: enter a number above 0 and up to 100000, such as 12.5",
  });
  assert.equal(errors["hw-c_thread"], undefined);
});

test("a hidden field is still checked; good values pass", () => {
  const fields = [specField({ key: "c_pieces", label: "Pieces per pack", kind: "count", is_active: false })];
  const bad = validate(ready({ hardware: { c_pieces: { value: "x", unit: "" } } }), true, true, "", undefined, fields);
  assert.equal(bad["hw-c_pieces"]?.message, "Pieces per pack: a whole number from 0 to 10000");
  const good = validate(ready({ hardware: { c_pieces: { value: "12", unit: "" } } }), true, true, "", undefined, fields);
  assert.equal(good["hw-c_pieces"], undefined);
});

test("without the catalogue only an amount with a unit is checked", () => {
  const errors = validate(
    ready({
      hardware: {
        length: { value: "-1", unit: "mm" },
        hole_count: { value: "2.5", unit: "" },
        material: { value: "Brass", unit: "" },
      },
    }),
    true,
    true
  );
  assert.equal(errors["hw-length"]?.message, "Length: enter a number above 0 and up to 100000, such as 12.5");
  assert.equal(errors["hw-hole_count"], undefined);
  assert.equal(errors["hw-material"], undefined);
});
