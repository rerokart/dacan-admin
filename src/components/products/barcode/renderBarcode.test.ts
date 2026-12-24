// Run: pnpm test
// QA 2026-12-24 ISSUE-009: EAN-13 digits were one centred line with the centre guard through a digit.
import test from "node:test";
import assert from "node:assert/strict";
import { barcodeOptions, renderBarcodeSvg } from "./renderBarcode";

test("EAN-13 keeps bwip-js's own digit layout (no centred text) and its quiet-zone marks", () => {
  const options = barcodeOptions("ean13", "2000000001289", 12);
  assert.equal(options.textxalign, undefined);
  assert.equal(options.guardwhitespace, true);
  assert.equal(options.includetext, true);
  assert.equal(options.text, "2000000001289");
});

test("Code 128 centres its text under the bars", () => {
  const options = barcodeOptions("code128", " RK-ABC ", 10);
  assert.equal(options.textxalign, "center");
  assert.equal(options.guardwhitespace, undefined);
  assert.equal(options.text, "RK-ABC");
  assert.equal(options.height, 10);
});

test("an EAN-13 still draws", () => {
  const drawn = renderBarcodeSvg("2000000001289");
  assert.ok(drawn && drawn.svg.startsWith("<svg") && drawn.width > 0);
});
