// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_BURST,
  captureKind,
  endBurst,
  feedBurst,
  insertText,
  tickBurst,
  type BurstState,
  type BurstStep,
} from "./scanBurst";

/** Feeds the keys [key, time] in order and returns every step and the last state. */
function run(keys: [string, number][], start: BurstState = EMPTY_BURST) {
  let state = start;
  const steps: BurstStep[] = [];
  for (const [key, time] of keys) {
    const next = feedBurst(state, key, time);
    state = next.state;
    steps.push(next.step);
  }
  return { state, steps };
}

/** The characters of `text`, `gap` ms apart from `start`. */
const typed = (text: string, gap: number, start = 1000): [string, number][] =>
  [...text].map((ch, i) => [ch, start + i * gap]);

test("scanBurst: a 13-digit burst at 8 ms with Enter is a burst", () => {
  const keys = typed("8901234567893", 8);
  const lastTime = keys[keys.length - 1][1];
  const { steps, state } = run([...keys, ["Enter", lastTime + 8]]);
  assert.deepEqual(steps.at(-1), { type: "done", code: "8901234567893", leaked: 4 });
  assert.deepEqual(state, EMPTY_BURST);
});

test("scanBurst: the first three characters are typed, the 4th confirms, the rest are held", () => {
  const { steps } = run(typed("8901234", 8));
  assert.deepEqual(
    steps.map((s) => s.type),
    ["type", "type", "type", "confirm", "hold", "hold", "hold"]
  );
});

test("scanBurst: the leaked count is 4", () => {
  const keys = typed("ABC-123456", 10);
  const { steps } = run([...keys, ["Enter", keys[keys.length - 1][1] + 20]]);
  const done = steps.at(-1);
  assert.equal(done?.type, "done");
  assert.equal(done?.type === "done" ? done.leaked : -1, 4);
});

test("scanBurst: a human 120 ms run is typing", () => {
  const keys = typed("hinge", 120);
  const { steps } = run([...keys, ["Enter", keys[keys.length - 1][1] + 120]]);
  for (const step of steps) assert.equal(step.type, "type");
  // Nothing was ever held, so nothing comes back.
  for (const step of steps) assert.equal(step.type === "type" ? step.ended?.held ?? "" : "", "");
});

test("scanBurst: 5 fast characters and Enter is not a burst; the held 5th comes back", () => {
  const keys = typed("12345", 8);
  const { steps, state } = run([...keys, ["Enter", keys[keys.length - 1][1] + 8]]);
  assert.deepEqual(steps.at(-1), { type: "type", ended: { text: "12345", held: "5" } });
  assert.deepEqual(state, EMPTY_BURST);
});

test("scanBurst: a burst without Enter is released after 100 ms", () => {
  const keys = typed("89012345", 8);
  const last = keys[keys.length - 1][1];
  const { state } = run(keys);
  // Not yet at 100 ms.
  assert.equal(tickBurst(state, last + 100).released, null);
  const after = tickBurst(state, last + 101);
  assert.deepEqual(after.released, { text: "89012345", held: "2345" });
  assert.deepEqual(after.state, EMPTY_BURST);
});

test("scanBurst: a quiet run that never confirmed ends with nothing held", () => {
  const { state } = run(typed("ab", 8));
  assert.deepEqual(tickBurst(state, 2000).released, { text: "ab", held: "" });
  assert.equal(tickBurst(EMPTY_BURST, 2000).released, null);
});

test("scanBurst: a pause in the middle breaks it", () => {
  // 3 fast, a 60 ms pause, 3 fast, Enter: neither part has 6 characters.
  const first = typed("123", 8, 1000);
  const second = typed("456", 8, 1016 + 60);
  const { steps } = run([...first, ...second, ["Enter", 1076 + 16 + 8]]);
  // The 4th key starts a new run and ends the first one (nothing of it was held).
  assert.deepEqual(steps[3], { type: "type", ended: { text: "123", held: "" } });
  assert.deepEqual(steps.at(-1), { type: "type", ended: { text: "456", held: "" } });
});

test("scanBurst: after a pause only the new run is the code", () => {
  const first = typed("12345", 8, 1000);
  const second = typed("8901234", 8, 1032 + 50);
  const end = second[second.length - 1][1];
  const { steps } = run([...first, ...second, ["Enter", end + 8]]);
  // The pause ends the first run: its held 5th character goes back.
  assert.deepEqual(steps[5], { type: "type", ended: { text: "12345", held: "5" } });
  assert.deepEqual(steps.at(-1), { type: "done", code: "8901234", leaked: 4 });
});

test("scanBurst: the Enter must come within 80 ms", () => {
  const keys = typed("8901234567", 8);
  const last = keys[keys.length - 1][1];
  const onTime = run([...keys, ["Enter", last + 80]]).steps.at(-1);
  assert.equal(onTime?.type, "done");
  const late = run([...keys, ["Enter", last + 81]]).steps.at(-1);
  assert.deepEqual(late, { type: "type", ended: { text: "8901234567", held: "234567" } });
});

test("scanBurst: two bursts back to back give two codes", () => {
  const a = typed("1111111", 8, 1000);
  const aEnd = a[a.length - 1][1] + 8;
  const b = typed("2222222", 8, aEnd + 10);
  const bEnd = b[b.length - 1][1] + 8;
  const { steps } = run([...a, ["Enter", aEnd], ...b, ["Enter", bEnd]]);
  const done = steps.filter((s) => s.type === "done");
  assert.deepEqual(done, [
    { type: "done", code: "1111111", leaked: 4 },
    { type: "done", code: "2222222", leaked: 4 },
  ]);
});

test("scanBurst: Shift between characters is ignored (scanners send it for capitals)", () => {
  const { steps } = run([
    ["Shift", 1000],
    ["A", 1004],
    ["Shift", 1008],
    ["B", 1012],
    ["1", 1020],
    ["2", 1028],
    ["3", 1036],
    ["4", 1044],
    ["Enter", 1052],
  ]);
  assert.deepEqual(steps.at(-1), { type: "done", code: "AB1234", leaked: 4 });
});

test("scanBurst: another key (Backspace, Tab, an arrow) ends the run", () => {
  const { steps, state } = run([...typed("12345", 8), ["Backspace", 1040]]);
  assert.deepEqual(steps.at(-1), { type: "type", ended: { text: "12345", held: "5" } });
  assert.deepEqual(state, EMPTY_BURST);
});

test("scanBurst: endBurst gives the run back and empties the state", () => {
  const { state } = run(typed("123456", 8));
  assert.deepEqual(endBurst(state), { state: EMPTY_BURST, ended: { text: "123456", held: "56" } });
  assert.deepEqual(endBurst(EMPTY_BURST), { state: EMPTY_BURST, ended: null });
});

test("scanBurst: Enter with no run is plain typing", () => {
  assert.deepEqual(feedBurst(EMPTY_BURST, "Enter", 5).step, { type: "type" });
});

test("insertText: puts text at the caret or over the selection", () => {
  assert.deepEqual(insertText("12", 2, 2, "34"), { value: "1234", caret: 4 });
  assert.deepEqual(insertText("1.5", 0, 3, "2"), { value: "2", caret: 1 });
  assert.deepEqual(insertText("ab", 1, 1, "X"), { value: "aXb", caret: 2 });
  // A selection past the end is clamped.
  assert.deepEqual(insertText("ab", 9, 9, "c"), { value: "abc", caret: 3 });
});

/** A minimal element for captureKind. */
const el = (tagName: string, attrs: Record<string, string> = {}, isContentEditable = false) => ({
  tagName,
  isContentEditable,
  getAttribute: (name: string) => attrs[name] ?? null,
});

test("captureKind: the scan box keeps its own Enter path", () => {
  assert.equal(captureKind(el("INPUT", { "data-pos-field": "scan" }), "bill", "1"), "off");
  assert.equal(captureKind(el("INPUT", { "data-pos-field": "scan" }), "dropdown", "1"), "off");
});

test("captureKind: multi-line fields, selects and contenteditable are never captured", () => {
  assert.equal(captureKind(el("TEXTAREA"), "bill", "1"), "off");
  assert.equal(captureKind(el("SELECT"), "bill", "1"), "off");
  assert.equal(captureKind(el("DIV", {}, true), "modal", "1"), "off");
});

test("captureKind: single-line text fields (tagged or not) on any screen are fields", () => {
  for (const tag of ["qty", "phone", "coupon", "buyer", "money", "reference"]) {
    assert.equal(captureKind(el("INPUT", { "data-pos-field": tag }), "bill", "1"), "field");
  }
  assert.equal(captureKind(el("INPUT", { "data-pos-field": "money" }), "payment", "1"), "field");
  // The New customer and Email windows' own boxes carry no tag.
  assert.equal(captureKind(el("INPUT", { type: "email" }), "modal", "1"), "field");
  assert.equal(captureKind(el("INPUT"), "done", "1"), "field");
});

test("captureKind: nothing focused collects the whole burst on the bill, else lets the first keys through", () => {
  assert.equal(captureKind(null, "bill", "1"), "buffer");
  assert.equal(captureKind(el("BODY"), "dropdown", "1"), "buffer");
  assert.equal(captureKind(el("DIV", { "data-pos-field": "row" }), "bill", "1"), "buffer");
  assert.equal(captureKind(el("INPUT", { type: "checkbox" }), "bill", "1"), "buffer");
  assert.equal(captureKind(el("BUTTON"), "payment", "1"), "loose");
  assert.equal(captureKind(el("BUTTON"), "done", "1"), "loose");
  assert.equal(captureKind(el("DIV", { "aria-modal": "true" }), "modal", "1"), "loose");
});

test("captureKind: + and - on a bill row stay the row's keys", () => {
  const row = el("DIV", { "data-pos-field": "row" });
  assert.equal(captureKind(row, "bill", "+"), "off");
  assert.equal(captureKind(row, "bill", "-"), "off");
  assert.equal(captureKind(el("BODY"), "bill", "-"), "buffer");
});

test("captureKind: Space on a focused button, link or tick presses it (never held for the scan box)", () => {
  for (const control of [el("BUTTON"), el("A"), el("INPUT", { type: "checkbox" }), el("DIV", { role: "button" })]) {
    assert.equal(captureKind(control, "bill", " "), "off", control.tagName);
    assert.equal(captureKind(control, "dropdown", " "), "off", control.tagName);
  }
  // Other keys on a button still go to the scan box, and Space with nothing focused still buffers.
  assert.equal(captureKind(el("BUTTON"), "bill", "h"), "buffer");
  assert.equal(captureKind(null, "bill", " "), "buffer");
  assert.equal(captureKind(el("BODY"), "bill", " "), "buffer");
  // A space inside a scanner's run that is already going stays in the run.
  assert.equal(captureKind(el("BUTTON"), "bill", " ", true), "buffer");
});
