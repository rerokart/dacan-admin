// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { LOOSE_UNITS, UNIT_SHORT } from "./productRules";
import {
  addQuantities,
  checkQuantity,
  formatQuantity,
  fromThousandths,
  isLooseUnit,
  quantityField,
  shortUnit,
  signedQuantity,
  toThousandths,
} from "./quantity";

test("loose units are the five from the design", () => {
  assert.deepEqual([...LOOSE_UNITS], ["metre", "feet", "kg", "g", "litre"]);
  assert.deepEqual(UNIT_SHORT, { metre: "m", feet: "ft", kg: "kg", g: "g", litre: "L" });
  assert.equal(isLooseUnit("metre"), true);
  assert.equal(isLooseUnit("ml"), false);
  assert.equal(isLooseUnit("sq_ft"), false);
  assert.equal(isLooseUnit(undefined), false);
  assert.equal(shortUnit("litre"), "L");
  assert.equal(shortUnit("piece"), "");
  assert.equal(shortUnit(null), "");
});

test("till keyboard text is read strictly", () => {
  assert.deepEqual(checkQuantity("2.50", "metre"), { value: 2.5 });
  assert.deepEqual(checkQuantity(" 2.5 ", "metre"), { value: 2.5 });
  assert.deepEqual(checkQuantity(".5", "metre"), { value: 0.5 });
  assert.deepEqual(checkQuantity("2.", "metre"), { value: 2 });
  for (const text of ["2,5", "1e3", "NaN", "Infinity", "-0", "0x10", "", "   ", ".", "-", "1.2.3", "+2", "2 5"]) {
    assert.deepEqual(checkQuantity(text, "metre"), { error: "Enter a number" }, `"${text}"`);
  }
});

test("negative zero is refused even when negatives are allowed", () => {
  assert.deepEqual(checkQuantity("-0", "metre", { allowNegative: true }), { error: "Enter a number" });
  assert.deepEqual(checkQuantity("-0.000", "metre", { allowNegative: true, allowZero: true }), {
    error: "Enter a number",
  });
});

test("more than 3 decimals is refused, not rounded", () => {
  assert.deepEqual(checkQuantity("1.2345", "metre"), { error: "Enter up to 3 decimal places" });
  assert.deepEqual(checkQuantity("12.125", "metre"), { value: 12.125 });
  assert.deepEqual(checkQuantity("0.001", "kg"), { value: 0.001 });
  // Trailing zeros are not decimal places (as on the server).
  assert.deepEqual(checkQuantity("1.2340", "metre"), { value: 1.234 });
});

test("whole-unit products refuse a fraction", () => {
  assert.deepEqual(checkQuantity("2.5", "piece"), { error: "This product is sold in whole units" });
  assert.deepEqual(checkQuantity("2", "piece"), { value: 2 });
  assert.deepEqual(checkQuantity("2.000", "piece"), { value: 2 });
  assert.deepEqual(checkQuantity("0.75", "ml"), { error: "This product is sold in whole units" });
  assert.deepEqual(checkQuantity("2.5", undefined), { error: "This product is sold in whole units" });
  // Decimals come before the unit, as the plan orders them.
  assert.deepEqual(checkQuantity("2.1234", "piece"), { error: "Enter up to 3 decimal places" });
});

test("zero, negative and the maximum", () => {
  assert.deepEqual(checkQuantity("0", "metre"), { error: "Enter more than 0" });
  assert.deepEqual(checkQuantity("0", "metre", { allowZero: true }), { value: 0 });
  assert.deepEqual(checkQuantity("0.000", "piece", { allowZero: true }), { value: 0 });
  assert.deepEqual(checkQuantity("-2.5", "metre"), { error: "Enter a number" });
  assert.deepEqual(checkQuantity("-2.5", "metre", { allowNegative: true }), { value: -2.5 });
  assert.deepEqual(checkQuantity("-2.5", "piece", { allowNegative: true }), {
    error: "This product is sold in whole units",
  });
  assert.deepEqual(checkQuantity("1000000000", "metre"), { error: "Enter a number up to 999,999,999.999" });
  assert.deepEqual(checkQuantity("-1000000000", "metre", { allowNegative: true }), {
    error: "Enter a number up to 999,999,999.999",
  });
  assert.deepEqual(checkQuantity("999999999.999", "metre"), { value: 999999999.999 });
  assert.deepEqual(checkQuantity("9".repeat(400), "piece"), { error: "Enter a number up to 999,999,999.999" });
});

test("format", () => {
  assert.equal(formatQuantity(12.5, "metre"), "12.5 m");
  assert.equal(formatQuantity(0.125, "kg"), "0.125 kg");
  assert.equal(formatQuantity(40, "piece"), "40");
  assert.equal(formatQuantity(5), "5");
  assert.equal(formatQuantity(0.30000000000000004, "metre"), "0.3 m");
  assert.equal(formatQuantity(2.675, "feet"), "2.675 ft");
  assert.equal(formatQuantity(2, "litre"), "2 L");
  assert.equal(formatQuantity(0, "metre"), "0 m");
  assert.equal(formatQuantity(-0.0001, "metre"), "0 m");
  assert.equal(formatQuantity(-2.5, "metre"), "-2.5 m");
});

test("signed change for the stock log", () => {
  assert.equal(signedQuantity(2.5, "metre"), "+2.5 m");
  assert.equal(signedQuantity(-2.5, "metre"), "\u22122.5 m");
  assert.equal(signedQuantity(-3, "piece"), "\u22123");
  assert.equal(signedQuantity(0, "piece"), "0");
});

test("exact maths", () => {
  assert.equal(addQuantities(0.1, 0.2), 0.3);
  let stock = 0.3;
  for (let i = 0; i < 3; i += 1) stock = addQuantities(stock, -0.1);
  assert.equal(stock, 0);
  assert.equal(Object.is(stock, -0), false);
  assert.equal(toThousandths(12.125), 12125);
  assert.equal(toThousandths(2.675), 2675);
  assert.equal(toThousandths(-2.675), -2675);
  assert.equal(fromThousandths(12125), 12.125);
  assert.equal(addQuantities(12.5, -2.5), 10);
});

test("form text for a saved quantity has no unit and no float noise", () => {
  assert.equal(quantityField(null), "");
  assert.equal(quantityField(undefined), "");
  assert.equal(quantityField(0), "0");
  assert.equal(quantityField(0.30000000000000004), "0.3");
  assert.equal(quantityField(12.125), "12.125");
});
