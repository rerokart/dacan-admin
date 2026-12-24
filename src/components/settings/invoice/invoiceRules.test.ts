// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  checkInvoiceDraft,
  checkReturnWindow,
  cleanPrefix,
  invoiceChanges,
  type InvoiceDraft,
} from "./invoiceRules";

const PREFIX_MESSAGE = "Prefix must be 1 to 3 capital letters or digits";

const good: InvoiceDraft = {
  store_name: "Rerokart",
  store_address: "12 MG Road\nBengaluru",
  store_phone: "080 1234 5678",
  invoice_footer: "Thank you.",
  invoice_prefix: "RK",
  credit_note_prefix: "CN",
};

const draft = (changes: Partial<InvoiceDraft>): InvoiceDraft => ({ ...good, ...changes });

test("a good draft has no problems", () => {
  assert.deepEqual(checkInvoiceDraft(good), {});
});

test("prefix is 1 to 3 capitals or digits", () => {
  for (const prefix of ["RK", "R1", "ABC"]) {
    assert.deepEqual(checkInvoiceDraft(draft({ invoice_prefix: prefix, credit_note_prefix: prefix })), {});
  }
  assert.equal(cleanPrefix("rk"), "RK");
  assert.equal(cleanPrefix(" cn "), "CN");
  assert.deepEqual(checkInvoiceDraft(draft({ invoice_prefix: "rk" })), {});
  for (const prefix of ["", "ABCD", "R-"]) {
    assert.deepEqual(checkInvoiceDraft(draft({ invoice_prefix: prefix })), { invoice_prefix: PREFIX_MESSAGE });
    assert.deepEqual(checkInvoiceDraft(draft({ credit_note_prefix: prefix })), { credit_note_prefix: PREFIX_MESSAGE });
  }
});

test("store name", () => {
  assert.deepEqual(checkInvoiceDraft(draft({ store_name: "   " })), { store_name: "Enter the store name" });
  assert.deepEqual(checkInvoiceDraft(draft({ store_name: "a".repeat(61) })), {
    store_name: "Store name can be at most 60 characters",
  });
  assert.deepEqual(checkInvoiceDraft(draft({ store_name: "a".repeat(60) })), {});
});

test("address", () => {
  assert.deepEqual(checkInvoiceDraft(draft({ store_address: "One\nTwo\nThree\nFour" })), {
    store_address: "Store address can have at most 3 lines",
  });
  assert.deepEqual(checkInvoiceDraft(draft({ store_address: "a".repeat(201) })), {
    store_address: "Store address can be at most 200 characters",
  });
  // Blank lines are dropped, as the server does.
  assert.deepEqual(checkInvoiceDraft(draft({ store_address: "One\n\nTwo\n \nThree\n" })), {});
  assert.deepEqual(checkInvoiceDraft(draft({ store_address: "" })), {});
});

test("phone", () => {
  assert.deepEqual(checkInvoiceDraft(draft({ store_phone: "1".repeat(21) })), {
    store_phone: "Store phone can be at most 20 characters",
  });
  assert.deepEqual(checkInvoiceDraft(draft({ store_phone: "" })), {});
});

test("footer", () => {
  assert.deepEqual(checkInvoiceDraft(draft({ invoice_footer: "a".repeat(121) })), {
    invoice_footer: "Footer can be at most 120 characters",
  });
  assert.deepEqual(checkInvoiceDraft(draft({ invoice_footer: "a".repeat(120) })), {});
});

test("return window", () => {
  assert.deepEqual(checkReturnWindow("7"), { value: 7 });
  assert.deepEqual(checkReturnWindow("0"), { value: 0 });
  assert.deepEqual(checkReturnWindow("365"), { value: 365 });
  assert.deepEqual(checkReturnWindow(" 14 "), { value: 14 });
  for (const text of ["366", "-1", "2.5", "", "7a", "1e2"]) {
    assert.deepEqual(checkReturnWindow(text), { error: "Enter a whole number from 0 to 365" });
  }
});

test("changes hold only the changed fields, cleaned", () => {
  const saved = {
    store_name: "Rerokart",
    store_address: "12 MG Road\nBengaluru",
    store_phone: null,
    invoice_footer: null,
    invoice_prefix: "RK",
    credit_note_prefix: "CN",
  };
  const form: InvoiceDraft = {
    store_name: " Rerokart ",
    store_address: "12 MG Road\nBengaluru",
    store_phone: "",
    invoice_footer: "",
    invoice_prefix: "rk",
    credit_note_prefix: "cn",
  };
  assert.deepEqual(invoiceChanges(saved, form), {});
  assert.deepEqual(
    invoiceChanges(saved, { ...form, store_phone: "080 1234", invoice_prefix: "rk2", store_address: "" }),
    { store_phone: "080 1234", invoice_prefix: "RK2", store_address: null },
  );
  assert.deepEqual(
    invoiceChanges({ ...saved, invoice_footer: "Thanks" }, { ...form, invoice_footer: "  " }),
    { invoice_footer: null },
  );
});
