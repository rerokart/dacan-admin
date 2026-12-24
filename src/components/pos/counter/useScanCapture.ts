"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { shortcutMode, type ShortcutMode } from "./shortcuts";
import { OPEN_LAYERS } from "./usePosShortcuts";
import {
  CHAR_GAP_MS,
  EMPTY_BURST,
  QUIET_MS,
  captureKind,
  endBurst,
  feedBurst,
  insertText,
  tickBurst,
  type BurstState,
  type CaptureKind,
  type EndedRun,
} from "./scanBurst";
import { holdScan } from "./heldScans";

type UseScanCaptureOptions = {
  /** The page's screen: the bill, the open list, Payment or done (another window on top is found in the DOM) */
  mode: Exclude<ShortcutMode, "modal">;
  /** The scan box: a run on the bill that wasn't a scanner is typed into it */
  scanInputRef: React.RefObject<HTMLInputElement | null>;
  /** Scans a code onto the current bill; the promise settles when the add (or the miss) is done */
  scan: (code: string) => Promise<void> | void;
  /** A scan arrived while the held queue was full */
  onRefused: (code: string) => void;
};

/** Where the current run started: how it is caught, the box it landed in, and that box before the run. */
type RunInfo = {
  kind: CaptureKind;
  input: HTMLInputElement | null;
  before: { value: string; start: number; end: number } | null;
};

/** Sets a box's text the way typing would, so React's onChange follows (native setter, then an input event). */
function setBoxText(input: HTMLInputElement, value: string, start: number, end = start) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  if (!setter) return;
  setter.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  try {
    input.setSelectionRange(start, end);
  } catch {
    // Some input types have no selection.
  }
}

/** Swallows a key: no default action, and no other listener (the box's own Enter, the shortcuts) sees it. */
function swallow(event: KeyboardEvent) {
  event.preventDefault();
  event.stopPropagation();
}

/**
 * Global scan capture (plan "Global scan capture"). A capture-phase keydown listener on window tells a
 * scanner's burst from typing (scanBurst) wherever the focus is:
 * - nothing focused on the bill: the whole burst is collected and scanned; the cursor goes to the scan box.
 * - another single-line box: from the 4th fast character on, the keys are held; at the Enter the box gets
 *   its text back and the code is scanned.
 * - Payment, the done screen or another window: the Enter is swallowed (a burst never completes a sale or
 *   prints) and the code is held (at most 10). Held codes are scanned, in order, as soon as the bill is
 *   back with nothing on top (New sale, Payment Back, a window closed).
 * A fast run that wasn't a burst gets its held characters back. Paste and autofill send no keys.
 */
export function useScanCapture({ mode, scanInputRef, scan, onRefused }: UseScanCaptureOptions) {
  // Read by the listener and timers only. Updated in a layout effect, so a DOM change seen by the
  // MutationObserver (a microtask after the commit) already reads this render's screen.
  const latest = useRef({ mode, scanInputRef, scan, onRefused });
  useLayoutEffect(() => {
    latest.current = { mode, scanInputRef, scan, onRefused };
  });

  const [held, setHeld] = useState<readonly string[]>([]);
  // The last code refused because the queue was full; cleared when the queue empties.
  const [refused, setRefused] = useState<string | null>(null);
  const heldRef = useRef<readonly string[]>([]);
  const setQueue = useCallback((queue: readonly string[]) => {
    heldRef.current = queue;
    setHeld(queue);
    if (queue.length === 0) setRefused(null);
  }, []);

  /** Scans the codes one after another, so they go on the bill in the order they were scanned. */
  const scanInOrder = useCallback((codes: readonly string[]) => {
    void codes.reduce<Promise<void>>(
      (previous, code) => previous.then(() => latest.current.scan(code)),
      Promise.resolve()
    );
  }, []);

  /** The bill with nothing on top: the held codes go on it now. */
  const flushHeld = useCallback(() => {
    if (heldRef.current.length === 0) return;
    const { mode: base } = latest.current;
    if (base !== "bill" && base !== "dropdown") return;
    if (document.querySelectorAll(OPEN_LAYERS).length > 0) return;
    const codes = heldRef.current;
    setQueue([]);
    scanInOrder(codes);
  }, [setQueue, scanInOrder]);

  useEffect(() => {
    const burst = { current: EMPTY_BURST as BurstState };
    let run: RunInfo | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const scanBox = () => latest.current.scanInputRef.current;
    /** Typed into the scan box as if by hand (the box's onChange runs at once), with the cursor at its end. */
    const typeIntoScanBox = (text: string) => {
      const box = scanBox();
      if (!box) return;
      box.focus();
      const next = box.value + text;
      setBoxText(box, next, next.length);
    };

    const clearTimer = () => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
    };

    /** A run that wasn't a burst: the held characters go back where they belong. */
    const settle = (ended: EndedRun, info: RunInfo | null) => {
      if (!info) return;
      if (info.kind === "buffer") {
        if (ended.text) typeIntoScanBox(ended.text);
        return;
      }
      if (info.kind === "field" && ended.held && info.input?.isConnected) {
        const input = info.input;
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? start;
        const next = insertText(input.value, start, end, ended.held);
        setBoxText(input, next.value, next.caret);
      }
      // loose: nothing typed them, so nothing comes back.
    };

    const endRun = () => {
      clearTimer();
      const { ended } = endBurst(burst.current);
      burst.current = EMPTY_BURST;
      if (ended) settle(ended, run);
      run = null;
    };

    const onQuiet = () => {
      timer = null;
      const { state, released } = tickBurst(burst.current, performance.now());
      if (!released) {
        if (state.run) timer = setTimeout(onQuiet, QUIET_MS + 1);
        return;
      }
      burst.current = state;
      settle(released, run);
      run = null;
    };

    /** A burst's code: scanned now on the bill (after any held ones), else held for the next bill. */
    const deliver = (code: string, info: RunInfo | null, screen: ShortcutMode) => {
      if (info?.kind === "field" && info.before && info.input?.isConnected) {
        const { value, start, end } = info.before;
        if (info.input.value !== value) setBoxText(info.input, value, start, end);
      }
      if (screen === "bill" || screen === "dropdown") {
        if (info?.kind === "buffer") scanBox()?.focus();
        const codes = [...heldRef.current, code];
        if (heldRef.current.length) setQueue([]);
        scanInOrder(codes);
        return;
      }
      const next = holdScan(heldRef.current, code);
      if (next.accepted) {
        setQueue(next.queue);
        return;
      }
      setRefused(code);
      latest.current.onRefused(code);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const screen = shortcutMode(latest.current.mode, document.querySelectorAll(OPEN_LAYERS).length);
      const last = burst.current.last;
      const inRun = burst.current.run !== "" && last !== null && event.timeStamp - last <= CHAR_GAP_MS;
      const kind = captureKind(target, screen, event.key, inRun);
      const input = target instanceof HTMLInputElement ? target : null;

      // A run belongs to one place: a key somewhere else (or not caught) ends it first.
      if (run && (run.kind !== kind || (kind === "field" && run.input !== input))) endRun();
      // A held key's repeat or a shortcut with a modifier is never a scanner.
      if (kind === "off" || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
        if (burst.current.run) endRun();
        return;
      }

      const before = run;
      const previous = burst.current;
      const { state, step } = feedBurst(previous, event.key, event.timeStamp);
      burst.current = state;
      if (step.type === "type" && step.ended) settle(step.ended, before);
      // (Shift and the like come back with the same state: they never start a run.)
      if (state !== previous && state.run.length === 1) {
        // The first character of a new run: remember the box as it was before this key lands in it.
        run = {
          kind,
          input,
          before: input
            ? { value: input.value, start: input.selectionStart ?? input.value.length, end: input.selectionEnd ?? input.value.length }
            : null,
        };
      } else if (!state.run) {
        run = null;
      }

      switch (step.type) {
        case "type":
        case "confirm":
          // Nothing focused on the bill: every character of the run waits (none lands anywhere).
          if (kind === "buffer" && state.run) swallow(event);
          break;
        case "hold":
          swallow(event);
          break;
        case "done":
          swallow(event);
          deliver(step.code, before, screen);
          break;
      }

      clearTimer();
      if (burst.current.run) timer = setTimeout(onQuiet, QUIET_MS + 1);
    };

    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      clearTimer();
    };
  }, [setQueue, scanInOrder]);

  // Back on the bill (New sale, Payment Back): the held codes go on it, once the window has left the DOM.
  useEffect(() => {
    const timer = setTimeout(flushHeld, 0);
    return () => clearTimeout(timer);
  }, [mode, flushHeld]);

  // A window on top of the bill (New customer, a confirm) closed: watch the DOM only while codes wait.
  const hasHeld = held.length > 0;
  useEffect(() => {
    if (!hasHeld) return;
    const observer = new MutationObserver(() => flushHeld());
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [hasHeld, flushHeld]);

  return { held, refused };
}
