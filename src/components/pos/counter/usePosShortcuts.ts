"use client";

import { useEffect, useRef } from "react";
import { fieldKindOf, posShortcut, shortcutMode, type FieldKind, type PosAction, type ShortcutMode } from "./shortcuts";

/** What a shortcut handler gets: the key and the focused element as the map saw them. */
export type ShortcutContext = {
  key: string;
  field: FieldKind;
  target: HTMLElement | null;
  /** A held key's repeat */
  repeat: boolean;
};

export type ShortcutHandlers = Partial<Record<PosAction, (context: ShortcutContext) => void>>;

type UsePosShortcutsOptions = {
  /** The page's screen at the moment of the key: the bill, the open list, Payment or done */
  mode: Exclude<ShortcutMode, "modal">;
  /** One handler per action; an action without a handler leaves its key to the browser */
  handlers: ShortcutHandlers;
};

/** Every open window: the shared Modal (class "modal") and the confirm dialog (aria-modal). */
export const OPEN_LAYERS = ".modal, [aria-modal='true']";

/** The focused field's text is empty (anything that isn't a text field counts as empty). */
function isEmptyField(target: HTMLElement | null): boolean {
  if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return target.value === "";
  return true;
}

/**
 * One keydown listener on window for the counter. It classifies the focused element by its
 * data-pos-field tag, asks posShortcut, and when a handled action comes back calls preventDefault and
 * runs it. A key some field already handled (defaultPrevented), a key during IME composition, and
 * any key while another window is on top are left alone. Removed when the page unmounts.
 */
export function usePosShortcuts({ mode, handlers }: UsePosShortcutsOptions) {
  // Read by the listener only, so it always sees this render's screen and handlers.
  const latest = useRef({ mode, handlers });
  useEffect(() => {
    latest.current = { mode, handlers };
  });

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      const field = fieldKindOf(target);
      const { mode: base, handlers: run } = latest.current;
      const action = posShortcut({
        key: event.key,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        meta: event.metaKey,
        shift: event.shiftKey,
        repeat: event.repeat,
        field,
        fieldEmpty: isEmptyField(target),
        mode: shortcutMode(base, document.querySelectorAll(OPEN_LAYERS).length),
      });
      const handler = action ? run[action] : undefined;
      if (!handler) return;
      event.preventDefault();
      handler({ key: event.key, field, target, repeat: event.repeat });
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
