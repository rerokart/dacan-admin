// Pure: tells a USB scanner's burst of keys from a person typing (plan "Global scan capture").
// Imports only the pure keyboard map, so `node --test` loads it directly.

import { fieldKindOf, type ShortcutMode } from "./shortcuts";

/** A burst has at least this many characters... */
export const BURST_MIN = 6;
/** ...each at most this long after the one before... */
export const CHAR_GAP_MS = 40;
/** ...and ends with Enter at most this long after the last character. */
export const ENTER_GAP_MS = 80;
/** A run quiet for longer than this without Enter is a person typing. */
export const QUIET_MS = 100;
/** From this character of a fast run on, the characters are held (the first ones already went to the field). */
export const CONFIRM_AT = 4;

/** The run of fast characters so far: its text, how many went to the field, and the last key's time. */
export type BurstState = { run: string; leaked: number; last: number | null };

export const EMPTY_BURST: BurstState = { run: "", leaked: 0, last: null };

/** A run that ended without being a burst: all its text, and the part that was held back from the field. */
export type EndedRun = { text: string; held: string };

export type BurstStep =
  /** Let the key through. `ended`: a run ended first; put its held text back before the key acts. */
  | { type: "type"; ended?: EndedRun }
  /** Let the key through: the 4th fast character. The run now looks like a scanner, so the next ones are held. */
  | { type: "confirm" }
  /** Hold the key (preventDefault): the run is a confirmed burst. */
  | { type: "hold" }
  /** The Enter of a burst: swallow it, take the `leaked` characters out of the field, and scan `code`. */
  | { type: "done"; code: string; leaked: number };

/** Keys a scanner may send between characters (Shift for capitals); they neither count nor break a run. */
const IGNORED: ReadonlySet<string> = new Set(["Shift", "CapsLock", "Control", "Alt", "AltGraph", "Meta", "NumLock"]);

/** One printable character (KeyboardEvent.key of a single code point, not a control character). */
const isPrintable = (key: string) => [...key].length === 1 && key >= " ";

const endedOf = (state: BurstState): EndedRun | null =>
  state.run ? { text: state.run, held: state.run.slice(state.leaked) } : null;

/** Ends the run now (another key, a modifier, a focus change): its text comes back, the state empties. */
export function endBurst(state: BurstState): { state: BurstState; ended: EndedRun | null } {
  return { state: EMPTY_BURST, ended: endedOf(state) };
}

/** The step for one key press at `time` (ms; KeyboardEvent.timeStamp). */
export function feedBurst(state: BurstState, key: string, time: number): { state: BurstState; step: BurstStep } {
  if (IGNORED.has(key)) return { state, step: { type: "type" } };

  if (key === "Enter") {
    const fast = state.last !== null && time - state.last <= ENTER_GAP_MS;
    if (fast && state.run.length >= BURST_MIN) {
      return { state: EMPTY_BURST, step: { type: "done", code: state.run, leaked: state.leaked } };
    }
    const ended = endedOf(state);
    return { state: EMPTY_BURST, step: ended ? { type: "type", ended } : { type: "type" } };
  }

  if (!isPrintable(key)) {
    const ended = endedOf(state);
    return { state: EMPTY_BURST, step: ended ? { type: "type", ended } : { type: "type" } };
  }

  // A character: it carries on the run when it comes fast enough, else it starts a new one.
  const continues = state.last !== null && time - state.last <= CHAR_GAP_MS;
  const ended = continues ? null : endedOf(state);
  const run = (continues ? state.run : "") + key;
  if (run.length < CONFIRM_AT) {
    const next = { run, leaked: run.length, last: time };
    return { state: next, step: ended ? { type: "type", ended } : { type: "type" } };
  }
  if (run.length === CONFIRM_AT) return { state: { run, leaked: CONFIRM_AT, last: time }, step: { type: "confirm" } };
  return { state: { run, leaked: state.leaked, last: time }, step: { type: "hold" } };
}

/** Called by a timer: a run quiet for over QUIET_MS ends, and its held text is released. */
export function tickBurst(state: BurstState, now: number): { state: BurstState; released: EndedRun | null } {
  if (state.last === null || now - state.last <= QUIET_MS) return { state, released: null };
  return { state: EMPTY_BURST, released: endedOf(state) };
}

/** A field's text with `text` typed over the selection [start, end), and the caret after it. */
export function insertText(value: string, start: number, end: number, text: string): { value: string; caret: number } {
  const from = Math.min(Math.max(start, 0), value.length);
  const to = Math.min(Math.max(end, from), value.length);
  return { value: value.slice(0, from) + text + value.slice(to), caret: from + text.length };
}

/** A minimal element shape, so captureKind is testable without a DOM. */
type ElementLike = { tagName: string; isContentEditable?: boolean; getAttribute(name: string): string | null };

/**
 * How a burst is caught where the key landed:
 * - off: not at all (the scan box's own Enter path; multi-line fields, selects, contenteditable; + and −
 *   on a bill row, which are the row's keys; Space on a focused button, link or tick, unless `inRun`:
 *   a fast run is already going).
 * - field: a single-line text box: the first characters land in it, the rest are held, and when the
 *   burst ends the box gets its text back.
 * - buffer: nothing focused on the bill: every character is held, so nothing lands anywhere; a run that
 *   isn't a burst is typed into the scan box afterwards.
 * - loose: nothing focused in Payment, the done screen or another window: the first characters go
 *   wherever they go (nothing types), the rest and the Enter are held.
 */
export type CaptureKind = "off" | "field" | "buffer" | "loose";

export function captureKind(
  element: ElementLike | null,
  screen: ShortcutMode,
  key: string,
  inRun = false
): CaptureKind {
  const name = element?.tagName.toUpperCase();
  if (name === "TEXTAREA" || name === "SELECT" || element?.isContentEditable) return "off";
  const field = fieldKindOf(element);
  if (field === "scan") return "off";
  if (name === "INPUT" && field !== "none") return "field";
  if (field === "row" && (key === "+" || key === "-")) return "off";
  // Space on a focused button, link or tick presses it; it starts no run (a space inside a scanner's
  // run that is already going stays in it).
  if (key === " " && !inRun && field === "none" && name && name !== "BODY" && name !== "HTML") return "off";
  return screen === "bill" || screen === "dropdown" ? "buffer" : "loose";
}
