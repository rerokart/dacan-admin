"use client";

import React from "react";
import { isLooseUnit, shortUnit } from "@/utils/quantity";
import { MAX_PINS, QUICK_GAP, QUICK_TILE, QUICK_TILE_MIN, pinKey, splitPinLabel, type QuickPin } from "./quickPins";

export const GONE_NOTE = "This pinned item is no longer sold.";

type QuickItemsPanelProps = {
  pins: QuickPin[];
  /** Rows of tiles drawn (1 on short screens); more pins scroll inside them */
  rows: number;
  /** Pins that don't fit the rows drawn (they scroll into view) */
  more: number;
  editing: boolean;
  onEditingChange: (editing: boolean) => void;
  onTap: (pin: QuickPin) => void;
  onRemove: (pin: QuickPin) => void;
  /** The tile whose lookup is on its way */
  pendingKey: string | null;
  /** A tapped pin the search no longer lists ("This pinned item is no longer sold." with Unpin) */
  gone: QuickPin | null;
};

const HEAD = "text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted";

/**
 * The quick items under the bill, in the same pane: a 28 px label row with "Edit pins", then 44 px tiles
 * (six to a row at 1366, one row on short screens; more pins scroll inside). A tap looks the pin up again
 * and adds it; in edit mode every tile carries a 40 px remove button instead.
 */
export default function QuickItemsPanel({
  pins,
  rows,
  more,
  editing,
  onEditingChange,
  onTap,
  onRemove,
  pendingKey,
  gone,
}: QuickItemsPanelProps) {
  const tilesHeight = rows * QUICK_TILE + (rows - 1) * QUICK_GAP;

  return (
    <section
      aria-label="Quick items"
      className="relative z-30 shrink-0 border-t border-pos-rule-strong/15 bg-pos-paper px-3 pb-3 dark:border-pos-rule"
    >
      <div className="flex h-7 items-center gap-3">
        <h2 className={HEAD}>Quick items</h2>
        {pins.length > 0 && (
          <span className="font-numeral text-[13px] font-medium tabular-nums text-pos-muted" aria-label={`${pins.length} of ${MAX_PINS} pinned`}>
            {pins.length}/{MAX_PINS}
          </span>
        )}
        {more > 0 && (
          <span className="flex shrink-0 items-center gap-1 text-xs text-pos-muted">
            {more} more
            <svg aria-hidden="true" viewBox="0 0 12 12" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 4.5l3 3 3-3" />
            </svg>
            <span className="sr-only">: scroll the tiles</span>
          </span>
        )}
        {/* The tap answer when the pin is no longer sold; the region stays mounted so it is read. */}
        <p role="alert" className="flex min-w-0 flex-1 items-center gap-2 text-[13px] font-medium text-pos-error">
          {gone && (
            <>
              <span className="truncate" title={gone.label}>
                {GONE_NOTE}
              </span>
              <button
                type="button"
                onClick={() => onRemove(gone)}
                aria-label={`Unpin ${gone.label}`}
                className="pos-focus-ring -my-1 h-7 shrink-0 rounded-[4px] border border-pos-error/40 px-2 text-xs font-semibold text-pos-error transition-colors hover:bg-pos-error/10"
              >
                Unpin
              </button>
            </>
          )}
        </p>
        {pins.length > 0 && (
          <button
            type="button"
            aria-pressed={editing}
            onClick={() => onEditingChange(!editing)}
            className={`pos-focus-ring -mr-1 h-7 shrink-0 rounded-[4px] px-2 text-xs font-medium transition-colors ${
              editing ? "bg-pos-ink text-pos-ink-text hover:bg-pos-ink/85" : "text-pos-muted hover:bg-pos-rule/60 hover:text-pos-text"
            }`}
          >
            {editing ? "Done" : "Edit pins"}
          </button>
        )}
      </div>

      {pins.length === 0 ? (
        <p className="flex h-6 items-center text-[13px] text-pos-muted">
          Pin items from the search list (<span aria-hidden="true">☆</span>
          <span className="sr-only">star</span>) to see them here.
        </p>
      ) : (
        <ul
          aria-label={editing ? "Quick items: remove pins" : "Quick items: tap to add"}
          // 4 px of padding inside the scroller (taken back by the margin) keeps the focus rings in view.
          style={{ maxHeight: tilesHeight + 8, gridTemplateColumns: `repeat(auto-fill, minmax(${QUICK_TILE_MIN}px, 1fr))` }}
          className="-m-1 grid snap-y snap-mandatory scroll-p-1 gap-2 overflow-y-auto overscroll-contain p-1"
        >
          {pins.map((pin) => {
            const key = pinKey(pin);
            const pending = pendingKey === key;
            const unit = isLooseUnit(pin.unit) ? shortUnit(pin.unit) : "";
            const { name, variant } = splitPinLabel(pin);
            return (
              <li key={key} className="relative h-11 snap-start">
                <button
                  type="button"
                  disabled={editing}
                  aria-busy={pending || undefined}
                  title={pin.label}
                  onClick={() => onTap(pin)}
                  className={`pos-focus-ring group relative flex h-11 w-full items-center gap-1.5 overflow-hidden rounded-[4px] border border-pos-rule bg-pos-paper pl-2.5 text-left transition-[background-color,border-color,transform] duration-100 ${
                    editing
                      ? "cursor-default pr-10"
                      : "pr-2 hover:border-pos-muted/60 hover:bg-pos-flash active:translate-y-px"
                  }`}
                >
                  {/* A ledger tab: a short brand stripe on the left edge. */}
                  <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-sm bg-brand-500/70 group-hover:bg-brand-500" />
                  {variant ? (
                    // A size pin: the name on the first line, the size (what tells tiles apart) on the second.
                    <span className="flex min-w-0 flex-1 flex-col text-[13px] leading-4">
                      <span className="truncate font-medium text-pos-text">{name}</span>
                      <span className="truncate text-pos-muted">{variant}</span>
                    </span>
                  ) : (
                    <span className="line-clamp-2 min-w-0 flex-1 text-[13px] font-medium leading-4 text-pos-text">{name}</span>
                  )}
                  {unit && (
                    <span className="shrink-0 self-end pb-1 font-numeral text-[13px] font-semibold leading-4 text-pos-muted">
                      / {unit}
                    </span>
                  )}
                  {pending && (
                    <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[2px] bg-brand-500 motion-safe:animate-pulse" />
                  )}
                </button>
                {editing && (
                  <button
                    type="button"
                    onClick={() => onRemove(pin)}
                    aria-label={`Remove ${pin.label} from quick items`}
                    className="pos-focus-ring absolute right-0.5 top-0.5 flex h-10 w-10 items-center justify-center rounded-[4px] text-pos-muted transition-colors hover:bg-pos-error/10 hover:text-pos-error"
                  >
                    <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.2}>
                      <path strokeLinecap="round" d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
                    </svg>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
