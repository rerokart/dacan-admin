"use client";

import React from "react";
import type { BarAction } from "./shortcuts";

/** The bar's keys, in the order they show (the keys themselves are read by usePosShortcuts). */
export const SHORTCUT_KEYS: { action: BarAction; key: string; label: string; title: string }[] = [
  { action: "newSale", key: "F2", label: "New sale", title: "F2: start a new sale" },
  { action: "customer", key: "F3", label: "Customer", title: "F3: go to the customer phone box" },
  { action: "scan", key: "F4", label: "Scan", title: "F4: go to the scan box" },
  { action: "qty", key: "F6", label: "Qty", title: "F6: change the last line's quantity" },
  { action: "coupon", key: "F8", label: "Coupon", title: "F8: go to the coupon box" },
  { action: "charge", key: "F9", label: "Charge", title: "F9: charge this bill" },
  { action: "remove", key: "Del", label: "Remove line", title: "Del: remove the selected line" },
  { action: "back", key: "Esc", label: "Back", title: "Esc: back to the scan box" },
];

type ShortcutBarProps = {
  /** Actions that can run now; a missing or false one is dimmed (its title stays). */
  enabled: Partial<Record<BarAction, boolean>>;
  onAction: (action: BarAction) => void;
};

/**
 * The 40 px ink bar along the bottom: one button per key, so a mouse or a touch screen can use them too.
 * A dimmed button stays focusable and keeps its title; pressing it does nothing.
 */
export default function ShortcutBar({ enabled, onAction }: ShortcutBarProps) {
  return (
    <nav
      aria-label="Keyboard shortcuts"
      className="flex h-10 shrink-0 items-stretch gap-0.5 overflow-x-auto bg-pos-ink px-2 text-pos-ink-text [--pos-focus:var(--pos-ink-text)] [scrollbar-width:none]"
    >
      {SHORTCUT_KEYS.map(({ action, key, label, title }) => {
        const on = !!enabled[action];
        return (
          <button
            key={action}
            type="button"
            title={title}
            aria-keyshortcuts={key === "Del" ? "Delete" : key === "Esc" ? "Escape" : key}
            aria-disabled={!on}
            onClick={() => {
              if (on) onAction(action);
            }}
            className={`pos-focus-ring group flex h-10 shrink-0 items-center gap-2 rounded-md px-2.5 transition-colors ${
              on ? "hover:bg-white/[0.07]" : "cursor-default opacity-40"
            }`}
          >
            <kbd className="inline-flex h-6 min-w-8 items-center justify-center rounded border border-pos-ink-muted/70 px-1.5 font-numeral text-[13px] font-semibold leading-none tracking-wide text-pos-ink-text tabular-nums">
              {key}
            </kbd>
            <span className="whitespace-nowrap text-xs text-pos-ink-muted group-hover:text-pos-ink-text">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
