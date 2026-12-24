"use client";

import { useCallback, useSyncExternalStore } from "react";

/** Kept per computer (logout leaves it, like the print choice). "1" = open; anything else = closed. */
const KEY = "rk_pos_tax_open";

const listeners = new Set<() => void>();
// Used when the storage is blocked, so the toggle still works on this page.
let memory = false;

const read = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return memory;
  }
};

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  // Another tab changed it: follow it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
};

// The server render and the first client render both show the rows folded (no hydration mismatch).
const serverSnapshot = () => false;

/**
 * The totals' "Tax details" toggle, remembered in localStorage (`rk_pos_tax_open`, default closed).
 * A blocked storage never throws: the choice then lasts only while the page is open.
 */
export function useTaxDetailsOpen(): [boolean, (open: boolean) => void] {
  const open = useSyncExternalStore(subscribe, read, serverSnapshot);
  const setOpen = useCallback((next: boolean) => {
    memory = next;
    try {
      if (next) window.localStorage.setItem(KEY, "1");
      else window.localStorage.removeItem(KEY);
    } catch {
      // Storage blocked: the toggle can't be remembered.
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [open, setOpen];
}
