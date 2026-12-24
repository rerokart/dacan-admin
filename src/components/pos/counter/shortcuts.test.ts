// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  fieldKindOf,
  lessStep,
  posShortcut,
  shortcutMode,
  type FieldKind,
  type KeyInput,
  type ShortcutMode,
} from "./shortcuts";

/** A key press on the bill with the focus on nothing, unless the test says otherwise. */
const press = (key: string, over: Partial<KeyInput> = {}): ReturnType<typeof posShortcut> =>
  posShortcut({ key, field: "none", fieldEmpty: true, mode: "bill", ...over });

const ALL_FIELDS: FieldKind[] = [
  "scan",
  "qty",
  "phone",
  "coupon",
  "reference",
  "money",
  "buyer",
  "other-text",
  "row",
  "none",
];

test("posShortcut: F2, F3, F4, F6, F8 and F9 on the bill work from any field", () => {
  const map: [string, string][] = [
    ["F2", "newSale"],
    ["F3", "customer"],
    ["F4", "scan"],
    ["F6", "qty"],
    ["F8", "coupon"],
    ["F9", "charge"],
  ];
  for (const field of ALL_FIELDS) {
    for (const [key, action] of map) {
      assert.equal(press(key, { field, fieldEmpty: false }), action, `${key} in ${field}`);
    }
  }
});

test("posShortcut: the function keys also work while the result list is open", () => {
  assert.equal(press("F9", { mode: "dropdown", field: "scan", fieldEmpty: false }), "charge");
  assert.equal(press("F3", { mode: "dropdown", field: "scan", fieldEmpty: false }), "customer");
  assert.equal(press("F2", { mode: "dropdown", field: "scan", fieldEmpty: false }), "newSale");
});

test("posShortcut: F1, F5, F7, F10, F11 and F12 are left to the browser", () => {
  for (const key of ["F1", "F5", "F7", "F10", "F11", "F12"]) {
    assert.equal(press(key), null, key);
    assert.equal(press(key, { field: "scan" }), null, key);
  }
});

test("posShortcut: a key with ctrl, alt or meta held gives null (Ctrl+P, Cmd+F...)", () => {
  for (const mode of ["bill", "dropdown", "payment", "done"] as ShortcutMode[]) {
    for (const key of ["F2", "F3", "F9", "p", "f", "Delete", "Escape", "Enter", "c", "n", "+"]) {
      assert.equal(press(key, { mode, ctrl: true }), null, `ctrl ${key} ${mode}`);
      assert.equal(press(key, { mode, alt: true }), null, `alt ${key} ${mode}`);
      assert.equal(press(key, { mode, meta: true }), null, `meta ${key} ${mode}`);
    }
  }
});

test("posShortcut: shift alone doesn't block (shift + letter, shift + = for +)", () => {
  assert.equal(press("A", { shift: true }), "typeToScan");
  assert.equal(press("+", { shift: true, field: "row" }), "more");
});

test("posShortcut: Del removes the focused row, or the last row from an empty scan box", () => {
  assert.equal(press("Delete", { field: "row" }), "remove");
  assert.equal(press("Delete", { field: "scan", fieldEmpty: true }), "remove");
});

test("posShortcut: Del in a text field with text gives null", () => {
  for (const field of ["scan", "qty", "phone", "coupon", "buyer", "money", "reference", "other-text"] as FieldKind[]) {
    assert.equal(press("Delete", { field, fieldEmpty: false }), null, field);
  }
});

test("posShortcut: Del only from the scan box or a row (not other empty fields, not nothing)", () => {
  for (const field of ["qty", "phone", "coupon", "buyer", "other-text", "none"] as FieldKind[]) {
    assert.equal(press("Delete", { field, fieldEmpty: true }), null, field);
  }
});

test("posShortcut: Del from the empty scan box while the list shows a product's chips does nothing", () => {
  assert.equal(press("Delete", { field: "scan", fieldEmpty: true, mode: "dropdown" }), null);
  assert.equal(press("Delete", { field: "row", mode: "dropdown" }), "remove");
});

test("posShortcut: the scan box's own keys are left to the box (Enter, arrows, Esc)", () => {
  for (const mode of ["bill", "dropdown"] as ShortcutMode[]) {
    for (const key of ["Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Escape"]) {
      assert.equal(press(key, { mode, field: "scan", fieldEmpty: false }), null, `${key} ${mode}`);
    }
  }
});

test("posShortcut: Enter in a quantity box is left to the box (commit, then the scan box)", () => {
  assert.equal(press("Enter", { field: "qty", fieldEmpty: false }), null);
});

test("posShortcut: a focused bill row: arrows move, Enter goes to its quantity, + / - step", () => {
  assert.equal(press("ArrowUp", { field: "row" }), "rowUp");
  assert.equal(press("ArrowDown", { field: "row" }), "rowDown");
  assert.equal(press("Enter", { field: "row" }), "rowQty");
  assert.equal(press("+", { field: "row" }), "more");
  assert.equal(press("-", { field: "row" }), "less");
});

test("posShortcut: + / - and arrows outside a row are not taken", () => {
  for (const field of ["none", "qty", "phone", "scan"] as FieldKind[]) {
    assert.equal(press("+", { field, fieldEmpty: false }), null, field);
    assert.equal(press("-", { field, fieldEmpty: false }), null, field);
    assert.equal(press("ArrowDown", { field, fieldEmpty: false }), null, field);
  }
  assert.equal(press("Enter"), null, "Enter on a button stays a click");
});

test("posShortcut: Esc in any other field on the bill goes back to the scan box", () => {
  for (const field of ["qty", "phone", "coupon", "buyer", "money", "reference", "other-text", "row", "none"] as FieldKind[]) {
    assert.equal(press("Escape", { field, fieldEmpty: false }), "back", field);
  }
});

test("posShortcut: letters typed outside fields go to the scan box", () => {
  for (const key of ["h", "H", "z", "0", "7", "é"]) {
    assert.equal(press(key), "typeToScan", key);
  }
  assert.equal(press("h", { field: "row" }), "typeToScan", "a focused row is not a text field");
  assert.equal(press("h", { mode: "dropdown" }), "typeToScan");
});

test("posShortcut: letters in a field, and other printable keys, are not taken", () => {
  for (const field of ["scan", "qty", "phone", "coupon", "buyer", "money", "reference", "other-text"] as FieldKind[]) {
    assert.equal(press("h", { field, fieldEmpty: false }), null, field);
    assert.equal(press("4", { field, fieldEmpty: true }), null, field);
  }
  for (const key of [" ", ".", "/", "Tab", "Shift", "Backspace", "Home"]) {
    assert.equal(press(key), null, JSON.stringify(key));
  }
});

test("posShortcut: a held key repeats only the row moves and + / -", () => {
  assert.equal(press("ArrowDown", { field: "row", repeat: true }), "rowDown");
  assert.equal(press("+", { field: "row", repeat: true }), "more");
  assert.equal(press("F9", { repeat: true }), null);
  assert.equal(press("F2", { repeat: true }), null);
  assert.equal(press("Delete", { field: "row", repeat: true }), null);
  assert.equal(press("h", { repeat: true }), null);
});

test("posShortcut: payment window: C / U / K add or focus Cash / UPI / Card", () => {
  for (const field of ["money", "none"] as FieldKind[]) {
    assert.equal(press("c", { mode: "payment", field }), "payCash", field);
    assert.equal(press("U", { mode: "payment", field, shift: true }), "payUpi", field);
    assert.equal(press("k", { mode: "payment", field }), "payCard", field);
  }
});

test("posShortcut: payment window: C / U / K from the Received tick, a button, or a money box with text", () => {
  const tick = fieldKindOf(el("INPUT", { type: "checkbox" }));
  const button = fieldKindOf(el("BUTTON"));
  for (const field of [tick, button]) {
    assert.equal(press("c", { mode: "payment", field }), "payCash", field);
    assert.equal(press("k", { mode: "payment", field }), "payCard", field);
  }
  assert.equal(press("u", { mode: "payment", field: "money", fieldEmpty: false }), "payUpi");
});

test("posShortcut: payment window: a held C / U / K doesn't repeat", () => {
  for (const key of ["c", "u", "k"]) {
    assert.equal(press(key, { mode: "payment", field: "money", repeat: true }), null, key);
  }
});

test("posShortcut: payment window: N and other letters are not taken", () => {
  for (const key of ["n", "N", "a", "x", "1"]) {
    assert.equal(press(key, { mode: "payment" }), null, key);
    assert.equal(press(key, { mode: "payment", field: "money" }), null, `${key} money`);
  }
});

test("posShortcut: payment window: C / U / K in a reference box give null", () => {
  for (const key of ["c", "u", "k", "C"]) {
    assert.equal(press(key, { mode: "payment", field: "reference", fieldEmpty: false }), null, key);
    assert.equal(press(key, { mode: "payment", field: "other-text" }), null, `${key} other text`);
  }
});

test("posShortcut: payment window: Enter and Esc stay with the window, and bill keys don't fire", () => {
  for (const key of ["Enter", "Escape", "F2", "F3", "F4", "F6", "F8", "F9", "Delete", "h", "+"]) {
    assert.equal(press(key, { mode: "payment", field: "money" }), null, key);
    assert.equal(press(key, { mode: "payment" }), null, `${key} on nothing`);
  }
});

test("posShortcut: done screen: F2 or N starts a new sale; Enter stays with the print button", () => {
  assert.equal(press("F2", { mode: "done" }), "newSale");
  assert.equal(press("n", { mode: "done" }), "newSale");
  assert.equal(press("N", { mode: "done", shift: true }), "newSale");
  assert.equal(press("Enter", { mode: "done" }), null);
  for (const key of ["F3", "F4", "F9", "Escape", "Delete", "h", "c", "u", "k"]) {
    assert.equal(press(key, { mode: "done" }), null, key);
  }
});

test("posShortcut: done screen: N in a text field is typing", () => {
  assert.equal(press("n", { mode: "done", field: "other-text", fieldEmpty: false }), null);
  assert.equal(press("F2", { mode: "done", field: "other-text" }), "newSale");
});

test("posShortcut: done screen: N or F2 with the focus on a print button; a held N doesn't repeat", () => {
  const button = fieldKindOf(el("BUTTON"));
  assert.equal(press("n", { mode: "done", field: button }), "newSale");
  assert.equal(press("F2", { mode: "done", field: button }), "newSale");
  assert.equal(press("n", { mode: "done", repeat: true }), null);
  assert.equal(press("F2", { mode: "done", repeat: true }), null);
});

test("posShortcut: nothing fires while another window is open (modal mode)", () => {
  const keys = ["F2", "F3", "F4", "F6", "F8", "F9", "Delete", "Escape", "Enter", "ArrowDown", "+", "-", "h", "n", "c", "u", "k"];
  for (const field of ALL_FIELDS) {
    for (const key of keys) {
      assert.equal(press(key, { mode: "modal", field }), null, `${key} ${field}`);
    }
  }
});

test("shortcutMode: a window above the page's own makes it modal", () => {
  assert.equal(shortcutMode("bill", 0), "bill");
  assert.equal(shortcutMode("dropdown", 0), "dropdown");
  assert.equal(shortcutMode("bill", 1), "modal", "a confirm or New customer over the bill");
  assert.equal(shortcutMode("payment", 1), "payment");
  assert.equal(shortcutMode("payment", 2), "modal");
  assert.equal(shortcutMode("done", 1), "done");
  assert.equal(shortcutMode("done", 2), "modal", "Email bill over the done screen");
});

/** A small stand-in for a focused element. */
const el = (tagName: string, attrs: Record<string, string> = {}, more: { isContentEditable?: boolean } = {}) => ({
  tagName,
  isContentEditable: more.isContentEditable ?? false,
  getAttribute: (name: string) => attrs[name] ?? null,
});

test("fieldKindOf: data-pos-field names the kind", () => {
  for (const kind of ["scan", "qty", "phone", "coupon", "reference", "money", "buyer", "row"]) {
    assert.equal(fieldKindOf(el(kind === "row" ? "DIV" : "INPUT", { "data-pos-field": kind })), kind);
  }
});

test("fieldKindOf: other text fields are other-text, the rest none", () => {
  assert.equal(fieldKindOf(el("INPUT")), "other-text");
  assert.equal(fieldKindOf(el("INPUT", { type: "email" })), "other-text");
  assert.equal(fieldKindOf(el("TEXTAREA")), "other-text");
  assert.equal(fieldKindOf(el("SELECT")), "other-text");
  assert.equal(fieldKindOf(el("DIV", {}, { isContentEditable: true })), "other-text");
  assert.equal(fieldKindOf(el("INPUT", { "data-pos-field": "unknown" })), "other-text");
  assert.equal(fieldKindOf(el("INPUT", { type: "checkbox" })), "none");
  assert.equal(fieldKindOf(el("BUTTON")), "none");
  assert.equal(fieldKindOf(el("BODY")), "none");
  assert.equal(fieldKindOf(el("DIV", { "data-pos-field": "unknown" })), "none");
  assert.equal(fieldKindOf(null), "none");
});

test("lessStep: one less steps down, and at 1 removes the line only on a fresh press", () => {
  assert.equal(lessStep(5, false), "step");
  assert.equal(lessStep(2, true), "step");
  assert.equal(lessStep(1, false), "remove");
  // A held "-" stops at 1: a repeat never removes the line (and so never runs on into the next row).
  assert.equal(lessStep(1, true), "stay");
  assert.equal(lessStep(0.5, true), "stay");
});
