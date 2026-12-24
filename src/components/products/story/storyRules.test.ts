import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanYoutubeUrl,
  moveId,
  storyCountText,
  storyPublishHint,
  storyVideoProblem,
  youtubeId,
  youtubeThumbnail,
} from "./storyRules";

const ID = "dQw4w9WgXcQ";
const CLEAN = `https://www.youtube.com/watch?v=${ID}`;

test("accepted YouTube forms give the video id", () => {
  for (const url of [
    `https://www.youtube.com/watch?v=${ID}`,
    `http://youtube.com/watch?v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://www.youtube.com/watch?feature=share&v=${ID}&t=42`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://youtube.com/embed/${ID}`,
    `  https://youtu.be/${ID}  `,
    // Pasted without the scheme: the form sends the clean https link.
    `youtu.be/${ID}`,
    `www.youtube.com/watch?v=${ID}`,
    // Trailing or doubled slashes: the server drops empty path parts.
    `https://youtu.be/${ID}/`,
    `https://www.youtube.com/shorts/${ID}/`,
    `https://youtube.com//embed/${ID}`,
    `https://www.youtube.com/watch/?v=${ID}`,
  ]) {
    assert.equal(youtubeId(url), ID, url);
    assert.equal(cleanYoutubeUrl(url), CLEAN, url);
  }
});

test("other links are refused", () => {
  for (const url of [
    "https://vimeo.com/12345",
    `https://evil.com/watch?v=${ID}`,
    `https://youtube.com.evil.com/watch?v=${ID}`,
    "https://www.youtube.com/watch?v=short",
    `https://www.youtube.com/watch?v=${ID}x`,
    `https://www.youtube.com/channel/${ID}`,
    `javascript:alert(1)//youtu.be/${ID}`,
    `ftp://youtu.be/${ID}`,
    // Same refusals as the server: two v values, extra path parts, a user name.
    `https://www.youtube.com/watch?v=${ID}&v=${ID}`,
    `https://youtu.be/${ID}/extra`,
    `https://www.youtube.com/shorts/${ID}/extra`,
    `https://user@youtu.be/${ID}`,
    "not a link",
  ]) {
    assert.equal(youtubeId(url), null, url);
    assert.equal(cleanYoutubeUrl(url), null, url);
  }
});

test("problem text: blank is fine, a bad link asks for YouTube", () => {
  assert.equal(storyVideoProblem(""), null);
  assert.equal(storyVideoProblem("   "), null);
  assert.equal(storyVideoProblem(`https://youtu.be/${ID}`), null);
  assert.equal(storyVideoProblem("https://vimeo.com/1"), "Paste a YouTube link");
});

test("thumbnail address", () => {
  assert.equal(youtubeThumbnail(ID), `https://img.youtube.com/vi/${ID}/hqdefault.jpg`);
});

test("moving a picture and the counter text", () => {
  assert.deepEqual(moveId(["a", "b", "c"], 0, 2), ["b", "c", "a"]);
  assert.deepEqual(moveId(["a", "b", "c"], 2, 1), ["a", "c", "b"]);
  assert.equal(storyCountText(3), "3 of 5");
  assert.equal(storyPublishHint(1), "Add one more picture, or delete this one, before publishing.");
  assert.equal(storyPublishHint(0), null);
  assert.equal(storyPublishHint(2), null);
});
