// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import { formatIndiaDateTime, formatIndiaDay, fyDisplay, fyLabelOf, indiaToday } from "./indiaTime";

test("a bill at 18:40 UTC on 23 Dec is 24 Dec in India (Review Focus 3)", () => {
  assert.equal(formatIndiaDateTime("2026-12-23T18:40:00Z"), "24 Dec 2026, 12:10 am");
  assert.equal(indiaToday("2026-12-23T18:40:00Z"), "2026-12-24");
  assert.equal(indiaToday(new Date("2026-12-23T18:29:59Z")), "2026-12-23");
});

test("afternoon times and offsets", () => {
  assert.equal(formatIndiaDateTime("2026-12-23T10:00:00+00:00"), "23 Dec 2026, 3:30 pm");
  assert.equal(formatIndiaDateTime("2027-01-05T06:30:00Z"), "5 Jan 2027, 12:00 pm");
  assert.equal(formatIndiaDateTime("not a date"), "");
});

test("India day", () => {
  assert.equal(formatIndiaDay("2026-12-30T05:00:00Z"), "30 Dec 2026");
  assert.equal(formatIndiaDay("2027-01-04T19:00:00Z"), "5 Jan 2027");
});

test("today defaults to now", () => {
  assert.match(indiaToday(), /^\d{4}-\d{2}-\d{2}$/);
});

test("financial year turns at India midnight on 1 April", () => {
  assert.equal(fyLabelOf("2027-03-31T18:29:59Z"), "26-27");
  assert.equal(fyLabelOf("2027-03-31T18:30:00Z"), "27-28");
  assert.equal(fyLabelOf(new Date("2026-12-23T10:00:00Z")), "26-27");
  assert.equal(fyLabelOf("2099-06-01T00:00:00Z"), "99-00");
});

test("financial year display", () => {
  assert.equal(fyDisplay("26-27"), "2026-27");
  assert.equal(fyDisplay("99-00"), "2099-00");
});
