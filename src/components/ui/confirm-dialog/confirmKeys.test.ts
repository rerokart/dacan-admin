// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { confirmInitialFocus, confirmKeyAction } from "./confirmKeys";

test("confirmKeyAction: Esc anywhere in the dialog cancels", () => {
  assert.equal(confirmKeyAction("Escape", true, false), "cancel");
  assert.equal(confirmKeyAction("Escape", false, false), "cancel");
});

test("confirmKeyAction: Enter confirms only on the dialog itself, never from a button inside it", () => {
  assert.equal(confirmKeyAction("Enter", true, false), "confirm");
  // Enter on Cancel / Keep / Stay bubbles up: the button's own click answers it.
  assert.equal(confirmKeyAction("Enter", false, false), null);
  assert.equal(confirmKeyAction("Enter", true, true), null);
  assert.equal(confirmKeyAction("a", true, false), null);
});

test("confirmInitialFocus: a danger confirm opens on its Cancel button, others on the dialog", () => {
  assert.equal(confirmInitialFocus("danger"), "cancel");
  assert.equal(confirmInitialFocus("default"), "dialog");
  assert.equal(confirmInitialFocus(undefined), "dialog");
});
