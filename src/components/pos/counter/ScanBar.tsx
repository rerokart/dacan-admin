"use client";

import React from "react";
import type { ScanFlash, ScanNote } from "./useScanAdd";

type ScanBarProps = {
  inputRef: React.RefObject<HTMLInputElement | null>;
  search: string;
  onSearchChange: (text: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  note: ScanNote | null;
  /** A barcode is being looked up */
  scanning: boolean;
  /** The product search is on its way (the thin line under the box) */
  searching: boolean;
  flash: ScanFlash;
  /** The result list is showing (aria-expanded) */
  expanded: boolean;
  listId: string;
  activeOptionId?: string;
  /** Scans waiting for the next bill ("Scanned {code}. It goes on the next bill."), shown over the last add */
  heldNote?: string | null;
  /** The result list, drawn under the box and exactly as wide as the bill pane */
  children?: React.ReactNode;
  /** The row's columns (default SCAN_ROW_COLUMNS, the counter's main area); the exchange passes its own */
  layoutClass?: string;
};

/** The scan row's grid: the same two columns as the main area, so the box and its list line up with the bill. */
export const SCAN_ROW_COLUMNS = "lg:grid-cols-[minmax(0,1fr)_clamp(400px,34vw,600px)]";

/**
 * The 56 px scan row: a 48 px box that takes barcode scans and searches (an ARIA combobox), the result
 * list under it, and the status of the last scan or add at the right end, over the right column.
 */
export default function ScanBar({
  inputRef,
  search,
  onSearchChange,
  onKeyDown,
  note,
  scanning,
  searching,
  flash,
  expanded,
  listId,
  activeOptionId,
  heldNote,
  children,
  layoutClass = SCAN_ROW_COLUMNS,
}: ScanBarProps) {
  const okText = scanning ? "Looking up barcode..." : heldNote ? heldNote : note?.tone === "ok" ? note.text : "";
  const errorText = !scanning && note?.tone === "error" ? note.text : "";
  const shown = okText || errorText;

  return (
    <div className={`relative z-30 grid min-h-14 shrink-0 grid-cols-1 items-center gap-x-3 px-3 py-1 lg:py-0 ${layoutClass}`}>
      <div className="relative">
        <label htmlFor="pos-scan-box" className="sr-only">
          Scan barcode or search item
        </label>
        <div className="relative h-12">
          {/* A barcode glyph: this box is where the scanner types. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-pos-muted"
            fill="currentColor"
          >
            <rect x="3" y="5" width="1.6" height="14" />
            <rect x="6" y="5" width="0.8" height="14" />
            <rect x="8.4" y="5" width="2.2" height="14" />
            <rect x="12" y="5" width="0.8" height="14" />
            <rect x="14.2" y="5" width="1.6" height="14" />
            <rect x="17.4" y="5" width="0.8" height="14" />
            <rect x="19.6" y="5" width="1.4" height="14" />
          </svg>
          <input
            id="pos-scan-box"
            ref={inputRef}
            type="text"
            role="combobox"
            data-pos-field="scan"
            aria-expanded={expanded}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            aria-describedby="pos-scan-note"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="Scan barcode or search item (F4)"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={onKeyDown}
            className="pos-focus-ring h-12 w-full rounded-md border-2 border-pos-rule bg-pos-paper pl-11 pr-4 text-[15px] font-medium text-pos-text shadow-[inset_0_1px_0_rgb(16_24_40/0.04)] transition-colors placeholder:font-normal placeholder:text-pos-muted hover:border-pos-muted/50 focus:border-pos-focus focus:outline-none focus:ring-0"
          />
          {/* The border flash on a scan: green when found, red on a miss (240 ms; none with reduced motion). */}
          {flash.seq > 0 && (
            <span
              key={flash.seq}
              aria-hidden="true"
              className={`pointer-events-none absolute inset-0 rounded-md border-2 border-transparent ${
                flash.tone === "hit" ? "animate-pos-scan-hit" : "animate-pos-scan-miss"
              }`}
            />
          )}
          {searching && (
            <span aria-hidden="true" className="pointer-events-none absolute inset-x-[2px] bottom-[2px] h-[2px] rounded-full bg-brand-500" />
          )}
        </div>
        {children}
      </div>

      {/* The scan note: polite for adds and look-ups, assertive for misses. Both regions stay mounted. */}
      <div
        id="pos-scan-note"
        className={`flex min-w-0 items-center gap-2 text-[13px] leading-5 lg:justify-end ${shown ? "" : "max-lg:hidden"}`}
        title={shown || undefined}
      >
        {okText && !scanning && heldNote && (
          // Waiting: a clock, so a held scan never reads as added.
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth={2}>
            <circle cx="10" cy="10" r="7" />
            <path strokeLinecap="round" d="M10 6.2V10l2.6 1.6" />
          </svg>
        )}
        {okText && !scanning && !heldNote && (
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-brand-500" fill="none" stroke="currentColor" strokeWidth={2.4}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8" />
          </svg>
        )}
        {errorText && (
          <svg aria-hidden="true" viewBox="0 0 20 20" className="h-4 w-4 shrink-0 text-pos-error" fill="currentColor">
            <path d="M10 2a8 8 0 100 16 8 8 0 000-16zm-.9 4h1.8v5.2H9.1V6zm0 6.6h1.8v1.8H9.1v-1.8z" />
          </svg>
        )}
        <span role="status" className={`truncate ${scanning ? "text-pos-muted" : "font-medium text-pos-text"}`}>
          {okText}
        </span>
        <span role="alert" className="line-clamp-2 min-w-0 font-medium text-pos-error">
          {errorText}
        </span>
      </div>
    </div>
  );
}
