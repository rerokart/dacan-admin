// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { NO_INTERNET_MESSAGE } from "@/components/pos/noInternet";
import {
  EMPTY_BILL_REASON,
  QUANTITY_REASON,
  QUOTE_FAILED_MESSAGE,
  WORKING_REASON,
  chargeBlockReason,
  chargeReasonTone,
  type ChargeBlockState,
} from "./chargeBlock";

const ok: ChargeBlockState = {
  online: true,
  lineCount: 3,
  hasQuantityError: false,
  lineError: null,
  couponError: null,
  quoteFailed: false,
  quoteReady: true,
  buyerProblem: null,
};

test("chargeBlockReason: null when all is well", () => {
  assert.equal(chargeBlockReason(ok), null);
});

test("chargeBlockReason: each reason alone", () => {
  assert.equal(chargeBlockReason({ ...ok, online: false }), NO_INTERNET_MESSAGE);
  assert.equal(chargeBlockReason({ ...ok, lineCount: 0 }), "Add an item to the bill");
  assert.equal(chargeBlockReason({ ...ok, hasQuantityError: true }), "Fix the quantity marked in red");
  assert.equal(chargeBlockReason({ ...ok, lineError: "Only 2 left" }), "Only 2 left");
  assert.equal(chargeBlockReason({ ...ok, couponError: "This coupon has expired" }), "This coupon has expired");
  assert.equal(
    chargeBlockReason({ ...ok, quoteFailed: true }),
    "Could not price this sale. Change the cart or try again."
  );
  assert.equal(chargeBlockReason({ ...ok, quoteReady: false }), "Working out the total…");
  assert.equal(
    chargeBlockReason({ ...ok, buyerProblem: "Enter the business name for this GSTIN" }),
    "Enter the business name for this GSTIN"
  );
});

test("chargeBlockReason: the exported texts are the plan's words", () => {
  assert.equal(EMPTY_BILL_REASON, "Add an item to the bill");
  assert.equal(QUANTITY_REASON, "Fix the quantity marked in red");
  assert.equal(QUOTE_FAILED_MESSAGE, "Could not price this sale. Change the cart or try again.");
  assert.equal(WORKING_REASON, "Working out the total…");
});

test("chargeBlockReason: offline beats everything", () => {
  const all: ChargeBlockState = {
    online: false,
    lineCount: 0,
    hasQuantityError: true,
    lineError: "Only 2 left",
    couponError: "Bad coupon",
    quoteFailed: true,
    quoteReady: false,
    buyerProblem: "Enter the buyer's state",
  };
  assert.equal(chargeBlockReason(all), NO_INTERNET_MESSAGE);
});

test("chargeBlockReason: an empty bill beats quoting and the rest", () => {
  assert.equal(
    chargeBlockReason({ ...ok, lineCount: 0, quoteReady: false, quoteFailed: true, buyerProblem: "x" }),
    EMPTY_BILL_REASON
  );
});

test("chargeBlockReason: the order between the middle reasons", () => {
  const many = { ...ok, lineError: "Only 2 left", couponError: "Bad coupon", quoteFailed: true, quoteReady: false };
  assert.equal(chargeBlockReason({ ...many, hasQuantityError: true }), QUANTITY_REASON);
  assert.equal(chargeBlockReason(many), "Only 2 left");
  assert.equal(chargeBlockReason({ ...many, lineError: null }), "Bad coupon");
  assert.equal(chargeBlockReason({ ...many, lineError: null, couponError: null }), QUOTE_FAILED_MESSAGE);
  assert.equal(
    chargeBlockReason({ ...many, lineError: null, couponError: null, quoteFailed: false }),
    WORKING_REASON
  );
});

test("chargeBlockReason: the buyer problem comes last", () => {
  const buyer = "Enter the buyer's state";
  assert.equal(chargeBlockReason({ ...ok, buyerProblem: buyer, quoteReady: false }), WORKING_REASON);
  assert.equal(chargeBlockReason({ ...ok, buyerProblem: buyer, couponError: "Bad coupon" }), "Bad coupon");
  assert.equal(chargeBlockReason({ ...ok, buyerProblem: buyer }), buyer);
});

test("chargeBlockReason: blank texts count as no problem", () => {
  assert.equal(chargeBlockReason({ ...ok, lineError: "", couponError: "", buyerProblem: "" }), null);
});

test("chargeReasonTone: offline is an error, waiting is muted, the rest are warnings", () => {
  assert.equal(chargeReasonTone(null), null);
  assert.equal(chargeReasonTone(NO_INTERNET_MESSAGE), "error");
  assert.equal(chargeReasonTone(EMPTY_BILL_REASON), "muted");
  assert.equal(chargeReasonTone(WORKING_REASON), "muted");
  assert.equal(chargeReasonTone(QUANTITY_REASON), "warn");
  assert.equal(chargeReasonTone("Enter the buyer's state"), "warn");
  assert.equal(chargeReasonTone(QUOTE_FAILED_MESSAGE), "warn");
});
