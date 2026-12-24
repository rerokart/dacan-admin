// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  POS_REPORT_DOWNLOADS,
  defaultPosRange,
  monthStart,
  posRangeProblem,
  posReportFileName,
} from "./posReportRules";

test("the range starts on the first day of the India month and ends India today", () => {
  assert.equal(monthStart("2026-12-24"), "2026-12-01");
  assert.equal(monthStart(""), "");
  // 18:40 UTC on 31 Dec is 1 Jan in India: a new month starts
  assert.deepEqual(defaultPosRange("2026-12-31T18:40:00Z"), { date_from: "2027-01-01", date_to: "2027-01-01" });
  assert.deepEqual(defaultPosRange("2026-12-24T06:00:00Z"), { date_from: "2026-12-01", date_to: "2026-12-24" });
});

test("range checks mirror the server", () => {
  assert.equal(posRangeProblem("2026-12-01", "2026-12-24"), null);
  assert.equal(posRangeProblem("2026-12-24", "2026-12-24"), null);
  assert.equal(posRangeProblem("", "2026-12-24"), "Choose a from date and a to date");
  assert.equal(posRangeProblem("2026-12-01", ""), "Choose a from date and a to date");
  assert.equal(posRangeProblem("2026-12-24", "2026-12-01"), "The to date must be on or after the from date");
  // 366 days is the most (2027 is not a leap year: 1 Jan 2027 to 1 Jan 2028 is 366 days)
  assert.equal(posRangeProblem("2027-01-01", "2028-01-01"), null);
  assert.equal(posRangeProblem("2027-01-01", "2028-01-02"), "Choose a date range of at most 366 days");
  assert.equal(posRangeProblem("2026-13-01", "2026-12-24"), "Choose a from date and a to date");
});

test("downloads and their file names", () => {
  assert.deepEqual(
    POS_REPORT_DOWNLOADS.map((r) => [r.key, r.label]),
    [
      ["daily-sales", "Daily sales"],
      ["returns", "Returns and credit notes"],
      ["cancelled-bills", "Cancelled bills"],
    ]
  );
  assert.equal(posReportFileName("returns", "2026-12-01", "2026-12-24"), "pos-returns-2026-12-01-to-2026-12-24.xlsx");
});
