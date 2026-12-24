// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { cleanGstin, GSTIN_MESSAGE, isGstin } from "./gstin";

test("a GSTIN typed loosely is cleaned and passes", () => {
  assert.equal(cleanGstin("29abcde 1234f1z5"), "29ABCDE1234F1Z5");
  assert.equal(cleanGstin("\t29abcde\t1234 f1z5 \n"), "29ABCDE1234F1Z5");
  assert.equal(isGstin(cleanGstin("29abcde 1234f1z5")), true);
});

test("a wrong GSTIN fails", () => {
  assert.equal(isGstin("29ABCDE1234F1Z"), false);
  assert.equal(isGstin("29ABCDE1234F1X5"), false);
  assert.equal(isGstin("29abcde1234f1z5"), false);
});

test("the message is the design's", () => {
  assert.equal(GSTIN_MESSAGE, "GSTIN must be 15 characters in capitals, like 29ABCDE1234F1Z5");
});
