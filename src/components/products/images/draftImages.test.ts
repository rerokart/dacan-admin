import { test } from "node:test";
import assert from "node:assert/strict";
import {
  type DraftImage,
  createBlocker,
  draftSlotsLeft,
  moveDraft,
  primaryKey,
  removeDraft,
  setDraftAlt,
  starDraft,
  toCreateImages,
} from "./draftImages";

const uploaded = (n: number) => ({
  image_url: `https://cdn/x${n}.webp`,
  thumb_url: `https://cdn/x${n}-thumb.webp`,
  card_url: `https://cdn/x${n}-card.webp`,
  width: 1600,
  height: 1600,
});

const draft = (key: string, over: Partial<DraftImage> = {}): DraftImage => ({
  key,
  fileName: `${key}.jpg`,
  previewUrl: `blob:${key}`,
  status: "done",
  uploaded: uploaded(Number(key.replace(/\D/g, "")) || 0),
  altText: "",
  starred: false,
  ...over,
});

test("primary is the starred draft, else the first", () => {
  assert.equal(primaryKey([]), null);
  assert.equal(primaryKey([draft("a1"), draft("a2")]), "a1");
  assert.equal(primaryKey([draft("a1"), draft("a2", { starred: true })]), "a2");
});

test("every draft takes a slot out of 8, failed and uploading too", () => {
  assert.equal(draftSlotsLeft([]), 8);
  assert.equal(
    draftSlotsLeft([draft("a1"), draft("a2", { status: "failed" }), draft("a3", { status: "uploading" })]),
    5
  );
  assert.equal(draftSlotsLeft(Array.from({ length: 9 }, (_, i) => draft(`a${i}`))), 0);
});

test("move puts a draft at another place and ignores bad indexes", () => {
  const list = [draft("a1"), draft("a2"), draft("a3")];
  assert.deepEqual(moveDraft(list, 0, 2).map((d) => d.key), ["a2", "a3", "a1"]);
  assert.deepEqual(moveDraft(list, 2, 0).map((d) => d.key), ["a3", "a1", "a2"]);
  assert.equal(moveDraft(list, 0, 3), list);
  assert.equal(moveDraft(list, -1, 0), list);
  assert.equal(moveDraft(list, 1, 1), list);
});

test("star moves the star to one draft only", () => {
  const list = starDraft([draft("a1", { starred: true }), draft("a2"), draft("a3")], "a3");
  assert.deepEqual(list.map((d) => d.starred), [false, false, true]);
  assert.equal(primaryKey(list), "a3");
});

test("removing the starred draft makes the first remaining one primary", () => {
  const list = removeDraft([draft("a1"), draft("a2", { starred: true }), draft("a3")], "a2");
  assert.deepEqual(list.map((d) => d.key), ["a1", "a3"]);
  assert.equal(primaryKey(list), "a1");
});

test("alt text is set on one draft and cut at 150 characters", () => {
  const list = setDraftAlt([draft("a1"), draft("a2")], "a2", "x".repeat(200));
  assert.equal(list[0].altText, "");
  assert.equal(list[1].altText.length, 150);
});

test("create is blocked while photos upload or after a failed upload", () => {
  assert.equal(createBlocker([]), null);
  assert.equal(createBlocker([draft("a1")]), null);
  assert.equal(
    createBlocker([draft("a1", { status: "uploading" })]),
    "Wait for 1 photo to finish uploading."
  );
  assert.equal(
    createBlocker([draft("a1", { status: "uploading" }), draft("a2", { status: "uploading" }), draft("a3", { status: "failed" })]),
    "Wait for 2 photos to finish uploading."
  );
  assert.equal(
    createBlocker([draft("a1"), draft("a2", { status: "failed" })]),
    "1 photo failed to upload. Retry or remove it."
  );
  assert.equal(
    createBlocker([draft("a1", { status: "failed" }), draft("a2", { status: "failed" })]),
    "2 photos failed to upload. Retry or remove them."
  );
});

test("create payload: nothing for no photos", () => {
  assert.deepEqual(toCreateImages([]), []);
});

test("create payload: list order kept, first typed main, alt trimmed or null", () => {
  const images = toCreateImages([draft("a1", { altText: "  Front view  " }), draft("a2"), draft("a3", { altText: "   " })]);
  assert.deepEqual(images, [
    { ...uploaded(1), alt_text: "Front view", image_type: "main" },
    { ...uploaded(2), alt_text: null, image_type: null },
    { ...uploaded(3), alt_text: null, image_type: null },
  ]);
});

test("create payload: the starred photo goes first, the rest keep their order", () => {
  const images = toCreateImages([draft("a1"), draft("a2"), draft("a3", { starred: true }), draft("a4")]);
  assert.deepEqual(
    images.map((i) => i.image_url),
    ["https://cdn/x3.webp", "https://cdn/x1.webp", "https://cdn/x2.webp", "https://cdn/x4.webp"]
  );
  assert.equal(images[0].image_type, "main");
  assert.equal(images.filter((i) => i.image_type === "main").length, 1);
});

test("create payload: only uploaded photos; a starred failed one falls back to the first done", () => {
  const images = toCreateImages([
    draft("a1", { status: "uploading", uploaded: undefined }),
    draft("a2"),
    draft("a3", { status: "failed", uploaded: undefined, starred: true }),
    draft("a4"),
  ]);
  assert.deepEqual(images.map((i) => i.image_url), ["https://cdn/x2.webp", "https://cdn/x4.webp"]);
  assert.equal(images[0].image_type, "main");
});
