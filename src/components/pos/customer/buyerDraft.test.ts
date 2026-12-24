// node --import ./scripts/test/register.mjs --test src/components/pos/customer/buyerDraft.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import { EMPTY_BUYER, buyerFromCustomer, newCustomerBody, newCustomerProblem, saleBuyerFields } from "./buyerDraft";

const saved = {
  id: "c1",
  full_name: "Asha Rao",
  mobile: "9876543210",
  email: "asha@example.com",
  gstin: "29ABCDE1234F1Z5",
  business_name: "Rao Hardware",
  billing_address: "12 MG Road\nBengaluru",
  billing_state_code: "29",
  billing_state: "Karnataka",
};

test("walk-in has an empty buyer", () => {
  assert.deepEqual(buyerFromCustomer(null), { name: "", gstin: "", business_name: "", address: "", state_code: "" });
  assert.deepEqual(EMPTY_BUYER, buyerFromCustomer(null));
});

test("picking a customer prefills the buyer from the profile", () => {
  assert.deepEqual(buyerFromCustomer(saved), {
    name: "Asha Rao",
    gstin: "29ABCDE1234F1Z5",
    business_name: "Rao Hardware",
    address: "12 MG Road\nBengaluru",
    state_code: "29",
  });
});

test("a customer without billing details gives blanks, never null", () => {
  assert.deepEqual(buyerFromCustomer({ id: "c2", full_name: "Ravi", mobile: "9000000000", gstin: null }), {
    name: "Ravi",
    gstin: "",
    business_name: "",
    address: "",
    state_code: "",
  });
});

test("new customer body: trimmed, blanks left out, GSTIN cleaned", () => {
  assert.deepEqual(
    newCustomerBody({
      full_name: "  Asha Rao ",
      mobile: " 9876543210 ",
      email: "  ",
      gstin: "29abcde 1234f1z5",
      business_name: " Rao Hardware ",
      address: "12 MG Road\n\nBengaluru  ",
      state_code: "29",
    }),
    {
      full_name: "Asha Rao",
      mobile: "9876543210",
      gstin: "29ABCDE1234F1Z5",
      business_name: "Rao Hardware",
      billing_address: "12 MG Road\nBengaluru",
      billing_state_code: "29",
    },
  );
  assert.deepEqual(
    newCustomerBody({ full_name: "Ravi", mobile: "9000000000", email: "r@x.com", gstin: "", business_name: "", address: "", state_code: "" }),
    { full_name: "Ravi", mobile: "9000000000", email: "r@x.com" },
  );
});

test("new customer problems: name, phone, then the GSTIN rules", () => {
  const ok = { full_name: "Ravi", mobile: "9000000000", email: "", gstin: "", business_name: "", address: "", state_code: "" };
  assert.equal(newCustomerProblem(ok), null);
  assert.equal(newCustomerProblem({ ...ok, full_name: "  " }), "Enter the customer's name");
  assert.equal(newCustomerProblem({ ...ok, mobile: "" }), "Enter the phone number");
  assert.equal(newCustomerProblem({ ...ok, gstin: "29ABCDE1234F1Z5" }), "Enter the business name for this GSTIN");
  assert.equal(
    newCustomerProblem({ ...ok, gstin: "29ABCDE1234F1Z5", business_name: "Rao", address: "MG Road", state_code: "33" }),
    "GSTIN and state don't match",
  );
  assert.equal(
    newCustomerProblem({ ...ok, gstin: "28abcde1234f1z5", business_name: "Rao", address: "MG Road", state_code: "37" }),
    null,
  );
  // An address alone is fine on a profile (no ₹50,000 rule here)
  assert.equal(newCustomerProblem({ ...ok, address: "MG Road" }), null);
});

test("sale buyer fields: what the screen shows, blanks as null, GSTIN cleaned", () => {
  assert.deepEqual(
    saleBuyerFields({ name: " Asha ", gstin: "29abcde 1234f1z5", business_name: "", address: " 12 MG Road ", state_code: "29" }),
    {
      buyer_name: "Asha",
      buyer_gstin: "29ABCDE1234F1Z5",
      buyer_business_name: null,
      buyer_address: "12 MG Road",
      buyer_state_code: "29",
    },
  );
  assert.deepEqual(saleBuyerFields(EMPTY_BUYER), {
    buyer_name: null,
    buyer_gstin: null,
    buyer_business_name: null,
    buyer_address: null,
    buyer_state_code: null,
  });
});
