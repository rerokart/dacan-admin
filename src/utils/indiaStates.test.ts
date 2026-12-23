// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { gstinMatchesState, INDIA_STATES, stateName } from "./indiaStates";

test("codes are unique two-digit strings", () => {
  const codes = INDIA_STATES.map((s) => s.code);
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) assert.match(code, /^[0-9]{2}$/);
});

test("exactly 37 entries in code order, 25 and 28 absent", () => {
  const expected = [
    ...Array.from({ length: 24 }, (_, i) => String(i + 1).padStart(2, "0")),
    "26",
    "27",
    ...Array.from({ length: 10 }, (_, i) => String(i + 29)),
    "97",
  ];
  assert.equal(INDIA_STATES.length, 37);
  assert.deepEqual(
    INDIA_STATES.map((s) => s.code),
    expected,
  );
  assert.equal(stateName("25"), null);
  assert.equal(stateName("28"), null);
});

test("spot checks", () => {
  assert.equal(stateName("29"), "Karnataka");
  assert.equal(stateName("33"), "Tamil Nadu");
  assert.equal(stateName("07"), "Delhi");
  assert.equal(stateName("09"), "Uttar Pradesh");
  assert.equal(stateName("37"), "Andhra Pradesh");
  assert.equal(stateName("38"), "Ladakh");
  assert.equal(stateName("26"), "Dadra and Nagar Haveli and Daman and Diu");
  assert.equal(stateName("97"), "Other Territory");
});

test("unknown codes have no name", () => {
  assert.equal(stateName("9"), null);
  assert.equal(stateName("99"), null);
  assert.equal(stateName(""), null);
});

test("GSTIN and state match on the first two digits (Review Focus 5)", () => {
  assert.equal(gstinMatchesState("29ABCDE1234F1Z5", "29"), true);
  assert.equal(gstinMatchesState("29ABCDE1234F1Z5", "33"), false);
  assert.equal(gstinMatchesState("09ABCDE1234F1Z5", "09"), true);
  assert.equal(gstinMatchesState("09ABCDE1234F1Z5", "9"), false);
});

test("retired GSTIN codes match their current state (user decision 2026-12-23)", () => {
  assert.equal(gstinMatchesState("25ABCDE1234F1Z5", "26"), true);
  assert.equal(gstinMatchesState("25ABCDE1234F1Z5", "25"), false);
  assert.equal(gstinMatchesState("28ABCDE1234F1Z5", "37"), true);
  assert.equal(gstinMatchesState("28ABCDE1234F1Z5", "36"), false);
});
