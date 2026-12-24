// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { POSProduct } from "@/services/pos.service";
import {
  MAX_PINS,
  QUICK_PINS_KEY,
  addPin,
  isPinned,
  parsePins,
  pinFor,
  pinKey,
  pinLabel,
  splitPinLabel,
  pinTapResult,
  quickItemsVisible,
  quickPanelHeight,
  readPins,
  removePin,
  togglePin,
  writePins,
  type QuickPin,
} from "./quickPins";

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.has(key) ? (this.data.get(key) as string) : null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

/** A storage that throws on every call (private mode, blocked cookies). */
const blocked = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
  removeItem: () => {
    throw new Error("blocked");
  },
};

const pin = (productId: string, variantId: string | null = null, extra: Partial<QuickPin> = {}): QuickPin => ({
  productId,
  variantId,
  label: `Item ${productId}`,
  sku: `PRD-${productId}`,
  unit: null,
  ...extra,
});

const product = (over: Partial<POSProduct> = {}): POSProduct => ({
  id: "p1",
  name: "Hinge 4 inch SS",
  sku: "PRD-000001",
  price: 120,
  stock_quantity: 10,
  unit_of_measure: "piece",
  has_variants: false,
  variants: [],
  ...over,
});

const withVariants = (stocks: number[]): POSProduct =>
  product({
    id: "p2",
    name: "Door hinge",
    sku: "PRD-000002",
    has_variants: true,
    variants: stocks.map((stock, i) => ({
      id: `v${i + 1}`,
      variant_name: `${i + 3} inch`,
      variant_type: "Size",
      sku: `PRD-000002-${i + 1}`,
      price: 80 + i * 30,
      stock_quantity: stock,
      unit_of_measure: "piece",
    })),
  });

// ---- read and write ----

test("the storage key is rk_pos_quick_items", () => {
  assert.equal(QUICK_PINS_KEY, "rk_pos_quick_items");
});

test("parsePins: bad JSON, nothing stored or a non-list gives an empty list", () => {
  assert.deepEqual(parsePins(null), []);
  assert.deepEqual(parsePins(""), []);
  assert.deepEqual(parsePins("{not json"), []);
  assert.deepEqual(parsePins('{"productId":"p1"}'), []);
  assert.deepEqual(parsePins("42"), []);
  assert.deepEqual(parsePins("null"), []);
});

test("parsePins: entries of the wrong shape are dropped, good ones kept", () => {
  const good = pin("p1");
  const raw = JSON.stringify([
    good,
    { productId: "", variantId: null, label: "x", sku: "s", unit: null },
    { productId: "p2", variantId: 5, label: "x", sku: "s", unit: null },
    { productId: "p3", variantId: null, label: 7, sku: "s", unit: null },
    { productId: "p4", variantId: null, label: "x" },
    "p5",
    null,
  ]);
  assert.deepEqual(parsePins(raw), [good]);
});

test("parsePins: a missing unit reads as null, duplicates and anything past 12 are dropped", () => {
  const raw = JSON.stringify([
    { productId: "p1", variantId: null, label: "A", sku: "S1" },
    { productId: "p1", variantId: null, label: "A again", sku: "S1", unit: null },
    ...Array.from({ length: 14 }, (_, i) => pin(`q${i}`)),
  ]);
  const pins = parsePins(raw);
  assert.equal(pins.length, MAX_PINS);
  assert.deepEqual(pins[0], { productId: "p1", variantId: null, label: "A", sku: "S1", unit: null });
  assert.equal(pins.filter((p) => p.productId === "p1").length, 1);
});

test("parsePins: a stored label longer than 40 characters is cut", () => {
  const raw = JSON.stringify([pin("p1", null, { label: "x".repeat(60) })]);
  assert.equal(parsePins(raw)[0].label.length, 40);
});

test("readPins / writePins round trip through the storage", () => {
  const store = new MemoryStorage();
  writePins([pin("p1"), pin("p2", "v1")], store);
  assert.deepEqual(readPins(store), [pin("p1"), pin("p2", "v1")]);
  assert.ok(store.data.has(QUICK_PINS_KEY));
});

test("a blocked storage never throws: read gives empty, write does nothing", () => {
  assert.deepEqual(readPins(blocked), []);
  assert.doesNotThrow(() => writePins([pin("p1")], blocked));
  assert.deepEqual(readPins(null), []);
  assert.doesNotThrow(() => writePins([pin("p1")], null));
});

// ---- add, remove, is-pinned ----

test("addPin: adds at the end", () => {
  const result = addPin([pin("p1")], pin("p2"));
  assert.equal(result.outcome, "added");
  assert.deepEqual(
    result.pins.map((p) => p.productId),
    ["p1", "p2"]
  );
});

test("addPin: the same product and variant is not added twice", () => {
  const pins = [pin("p1"), pin("p2", "v1")];
  const again = addPin(pins, pin("p1", null, { label: "Other" }));
  assert.equal(again.outcome, "exists");
  assert.equal(again.pins, pins);
  assert.equal(addPin(pins, pin("p2", "v1")).outcome, "exists");
  // Another variant of the same product, or the product itself, is a different pin.
  assert.equal(addPin(pins, pin("p2", "v2")).outcome, "added");
  assert.equal(addPin(pins, pin("p2")).outcome, "added");
});

test("addPin: the 13th pin answers full and changes nothing", () => {
  const twelve = Array.from({ length: MAX_PINS }, (_, i) => pin(`p${i}`));
  assert.equal(MAX_PINS, 12);
  const result = addPin(twelve, pin("p99"));
  assert.equal(result.outcome, "full");
  assert.equal(result.pins, twelve);
});

test("removePin: removes only that product and variant", () => {
  const pins = [pin("p1"), pin("p2", "v1"), pin("p2", "v2")];
  assert.deepEqual(
    removePin(pins, "p2", "v1").map((p) => `${p.productId}/${p.variantId}`),
    ["p1/null", "p2/v2"]
  );
  assert.deepEqual(
    removePin(pins, "p1", null).map((p) => p.productId),
    ["p2", "p2"]
  );
  // Not pinned: the same list back.
  assert.equal(removePin(pins, "p9", null), pins);
});

test("isPinned: with and without a variant", () => {
  const pins = [pin("p1"), pin("p2", "v1")];
  assert.equal(isPinned(pins, "p1", null), true);
  assert.equal(isPinned(pins, "p1"), true);
  assert.equal(isPinned(pins, "p1", "v1"), false);
  assert.equal(isPinned(pins, "p2", "v1"), true);
  assert.equal(isPinned(pins, "p2", "v2"), false);
  // The product-level pin is not the variant's.
  assert.equal(isPinned(pins, "p2", null), false);
  assert.equal(isPinned([], "p1"), false);
});

test("splitPinLabel: a size pin's label as name and size; other labels stay whole", () => {
  assert.deepEqual(splitPinLabel(pin("p1", "v1", { label: "Polycab FR House Wire… (1.5 sq mm / Red)" })), {
    name: "Polycab FR House Wire…",
    variant: "1.5 sq mm / Red",
  });
  assert.deepEqual(splitPinLabel(pin("p1", null, { label: "Hinge (Pair)" })), { name: "Hinge (Pair)", variant: null });
  // A size label cut in the middle of the size has no closing bracket: whole.
  assert.deepEqual(splitPinLabel(pin("p1", "v1", { label: "Hinge (4 inch…" })), { name: "Hinge (4 inch…", variant: null });
});

test("pinKey: one key per product and size", () => {
  assert.equal(pinKey(pin("p1")), "p1:");
  assert.equal(pinKey(pin("p1", "v1")), "p1:v1");
});

test("togglePin: pins, then unpins; full when 12 are pinned", () => {
  const on = togglePin([], pin("p1"));
  assert.equal(on.outcome, "added");
  const off = togglePin(on.pins, pin("p1"));
  assert.equal(off.outcome, "removed");
  assert.deepEqual(off.pins, []);
  const twelve = Array.from({ length: MAX_PINS }, (_, i) => pin(`p${i}`));
  assert.equal(togglePin(twelve, pin("p99")).outcome, "full");
  assert.equal(togglePin(twelve, pin("p3")).outcome, "removed");
});

// ---- labels and pins from search items ----

test("pinLabel: name plus the variant name, cut to 40 characters", () => {
  assert.equal(pinLabel("Hinge"), "Hinge");
  assert.equal(pinLabel("Hinge", "4 inch"), "Hinge (4 inch)");
  assert.equal(pinLabel("x".repeat(50)), `${"x".repeat(39)}…`);
  // A long name gives way first, so the size (what tells two tiles apart) stays whole.
  const long = pinLabel("Polycab FR House Wire 90 m coil", "1.5 sq mm / Red");
  assert.ok(long.length <= 40);
  assert.equal(long, "Polycab FR House Wire… (1.5 sq mm / Red)");
  // A very long variant name: the whole label is cut.
  const both = pinLabel("Polycab FR House Wire", "1.5 sq mm / Red / Fire retardant / 90 m");
  assert.ok(both.length <= 40 && both.startsWith("Polycab FR House Wire (1.5 sq mm"));
  assert.ok(both.endsWith("…"));
  assert.equal(pinLabel("  Trimmed  "), "Trimmed");
});

test("pinFor: a product, and a variant with the product's SKU and unit", () => {
  assert.deepEqual(pinFor(product({ unit_of_measure: "metre" })), {
    productId: "p1",
    variantId: null,
    label: "Hinge 4 inch SS",
    sku: "PRD-000001",
    unit: "metre",
  });
  const item = withVariants([5, 0]);
  assert.deepEqual(pinFor(item, item.variants![1]), {
    productId: "p2",
    variantId: "v2",
    label: "Door hinge (4 inch)",
    sku: "PRD-000002",
    unit: "piece",
  });
  assert.equal(pinFor(product({ unit_of_measure: undefined })).unit, null);
});

// ---- what a tap does ----

test("pinTapResult: a product without options in stock is added", () => {
  const item = product();
  assert.deepEqual(pinTapResult(pin("p1"), [product({ id: "x" }), item]), { kind: "add", product: item });
});

test("pinTapResult: a pinned variant in stock is added with its id", () => {
  const item = withVariants([5, 3]);
  assert.deepEqual(pinTapResult(pin("p2", "v2"), [item]), { kind: "add", product: item, variantId: "v2" });
});

test("pinTapResult: missing product or variant means no longer sold", () => {
  assert.deepEqual(pinTapResult(pin("p1"), []), { kind: "gone" });
  assert.deepEqual(pinTapResult(pin("p2", "v9"), [withVariants([5])]), { kind: "gone" });
});

test("pinTapResult: out of stock names the product (and the variant)", () => {
  assert.deepEqual(pinTapResult(pin("p1"), [product({ stock_quantity: 0 })]), {
    kind: "out",
    name: "Hinge 4 inch SS",
  });
  assert.deepEqual(pinTapResult(pin("p2", "v1"), [withVariants([0, 4])]), { kind: "out", name: "Door hinge (3 inch)" });
});

test("pinTapResult: a loose item with less than 1 left is still added", () => {
  const item = product({ unit_of_measure: "metre", stock_quantity: 0.5 });
  assert.equal(pinTapResult(pin("p1"), [item]).kind, "add");
});

test("pinTapResult: a product-level pin on a product with options opens its chips", () => {
  const item = withVariants([0, 2]);
  assert.deepEqual(pinTapResult(pin("p2"), [item]), { kind: "choose", product: item });
  assert.deepEqual(pinTapResult(pin("p2"), [withVariants([0, 0])]), { kind: "out", name: "Door hinge" });
});

// ---- the panel's room ----

test("quickPanelHeight: one or two rows of tiles, the hint when nothing is pinned", () => {
  // 1366 wide: the bill pane is about 866 px, six tiles to a row.
  assert.equal(quickPanelHeight({ pinCount: 0, width: 866, short: false }), 64);
  assert.equal(quickPanelHeight({ pinCount: 4, width: 866, short: false }), 84);
  assert.equal(quickPanelHeight({ pinCount: 7, width: 866, short: false }), 136);
  assert.equal(quickPanelHeight({ pinCount: 12, width: 866, short: false }), 136);
  // Short screens keep one row whatever the count.
  assert.equal(quickPanelHeight({ pinCount: 12, width: 866, short: true }), 84);
  // 1920 wide: nine to a row, so eight pins fit one row.
  assert.equal(quickPanelHeight({ pinCount: 8, width: 1284, short: false }), 84);
});

const visible = (lineCount: number, tableHeight: number, short: boolean, pinCount = 6, searchEmpty = true) =>
  quickItemsVisible({
    searchEmpty,
    pinCount,
    lineCount,
    tableHeight,
    panelHeight: quickPanelHeight({ pinCount, width: 866, short }),
  });

// Bill pane heights measured on the counter (gstack browse): 1366×657 → 493, 1366×768 → 604, 1280×633 → 469.
test("quickItemsVisible: 1366×768 in a normal window (bill pane 493 px, short: one row)", () => {
  assert.equal(visible(0, 493, true), true);
  assert.equal(visible(9, 493, true), true);
  assert.equal(visible(10, 493, true), false);
});

test("quickItemsVisible: 1366×768 full screen (bill pane 604 px, two rows)", () => {
  assert.equal(visible(10, 604, false, 12), true);
  assert.equal(visible(11, 604, false, 12), false);
});

test("quickItemsVisible: 1280×720 in a normal window (bill pane 469 px, short: one row)", () => {
  assert.equal(visible(8, 469, true), true);
  assert.equal(visible(9, 469, true), false);
});

test("quickItemsVisible: hidden while the scan box has text, or before the pane is measured", () => {
  assert.equal(visible(0, 636, false, 6, false), false);
  assert.equal(visible(0, 0, false), false);
});

test("quickItemsVisible: with no pins the hint shows while there is room", () => {
  assert.equal(visible(0, 493, true, 0), true);
  assert.equal(visible(10, 493, true, 0), false);
});
