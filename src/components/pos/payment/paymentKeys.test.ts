// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { PAY_KEY_CAPS, paymentKeyMethod, paymentKeyStep } from "./paymentKeys";

test("paymentKeyMethod: C / U / K actions name Cash / UPI / Card", () => {
  assert.equal(paymentKeyMethod("payCash"), "cash");
  assert.equal(paymentKeyMethod("payUpi"), "upi");
  assert.equal(paymentKeyMethod("payCard"), "card");
});

test("paymentKeyMethod: any other action gives null", () => {
  for (const action of ["newSale", "charge", "back", "typeToScan", "", "pay"]) {
    assert.equal(paymentKeyMethod(action), null, action);
  }
});

test("paymentKeyStep: a method with no row adds it", () => {
  assert.equal(paymentKeyStep("upi", ["cash"], false), "add");
  assert.equal(paymentKeyStep("card", ["cash", "upi"], false), "add");
  assert.equal(paymentKeyStep("cash", [], false), "add", "cash removed, C brings it back");
});

test("paymentKeyStep: a method that already has a row focuses its box", () => {
  assert.equal(paymentKeyStep("cash", ["cash"], false), "focus");
  assert.equal(paymentKeyStep("upi", ["cash", "upi"], false), "focus");
  assert.equal(paymentKeyStep("card", ["card"], false), "focus");
});

test("paymentKeyStep: nothing while the sale is saving", () => {
  assert.equal(paymentKeyStep("upi", ["cash"], true), null);
  assert.equal(paymentKeyStep("cash", ["cash"], true), null);
});

test("paymentKeyStep: takes any iterable of methods (a Set too)", () => {
  assert.equal(paymentKeyStep("upi", new Set(["upi"] as const), false), "focus");
  assert.equal(paymentKeyStep("card", new Set(["upi"] as const), false), "add");
});

test("PAY_KEY_CAPS: the key shown on each method button", () => {
  assert.deepEqual(PAY_KEY_CAPS, { cash: "C", upi: "U", card: "K" });
});
