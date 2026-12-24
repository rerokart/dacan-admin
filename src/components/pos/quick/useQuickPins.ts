"use client";

import { useCallback, useSyncExternalStore } from "react";
import { QUICK_PINS_KEY, readPins, removePin, togglePin, writePins, type PinOutcome, type QuickPin } from "./quickPins";

const listeners = new Set<() => void>();
// The last pins handed out, so a render gets the same array until the store changes.
let snapshot: QuickPin[] = [];
let snapshotRaw: string | null | undefined;
// Used when the storage is blocked, so pinning still works while the page is open.
let memory: QuickPin[] = [];
let blocked = false;

const storage = (): Storage | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const rawOf = (): string | null | undefined => {
  try {
    return storage()?.getItem(QUICK_PINS_KEY);
  } catch {
    return undefined;
  }
};

const read = (): QuickPin[] => {
  if (blocked) return memory;
  const raw = rawOf();
  if (raw === undefined) return memory;
  if (raw !== snapshotRaw) {
    snapshotRaw = raw;
    snapshot = readPins(storage());
  }
  return snapshot;
};

const save = (pins: QuickPin[]) => {
  memory = pins;
  writePins(pins, storage());
  // The write didn't stick (storage blocked or full): keep the pins in memory from now on.
  blocked = rawOf() !== JSON.stringify(pins);
  listeners.forEach((listener) => listener());
};

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  // Another tab pinned or unpinned: follow it.
  const onStorage = (e: StorageEvent) => {
    if (e.key === QUICK_PINS_KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onStorage);
  };
};

const EMPTY: QuickPin[] = [];
// The server render and the first client render show no pins (no hydration mismatch).
const serverSnapshot = () => EMPTY;

/**
 * The quick-item pins of this computer (`rk_pos_quick_items`), shared by every tab: `toggle` pins or
 * unpins (answering "full" at 12) and `remove` unpins. A blocked storage never throws.
 */
export function useQuickPins() {
  const pins = useSyncExternalStore(subscribe, read, serverSnapshot);

  const toggle = useCallback((pin: QuickPin): PinOutcome => {
    const result = togglePin(read(), pin);
    if (result.outcome === "added" || result.outcome === "removed") save(result.pins);
    return result.outcome;
  }, []);

  const remove = useCallback((pin: Pick<QuickPin, "productId" | "variantId">) => {
    const current = read();
    const next = removePin(current, pin.productId, pin.variantId);
    if (next !== current) save(next);
  }, []);

  return { pins, toggle, remove };
}
