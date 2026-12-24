// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  againstText,
  buyerLines,
  invoiceTitle,
  lineQuantityText,
  paymentText,
  pdfFileName,
  placeOfSupplyText,
  returnReasonText,
  rupees,
  settlementLines,
  taxByRate,
} from "./billText";

test("title", () => {
  assert.equal(invoiceTitle({ gstin: "29ABCDE1234F1Z5" }), "Tax Invoice");
  assert.equal(invoiceTitle({ gstin: null }), "Invoice");
  assert.equal(invoiceTitle({ gstin: "  " }), "Invoice");
  assert.equal(invoiceTitle(null), "Invoice");
});

test("place of supply", () => {
  assert.equal(placeOfSupplyText({ state: "Karnataka", state_code: "29" }), "Place of supply: Karnataka (29)");
  assert.equal(placeOfSupplyText({ state: "Karnataka", state_code: null }), "Place of supply: Karnataka");
  assert.equal(placeOfSupplyText({ state: null, state_code: null }), "");
  assert.equal(placeOfSupplyText(null), "");
});

test("buyer block", () => {
  const full = {
    customer: { id: "c1", full_name: "Ravi Kumar", mobile: "9845012345", email: null },
    buyer: {
      name: "Ravi Kumar",
      gstin: "29ABCDE1234F1Z5",
      business_name: "Kumar Hardware",
      address: "12 MG Road\nShivajinagar\nBengaluru 560001",
      state_code: "29",
      state: "Karnataka",
    },
  };
  assert.deepEqual(buyerLines(full), [
    "Ravi Kumar · 9845012345",
    "Kumar Hardware",
    "12 MG Road",
    "Shivajinagar",
    "Bengaluru 560001",
    "Karnataka (29)",
    "Buyer GSTIN: 29ABCDE1234F1Z5",
  ]);

  const empty = {
    customer: null,
    buyer: { name: null, gstin: null, business_name: null, address: null, state_code: null, state: null },
  };
  assert.deepEqual(buyerLines(empty), ["Walk-in"]);
  assert.deepEqual(buyerLines({ customer: null, buyer: null }), ["Walk-in"]);

  // A credit note has no customer key; the state name comes from the list when missing.
  assert.deepEqual(
    buyerLines({ buyer: { name: "Asha", gstin: null, business_name: null, address: " ", state_code: "33", state: null } }),
    ["Asha", "Tamil Nadu (33)"]
  );
});

test("quantity text", () => {
  assert.equal(lineQuantityText({ quantity: 2.5, unit_of_measure: "metre", unit_price: 120 }), "2.5 m × ₹120.00");
  assert.equal(lineQuantityText({ quantity: 3, unit_of_measure: "piece", unit_price: 45.5 }), "3 × ₹45.50");
});

test("payments", () => {
  assert.equal(
    paymentText({ method: "cash", amount: 4521, amount_received: 5000, change_amount: 479, reference: null, credit_note_number: null }),
    "Cash ₹4,521.00"
  );
  assert.equal(
    paymentText({ method: "upi", amount: 2000, amount_received: null, change_amount: null, reference: "1234", credit_note_number: null }),
    "UPI ₹2,000.00 (1234)"
  );
  assert.equal(
    paymentText({ method: "card", amount: 1500.5, amount_received: null, change_amount: null, reference: null, credit_note_number: null }),
    "Card ₹1,500.50"
  );
  assert.equal(
    paymentText({
      method: "credit_note",
      amount: 1000,
      amount_received: null,
      change_amount: null,
      reference: null,
      credit_note_number: "CN/26-27/00004",
    }),
    "Exchange credit CN/26-27/00004 ₹1,000.00"
  );
});

test("rupees", () => {
  assert.equal(rupees(120), "₹120.00");
  assert.equal(rupees(123456.7), "₹1,23,456.70");
  assert.equal(rupees(0.1 + 0.2), "₹0.30");
});

test("file name", () => {
  assert.equal(pdfFileName("RK/26-27/00001"), "RK-26-27-00001.pdf");
  assert.equal(pdfFileName("CN/26-27/00012"), "CN-26-27-00012.pdf");
});

test("tax summary by rate", () => {
  const lines = [
    { gst_rate: 18, taxable_value: 101.69, cgst_amount: 9.15, sgst_amount: 9.16 },
    { gst_rate: 5, taxable_value: 40, cgst_amount: 1, sgst_amount: 1 },
    { gst_rate: 18, taxable_value: 0.1, cgst_amount: 0.2, sgst_amount: 0.2 },
  ];
  assert.deepEqual(taxByRate(lines), [
    { rate: 5, taxable: 40, cgst: 1, sgst: 1 },
    { rate: 18, taxable: 101.79, cgst: 9.35, sgst: 9.36 },
  ]);
  assert.deepEqual(taxByRate([{ gst_rate: null, taxable_value: 10, cgst_amount: 0, sgst_amount: 0 }]), [
    { rate: 0, taxable: 10, cgst: 0, sgst: 0 },
  ]);
});

test("return reason", () => {
  assert.equal(returnReasonText("defective", null), "Defective");
  assert.equal(returnReasonText("other", "Wrong colour"), "Other: Wrong colour");
});

test("against invoice", () => {
  assert.equal(againstText({ invoice_number: "RK/26-27/00012", date: "2026-12-23" }), "Against invoice RK/26-27/00012 dated 23 Dec 2026");
  assert.equal(
    againstText({ invoice_number: "RK/26-27/00012", date: "2026-12-23T18:40:00Z" }),
    "Against invoice RK/26-27/00012 dated 24 Dec 2026"
  );
  assert.equal(againstText({ invoice_number: "RK/26-27/00012", date: "23 Dec 2026" }), "Against invoice RK/26-27/00012 dated 23 Dec 2026");
});

test("credit note settlement: an exchange that gives money back prints both", () => {
  const lines = settlementLines({
    kind: "exchange",
    exchange_bill: { id: "b2", invoice_number: "RK/26-27/00031" },
    refunds: [{ method: "cash", amount: 680, note: null }],
  });
  assert.equal(lines.exchangeBill, "Exchange bill RK/26-27/00031");
  assert.deepEqual(lines.refunds, [{ label: "Cash", amount: 680 }]);
});

test("credit note settlement: money back, even exchange, notes", () => {
  const refund = settlementLines({
    kind: "refund",
    exchange_bill: null,
    refunds: [
      { method: "upi", amount: 500, note: "GPay ref 123" },
      { method: "card", amount: 100.5, note: "  " },
    ],
  });
  assert.equal(refund.exchangeBill, null);
  assert.deepEqual(refund.refunds, [
    { label: "UPI (GPay ref 123)", amount: 500 },
    { label: "Card", amount: 100.5 },
  ]);

  const even = settlementLines({ kind: "exchange", exchange_bill: { id: "b3", invoice_number: "RK/26-27/00032" }, refunds: [] });
  assert.equal(even.exchangeBill, "Exchange bill RK/26-27/00032");
  assert.deepEqual(even.refunds, []);

  assert.deepEqual(settlementLines({ kind: "refund", exchange_bill: null, refunds: null }), { exchangeBill: null, refunds: [] });
});
