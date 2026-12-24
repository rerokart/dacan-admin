import { test } from "node:test";
import assert from "node:assert/strict";
import { cropExportType, cropOutputSize, formatBytes, savingsText, smallCropWarning } from "./imageMath";

test("bytes read as B, KB and MB", () => {
  assert.equal(formatBytes(900), "900 B");
  assert.equal(formatBytes(151_552), "148 KB");
  assert.equal(formatBytes(2_202_009), "2.1 MB");
  assert.equal(formatBytes(1_048_576), "1 MB");
});

test("savings line from the upload answer", () => {
  assert.equal(savingsText(2_202_009, 151_552), "2.1 MB → 148 KB");
  assert.equal(savingsText(undefined, 151_552), null);
  assert.equal(savingsText(2_202_009, null), null);
});

test("crop output: long edge at most 2000 px, never enlarged", () => {
  assert.deepEqual(cropOutputSize({ width: 4000, height: 3000 }), { width: 2000, height: 1500 });
  assert.deepEqual(cropOutputSize({ width: 3000, height: 4000 }), { width: 1500, height: 2000 });
  assert.deepEqual(cropOutputSize({ width: 1200, height: 900 }), { width: 1200, height: 900 });
  assert.deepEqual(cropOutputSize({ width: 2999.6, height: 2999.6 }), { width: 2000, height: 2000 });
});

test("small-picture warning: under 800 px wide for story, 600 px for gallery", () => {
  const message = "This picture is small and may look blurry";
  assert.equal(smallCropWarning(799, "story"), message);
  assert.equal(smallCropWarning(800, "story"), null);
  assert.equal(smallCropWarning(599, "gallery"), message);
  assert.equal(smallCropWarning(600, "gallery"), null);
});

test("export type: JPEG for photos, PNG where the source can be transparent", () => {
  assert.equal(cropExportType("image/jpeg"), "image/jpeg");
  assert.equal(cropExportType("image/png"), "image/png");
  assert.equal(cropExportType("image/webp"), "image/png");
  assert.equal(cropExportType("image/gif"), "image/png");
});
