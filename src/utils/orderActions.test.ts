// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  billBuyerRows,
  creditNoteKindText,
  isCounterBill,
  paymentStatusShown,
  ORDER_PAYMENT_METHOD_FILTERS,
  paymentMethodText,
  paymentRowText,
  showDownloadInvoice,
} from "./orderActions";

test("counter bills are the offline orders", () => {
  assert.equal(isCounterBill({ source: "offline" }), true);
  assert.equal(isCounterBill({ source: "online" }), false);
  assert.equal(isCounterBill({ source: null }), false);
  assert.equal(isCounterBill({}), false);
});

test("Download invoice only for counter bills with pos.view", () => {
  assert.equal(showDownloadInvoice({ source: "offline" }, true), true);
  assert.equal(showDownloadInvoice({ source: "offline" }, false), false);
  assert.equal(showDownloadInvoice({ source: "online" }, true), false);
  assert.equal(showDownloadInvoice({ source: "online" }, false), false);
});

test("payment method text", () => {
  assert.equal(paymentMethodText("split"), "Split");
  assert.equal(paymentMethodText("credit_note"), "Exchange credit");
  assert.equal(paymentMethodText("upi"), "UPI");
  assert.equal(paymentMethodText("cash"), "Cash");
  assert.equal(paymentMethodText("card"), "Card");
  assert.equal(paymentMethodText("cod"), "COD");
  assert.equal(paymentMethodText("online"), "Online");
  assert.equal(paymentMethodText("bitcoin"), "bitcoin");
  assert.equal(paymentMethodText(null), "—");
  assert.equal(paymentMethodText(""), "—");
});

test("the payment filter offers Split and Exchange credit", () => {
  assert.deepEqual(
    ORDER_PAYMENT_METHOD_FILTERS.map((option) => option.value),
    ["", "cod", "online", "cash", "card", "upi", "split", "credit_note"]
  );
  assert.equal(ORDER_PAYMENT_METHOD_FILTERS.at(-2)?.label, "Split");
  assert.equal(ORDER_PAYMENT_METHOD_FILTERS.at(-1)?.label, "Exchange credit");
});

const row = {
  method: "cash",
  amount: 0,
  amount_received: null,
  change_amount: null,
  reference: null,
  credit_note_number: null,
};

test("payment rows of a counter bill", () => {
  assert.deepEqual(
    paymentRowText({ ...row, method: "cash", amount: 600, amount_received: 1000, change_amount: 400 }),
    { label: "Cash", detail: "Received ₹1,000 · Change ₹400" }
  );
  assert.deepEqual(paymentRowText({ ...row, method: "cash", amount: 590.5 }), { label: "Cash", detail: null });
  assert.deepEqual(paymentRowText({ ...row, method: "upi", amount: 500, reference: "4471" }), {
    label: "UPI",
    detail: "Ref 4471",
  });
  assert.deepEqual(paymentRowText({ ...row, method: "card", amount: 500, reference: "  " }), {
    label: "Card",
    detail: null,
  });
  assert.deepEqual(
    paymentRowText({ ...row, method: "credit_note", amount: 900, credit_note_number: "CN/26-27/00004" }),
    { label: "Exchange credit CN/26-27/00004", detail: null }
  );
});

test("billBuyerRows: a B2B counter bill lists its buyer fields, state name first (ISSUE-08)", () => {
  assert.deepEqual(
    billBuyerRows({
      source: "offline",
      buyer_name: "Sachin Patil",
      buyer_business_name: "Patil Interiors",
      buyer_gstin: "27ABCDE1234F1Z5",
      buyer_address: "12 MG Road\nPune",
      buyer_state: "Maharashtra",
      buyer_state_code: "27",
    }),
    [
      { label: "Name", value: "Sachin Patil" },
      { label: "Business name", value: "Patil Interiors" },
      { label: "GSTIN", value: "27ABCDE1234F1Z5" },
      { label: "Address", value: "12 MG Road\nPune" },
      { label: "State", value: "Maharashtra" },
    ]
  );
});

test("billBuyerRows: the code stands in for a missing state name; empty fields are left out", () => {
  assert.deepEqual(billBuyerRows({ source: "offline", buyer_name: " ", buyer_state_code: "07" }), [{ label: "State", value: "07" }]);
  assert.equal(billBuyerRows({ source: "offline" }), null);
  assert.equal(billBuyerRows({ source: "online", buyer_name: "X" }), null);
});

test("creditNoteKindText", () => {
  assert.equal(creditNoteKindText("refund"), "Money back");
  assert.equal(creditNoteKindText("exchange"), "Exchange");
  assert.equal(creditNoteKindText(null), "—");
});

test("paymentStatusShown: a cancelled counter bill is not 'paid'", () => {
  assert.equal(paymentStatusShown({ source: "offline", cancelled_at: "2026-12-27T01:00:00Z", payment_status: "paid" }), "cancelled");
  assert.equal(paymentStatusShown({ source: "offline", cancelled_at: null, payment_status: "paid" }), "paid");
  assert.equal(paymentStatusShown({ source: "online", cancelled_at: "x", payment_status: "refunded" }), "refunded");
});
