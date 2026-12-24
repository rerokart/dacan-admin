// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  LABEL_SIZES,
  DEFAULT_LABEL_SETTINGS,
  labelLines,
  expandLabels,
  chunk,
  pageCss,
  MAX_COPIES,
  clampCopies,
  withLabelDefaults,
} from "./labelLayout";
import type { LabelFields, LabelSize } from "@/services/labels.service";

const money = (n: number) => `₹${n}`;
const base = {
  name: "Door Lock 4 Lever Brass Finish",
  shortName: null,
  optionText: "Brass / 50 mm",
  sku: "RK-00012-1",
  price: 1180,
  mrp: 1416,
};

test("sizes: two rolls and an A4 sheet of 24", () => {
  assert.deepEqual(Object.keys(LABEL_SIZES).sort(), ["38x25", "50x25", "a4_24"]);
  assert.equal(LABEL_SIZES["50x25"].widthMm, 50);
  assert.equal(LABEL_SIZES["50x25"].heightMm, 25);
  assert.equal(LABEL_SIZES["38x25"].widthMm, 38);
  const a4 = LABEL_SIZES.a4_24;
  assert.equal(a4.widthMm, 70);
  assert.equal(a4.heightMm, 37);
  assert.equal((a4.sheet?.columns ?? 0) * (a4.sheet?.rows ?? 0), 24);
});

test("defaults match the API contract", () => {
  assert.deepEqual(DEFAULT_LABEL_SETTINGS, {
    label_size: "50x25",
    label_fields: { store_name: false, product_name: true, options: true, price: false, mrp: true, sku: false },
    label_store_name: null,
  });
});

test("default fields: name, options and MRP only", () => {
  const lines = labelLines(base, DEFAULT_LABEL_SETTINGS.label_fields, null, money);
  assert.deepEqual(lines, {
    storeName: null,
    name: "Door Lock 4 Lever Brass Finish",
    options: "Brass / 50 mm",
    price: null,
    mrp: "MRP ₹1416 incl. of all taxes",
    sku: null,
  });
});

test("every field on; short name wins over the name", () => {
  const all = { store_name: true, product_name: true, options: true, price: true, mrp: true, sku: true };
  const lines = labelLines({ ...base, shortName: "Door Lock 4L" }, all, "  Rerokart  ", money);
  assert.deepEqual(lines, {
    storeName: "Rerokart",
    name: "Door Lock 4L",
    options: "Brass / 50 mm",
    price: "₹1180",
    mrp: "MRP ₹1416 incl. of all taxes",
    sku: "RK-00012-1",
  });
});

test("missing values leave their line out", () => {
  const all = { store_name: true, product_name: true, options: true, price: true, mrp: true, sku: true };
  const lines = labelLines({ ...base, optionText: "", mrp: null, price: null }, all, "  ", money);
  assert.equal(lines.storeName, null);
  assert.equal(lines.options, null);
  assert.equal(lines.mrp, null);
  assert.equal(lines.price, null);
});

test("copies: clamp to whole numbers from 0 to the maximum", () => {
  assert.equal(clampCopies("3"), 3);
  assert.equal(clampCopies(""), 0);
  assert.equal(clampCopies("-2"), 0);
  assert.equal(clampCopies("2.7"), 2);
  assert.equal(clampCopies("abc"), 0);
  assert.equal(clampCopies(String(MAX_COPIES + 50)), MAX_COPIES);
});

test("expand repeats each label by its copies, in order", () => {
  const out = expandLabels([
    { item: "a", copies: 2 },
    { item: "b", copies: 0 },
    { item: "c", copies: 1 },
  ]);
  assert.deepEqual(out, ["a", "a", "c"]);
});

test("chunk splits into pages", () => {
  assert.deepEqual(chunk([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.deepEqual(chunk([], 24), []);
});

test("page CSS: label size for rolls, A4 for the sheet", () => {
  assert.match(pageCss("50x25"), /size:\s*50mm 25mm/);
  assert.match(pageCss("38x25"), /size:\s*38mm 25mm/);
  assert.match(pageCss("a4_24"), /size:\s*A4/);
  assert.match(pageCss("50x25"), /margin:\s*0/);
});

test("withLabelDefaults fills what is missing", () => {
  assert.deepEqual(withLabelDefaults(null), DEFAULT_LABEL_SETTINGS);
  const s = withLabelDefaults({ label_size: "a4_24", label_fields: { sku: true } as unknown as LabelFields, label_store_name: "Rerokart" });
  assert.equal(s.label_size, "a4_24");
  assert.equal(s.label_fields.sku, true);
  assert.equal(s.label_fields.mrp, true);
  assert.equal(s.label_store_name, "Rerokart");
  assert.equal(withLabelDefaults({ label_size: "bogus" as LabelSize }).label_size, "50x25");
});

test("label settings are readable with products.view (Print labels), like the server's GET settings/labels", async () => {
  const { LABEL_READ_PERMISSIONS } = await import("./labelLayout");
  const canWith = (perms: string[]) => (keys: string[]) => keys.some((k) => perms.includes(k));
  assert.equal(canWith(["products.view"])(LABEL_READ_PERMISSIONS), true);
  assert.equal(canWith(["settings.view"])(LABEL_READ_PERMISSIONS), true);
  assert.equal(canWith(["orders.view"])(LABEL_READ_PERMISSIONS), false);
});
