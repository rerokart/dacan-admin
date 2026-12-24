// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { typedQuantityToSend } from "./typedQuantity";

test("typedQuantityToSend: nothing typed sends nothing", () => {
  assert.equal(typedQuantityToSend(null, "2"), null);
});

test("typedQuantityToSend: a new quantity typed in the box is sent", () => {
  assert.equal(typedQuantityToSend("5", "2"), "5");
  assert.equal(typedQuantityToSend("", "2"), "");
  assert.equal(typedQuantityToSend("3", null), "3");
});

test("typedQuantityToSend: the box still showing what it showed when it opened sends nothing", () => {
  // Box opened on qty 2; a scanner burst leaked "2000" into it and the capture put "2" back (an input
  // event, so the box's text is now "2"); the scan made the line 3, then the blur commits: the +1 stays.
  assert.equal(typedQuantityToSend("2", "2"), null);
  assert.equal(typedQuantityToSend(" 2 ", "2"), null);
});
