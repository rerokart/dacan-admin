// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { POSProduct } from "@/services/pos.service";
import {
  chipDisabled,
  enterAction,
  firstActive,
  moveActive,
  navRows,
  rowDisabled,
  scanBoxEnter,
  SEARCH_DEBOUNCE_MS,
  searchListState,
} from "./searchNav";

const variant = (id: string, stock: number) => ({
  id,
  variant_name: id,
  variant_type: "Size",
  sku: id,
  price: 80,
  stock_quantity: stock,
});
const product = (over: Partial<POSProduct>): POSProduct => ({
  id: "p1",
  name: "Hinge",
  sku: "HNG-1",
  price: 120,
  stock_quantity: 5,
  has_variants: false,
  variants: [],
  ...over,
});

// ── rows and chips ─────────────────────────────────────────────────────────

test("a product without options is disabled only when it is out of stock", () => {
  assert.equal(rowDisabled(product({})), false);
  assert.equal(rowDisabled(product({ stock_quantity: 0 })), true);
  assert.equal(rowDisabled(product({ stock_quantity: 0.25 })), false);
});

test("a product with options is disabled only when every variant is out of stock", () => {
  const some = product({ has_variants: true, stock_quantity: 0, variants: [variant("a", 0), variant("b", 3)] });
  const none = product({ has_variants: true, stock_quantity: 9, variants: [variant("a", 0), variant("b", 0)] });
  assert.equal(rowDisabled(some), false);
  assert.equal(rowDisabled(none), true);
});

test("has_variants with no variant listed reads as a plain product (as scanPick does)", () => {
  assert.equal(rowDisabled(product({ has_variants: true, variants: [] })), false);
  assert.deepEqual(navRows([product({ has_variants: true, variants: [] })]), [{ disabled: false, chips: null }]);
});

test("a chip is disabled on its own stock only (never the product's)", () => {
  const p = product({ has_variants: true, stock_quantity: 9, variants: [variant("a", 0), variant("b", 2)] });
  assert.equal(chipDisabled(p, p.variants![0]), true);
  assert.equal(chipDisabled(p, p.variants![1]), false);
});

test("navRows lists each row's disabled flag and its chips' flags", () => {
  const rows = navRows([
    product({ id: "p1" }),
    product({ id: "p2", stock_quantity: 0 }),
    product({ id: "p3", has_variants: true, variants: [variant("a", 1), variant("b", 0)] }),
  ]);
  assert.deepEqual(rows, [
    { disabled: false, chips: null },
    { disabled: true, chips: null },
    { disabled: false, chips: [false, true] },
  ]);
});

// ── moving the active row or chip ──────────────────────────────────────────

test("the first sellable row is active when results arrive", () => {
  assert.equal(firstActive([true, false, false]), 1);
  assert.equal(firstActive([false, true]), 0);
});

test("no active row when every row is disabled (or there are none)", () => {
  assert.equal(firstActive([true, true]), -1);
  assert.equal(firstActive([]), -1);
  assert.equal(moveActive([true, true], -1, 1), -1);
  assert.equal(moveActive([true, true], -1, -1), -1);
});

test("down and up skip disabled rows", () => {
  const disabled = [false, true, true, false, false];
  assert.equal(moveActive(disabled, 0, 1), 3);
  assert.equal(moveActive(disabled, 3, -1), 0);
  assert.equal(moveActive(disabled, 3, 1), 4);
});

test("moves stop at the ends (no wrap)", () => {
  const disabled = [false, false, true];
  assert.equal(moveActive(disabled, 1, 1), 1, "the last sellable row stays (a disabled row after it is skipped)");
  assert.equal(moveActive(disabled, 0, -1), 0);
});

test("with no active row, down goes to the first sellable row and up stays", () => {
  assert.equal(moveActive([true, false, false], -1, 1), 1);
  assert.equal(moveActive([true, false, false], -1, -1), -1);
});

test("chip moves left and right skip out-of-stock chips", () => {
  const chips = [false, true, false, true];
  assert.equal(moveActive(chips, 0, 1), 2);
  assert.equal(moveActive(chips, 2, -1), 0);
  assert.equal(moveActive(chips, 2, 1), 2, "the last in-stock chip stays");
  assert.equal(firstActive([true, true, false]), 2);
});

// ── what Enter does ───────────────────────────────────────────────────────

test("Enter on a plain product row adds it", () => {
  assert.deepEqual(enterAction({ disabled: false, chips: null }, false, -1), { kind: "add" });
});

test("Enter on a product with options opens its chips", () => {
  assert.deepEqual(enterAction({ disabled: false, chips: [false, true] }, false, -1), { kind: "open" });
});

test("Enter on an open chip row adds the active chip", () => {
  assert.deepEqual(enterAction({ disabled: false, chips: [true, false] }, true, 1), { kind: "addChip", chip: 1 });
});

test("Enter does nothing on a disabled row, a disabled chip or no chip", () => {
  assert.deepEqual(enterAction({ disabled: true, chips: null }, false, -1), { kind: "none" });
  assert.deepEqual(enterAction({ disabled: true, chips: [true, true] }, false, -1), { kind: "none" });
  assert.deepEqual(enterAction({ disabled: false, chips: [true, false] }, true, 0), { kind: "none" });
  assert.deepEqual(enterAction({ disabled: true, chips: [true, true] }, true, -1), { kind: "none" });
  assert.deepEqual(enterAction(undefined, false, -1), { kind: "none" });
});

// ── Enter in the scan box: scan or the list ─────────────────────────────────

test("a scannable code scans first, even with the list open", () => {
  assert.equal(scanBoxEnter("8901234567890", true, false), "scan");
  assert.equal(scanBoxEnter(" HNG-004 ", true, false), "scan");
  assert.equal(scanBoxEnter("12345678", false, false), "scan");
});

test("plain words go to the list when it is open, else nothing", () => {
  assert.equal(scanBoxEnter("hinge", true, false), "list");
  assert.equal(scanBoxEnter("hinge", false, false), "none");
  assert.equal(scanBoxEnter("", false, false), "none");
});

test("after the arrows picked a row, Enter takes the list even for a code-like text", () => {
  assert.equal(scanBoxEnter("M8X20", true, true), "list");
  assert.equal(scanBoxEnter("M8X20", true, false), "scan");
  assert.equal(scanBoxEnter("M8X20", false, true), "scan", "a closed list never takes Enter");
});


// QA 2026-12-24 ISSUE-004: the product search ran on every key press (12 requests for one word).
test("the search waits 250 ms after the last key", () => {
  assert.equal(SEARCH_DEBOUNCE_MS, 250);
});

test("results for older text than the box shows are stale and the list reads as searching", () => {
  assert.deepEqual(
    searchListState({ typed: "hinge", queried: "hin", hasChoice: false, isPlaceholderData: false, isFetching: false }),
    { stale: true, searching: true },
  );
});

test("results for the typed text are live once they arrive", () => {
  assert.deepEqual(
    searchListState({ typed: "hinge", queried: "hinge", hasChoice: false, isPlaceholderData: false, isFetching: false }),
    { stale: false, searching: false },
  );
  assert.deepEqual(
    searchListState({ typed: "hinge", queried: "hinge", hasChoice: false, isPlaceholderData: true, isFetching: true }),
    { stale: true, searching: true },
  );
});

test("fewer than 2 characters never reads as searching", () => {
  assert.deepEqual(
    searchListState({ typed: "h", queried: "", hasChoice: false, isPlaceholderData: false, isFetching: false }),
    { stale: true, searching: false },
  );
});

test("a chosen product (scan or quick tile) is never stale", () => {
  assert.deepEqual(
    searchListState({ typed: "", queried: "hin", hasChoice: true, isPlaceholderData: true, isFetching: true }),
    { stale: false, searching: false },
  );
});
