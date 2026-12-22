// Run: node --test src/components/products/barcode/ (Node 22.18+ strips the types)
import test from "node:test";
import assert from "node:assert/strict";
import {
  ean13CheckDigit,
  isValidEan13,
  barcodeSymbology,
  isScannableCode,
  barcodeFileName,
} from "./barcodeText.ts";

test("EAN-13 check digit of known codes", () => {
  assert.equal(ean13CheckDigit("200000000001"), 5);
  assert.equal(ean13CheckDigit("400638133393"), 1);
  assert.equal(ean13CheckDigit("590123412345"), 7);
});

test("check digit refuses anything but 12 digits", () => {
  assert.throws(() => ean13CheckDigit("12345"));
  assert.throws(() => ean13CheckDigit("20000000000a"));
});

test("valid EAN-13 needs 13 digits and the right check digit", () => {
  assert.equal(isValidEan13("2000000000015"), true);
  assert.equal(isValidEan13("4006381333931"), true);
  assert.equal(isValidEan13("2000000000016"), false);
  assert.equal(isValidEan13("200000000001"), false);
  assert.equal(isValidEan13(" 2000000000015 "), false);
});

test("symbology: EAN-13 when valid, Code 128 for other printable text, none when empty", () => {
  assert.equal(barcodeSymbology("2000000000015"), "ean13");
  assert.equal(barcodeSymbology("2000000000016"), "code128");
  assert.equal(barcodeSymbology("ABC-123"), "code128");
  assert.equal(barcodeSymbology("  ABC-123  "), "code128");
  assert.equal(barcodeSymbology(""), null);
  assert.equal(barcodeSymbology("   "), null);
  assert.equal(barcodeSymbology("café"), null);
  assert.equal(barcodeSymbology(null), null);
});

test("scan text: 8 to 14 digits after trimming", () => {
  assert.equal(isScannableCode("2000000000015"), true);
  assert.equal(isScannableCode(" 2000000000015\n"), true);
  assert.equal(isScannableCode("12345678"), true);
  assert.equal(isScannableCode("12345678901234"), true);
  assert.equal(isScannableCode("1234567"), false);
  assert.equal(isScannableCode("123456789012345"), false);
  assert.equal(isScannableCode("door lock"), false);
  assert.equal(isScannableCode("SKU-00012"), false);
  assert.equal(isScannableCode(""), false);
});

test("download file name is safe", () => {
  assert.equal(barcodeFileName("2000000000015"), "barcode-2000000000015.png");
  assert.equal(barcodeFileName("2000000000015", "RK-00012 Red/L"), "RK-00012-Red-L.png");
  assert.equal(barcodeFileName("A B", "  "), "barcode-A-B.png");
});
