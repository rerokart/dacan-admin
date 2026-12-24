// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  BUYER_DETAILS_THRESHOLD,
  exchangeBuyerBody,
  fillableFields,
  filledBuyer,
  firstBuyerProblem,
  prefillEmail,
  problemField,
  requiredBuyerFields,
} from "./buyerRules";
import { GSTIN_MESSAGE } from "./gstin";

const GSTIN = "29ABCDE1234F1Z5";
const full = { gstin: GSTIN, business_name: "Sharma Traders", address: "12 MG Road\nBengaluru", state_code: "29" };

test("the threshold is 50,000", () => {
  assert.equal(BUYER_DETAILS_THRESHOLD, 50000);
});

test("a GSTIN makes business name, address and state required", () => {
  assert.deepEqual(requiredBuyerFields({ gstin: GSTIN, total: 100 }), ["business_name", "address", "state_code"]);
  assert.deepEqual(requiredBuyerFields({ gstin: "  ", total: 100 }), []);
});

test("50,000.00 makes name, address and state required, 49,999.99 doesn't", () => {
  assert.deepEqual(requiredBuyerFields({ gstin: "", total: 50000 }), ["name", "address", "state_code"]);
  assert.deepEqual(requiredBuyerFields({ gstin: "", total: 49999.99 }), []);
});

test("both together", () => {
  assert.deepEqual(requiredBuyerFields({ gstin: GSTIN, total: 60000 }), ["name", "business_name", "address", "state_code"]);
});

test("first problem in the backend's order", () => {
  assert.equal(firstBuyerProblem({ ...full, gstin: "29ABCDE1234F1X5", business_name: "" }, 100), GSTIN_MESSAGE);
  assert.equal(firstBuyerProblem({ gstin: GSTIN }, 100), "Enter the business name for this GSTIN");
  assert.equal(firstBuyerProblem({ gstin: GSTIN, business_name: "Sharma Traders" }, 100), "Enter the buyer's address");
  assert.equal(firstBuyerProblem({ ...full, state_code: "" }, 100), "Enter the buyer's state");
  assert.equal(firstBuyerProblem({ ...full, state_code: "9" }, 100), "Pick the buyer's state from the list");
  assert.equal(firstBuyerProblem({ state_code: "9" }, 100), "Pick the buyer's state from the list");
  assert.equal(firstBuyerProblem({ ...full, state_code: "33" }, 100), "GSTIN and state don't match");
  assert.equal(firstBuyerProblem({}, 50000), "Bills of ₹50,000 or more need the customer's name and address");
  assert.equal(firstBuyerProblem({ name: "Ravi" }, 50000), "Bills of ₹50,000 or more need the customer's name and address");
  assert.equal(firstBuyerProblem({ name: "Ravi", address: "12 MG Road" }, 50000), "Enter the buyer's state");
  assert.equal(firstBuyerProblem({ name: "Ravi", address: "12 MG Road", state_code: "29" }, 50000), null);
  assert.equal(firstBuyerProblem({}, 49999.99), null);
  assert.equal(firstBuyerProblem({ ...full, state_code: "33" }, 50000), "GSTIN and state don't match");
});

test("typed loosely", () => {
  assert.equal(firstBuyerProblem({ ...full, gstin: "29abcde 1234f1z5" }, 100), null);
  assert.equal(firstBuyerProblem({ ...full, gstin: "09abcde 1234f1z5", state_code: "09" }, 100), null);
  assert.equal(firstBuyerProblem({ name: "   ", address: "  ", state_code: "29" }, 50000), "Bills of ₹50,000 or more need the customer's name and address");
});

test("lengths and address lines", () => {
  assert.equal(firstBuyerProblem({ name: "a".repeat(101) }, 100), "Name can be at most 100 characters");
  assert.equal(firstBuyerProblem({ ...full, business_name: "b".repeat(101) }, 100), "Business name can be at most 100 characters");
  assert.equal(firstBuyerProblem({ address: "c".repeat(201) }, 100), "Address can be at most 200 characters");
  assert.equal(firstBuyerProblem({ address: "1\n2\n3\n4" }, 100), "Address can have at most 3 lines");
  assert.equal(firstBuyerProblem({ address: "1\n\n2\n  \n3" }, 100), null);
});

test("problemField maps each message to its field", () => {
  assert.equal(problemField(GSTIN_MESSAGE), "gstin");
  assert.equal(problemField("Enter the business name for this GSTIN"), "business_name");
  assert.equal(problemField("Enter the buyer's address"), "address");
  assert.equal(problemField("Enter the buyer's state"), "state_code");
  assert.equal(problemField("Pick the buyer's state from the list"), "state_code");
  assert.equal(problemField("GSTIN and state don't match"), "state_code");
  assert.equal(problemField("Bills of ₹50,000 or more need the customer's name and address"), "address");
  assert.equal(problemField("Name can be at most 100 characters"), "name");
  assert.equal(problemField("Business name can be at most 100 characters"), "business_name");
  assert.equal(problemField("Address can be at most 200 characters"), "address");
  assert.equal(problemField("Address can have at most 3 lines"), "address");
  assert.equal(problemField("Something else"), null);
});

test("prefillEmail skips the placeholder address", () => {
  assert.equal(prefillEmail({ email: "98765@pos.rerokart.com" }), "");
  assert.equal(prefillEmail({ email: "98765@POS.Rerokart.com" }), "");
  assert.equal(prefillEmail({ email: "a@b.com" }), "a@b.com");
  assert.equal(prefillEmail({ email: null }), "");
  assert.equal(prefillEmail(null), "");
});

test("a retired GSTIN code is accepted for its current state", () => {
  assert.equal(firstBuyerProblem({ ...full, gstin: "25ABCDE1234F1Z5", state_code: "26" }, 100), null);
  assert.equal(firstBuyerProblem({ ...full, gstin: "28ABCDE1234F1Z5", state_code: "37" }, 100), null);
  assert.equal(firstBuyerProblem({ ...full, gstin: "28ABCDE1234F1Z5", state_code: "36" }, 100), "GSTIN and state don't match");
});

test("only missing fields can be filled", () => {
  const original = { name: "Ravi Kumar", gstin: null, business_name: null, address: null, state_code: null };
  assert.deepEqual(fillableFields(original, 50000), ["address", "state_code"]);
  assert.deepEqual(fillableFields(original, 49999.99), []);
  const complete = { name: "Ravi Kumar", address: "12 MG Road", state_code: "29" };
  assert.deepEqual(fillableFields(complete, 60000), []);
  // A walk-in bill with nothing: all three, in screen order; blank text counts as missing.
  assert.deepEqual(fillableFields({ name: "  ", address: "\n ", state_code: "" }, 60000), ["name", "address", "state_code"]);
  assert.deepEqual(fillableFields(null, 60000), ["name", "address", "state_code"]);
});

test("the original's details stay; only the fillable ones are taken", () => {
  const original = { name: "Ravi Kumar", gstin: null, business_name: null, address: null, state_code: null };
  const fills = { name: "Someone Else", gstin: "29ABCDE1234F1Z5", business_name: "X", address: " 12 MG Road \n\n Bengaluru ", state_code: "29" };
  assert.deepEqual(filledBuyer(original, fills, 50000), {
    name: "Ravi Kumar",
    gstin: null,
    business_name: null,
    address: " 12 MG Road \n\n Bengaluru ",
    state_code: "29",
  });
  // Below ₹50,000 nothing is filled.
  assert.deepEqual(filledBuyer(original, fills, 1000), original);
  // The body sends only the filled fields, cleaned the server's way.
  assert.deepEqual(exchangeBuyerBody(original, fills, 50000), { buyer_address: "12 MG Road\nBengaluru", buyer_state_code: "29" });
  assert.deepEqual(exchangeBuyerBody(original, fills, 1000), {});
  assert.deepEqual(exchangeBuyerBody(null, { name: " Asha ", address: "", state_code: "" }, 60000), { buyer_name: "Asha" });
  // The rules read the merged buyer.
  assert.equal(firstBuyerProblem(filledBuyer(original, { address: "12 MG Road" }, 50000), 50000), "Enter the buyer's state");
  assert.equal(firstBuyerProblem(filledBuyer(original, fills, 50000), 50000), null);
});
