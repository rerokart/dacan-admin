"use client";

import React, { useEffect, useRef, useState } from "react";
import type { POSCartItem } from "@/services/pos.service";
import { addQuantities, formatQuantity, isLooseUnit, quantityField, shortUnit } from "@/utils/quantity";

interface CartLineProps {
  item: POSCartItem;
  /** Unit price with GST, ready to show */
  priceLabel: string;
  /** The server quote's message for this line */
  error?: string | null;
  /** The message under a loose line's quantity box */
  quantityError?: string | null;
  /** Changes each time this line's box should take the cursor; null when another line has it */
  focusSeq: number | null;
  /** − / + on a whole-unit line (0 removes it) */
  onStep: (quantity: number) => void;
  /** Text typed in a loose line's box */
  onQuantityText: (text: string) => void;
  /** Enter in the quantity box: back to the search box for the next scan */
  onQuantityDone: () => void;
  onRemove: () => void;
}

export default function CartLine({
  item,
  priceLabel,
  error,
  quantityError,
  focusSeq,
  onStep,
  onQuantityText,
  onQuantityDone,
  onRemove,
}: CartLineProps) {
  const loose = isLooseUnit(item.unit_of_measure);
  const boxId = `pos-qty-${item.line_id}`;
  const errorId = `${boxId}-error`;

  return (
    <div className="flex gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
      {item.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- moved as is from the POS page (storage thumbnails)
        <img src={item.image} alt={item.name} className="h-12 w-12 rounded-lg object-cover" />
      ) : (
        <div className="h-12 w-12 rounded-lg bg-gray-200 dark:bg-gray-700" />
      )}
      <div className="flex-1 min-w-0">
        <p className="font-medium text-gray-900 dark:text-white text-sm truncate">{item.name}</p>
        {item.variant_name && <p className="text-xs text-gray-500">{item.variant_name}</p>}
        <p className="text-sm text-brand-600 font-medium">
          {priceLabel}
          {loose && <span className="text-xs font-normal text-gray-500"> / {shortUnit(item.unit_of_measure)}</span>}
        </p>
        {!item.is_returnable && (
          <span className="mt-1 inline-block rounded bg-gray-200 px-1.5 py-0.5 text-xs font-medium text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            No return
          </span>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>
      <div className="flex flex-col items-end gap-1">
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${item.name}`}
          className="text-gray-400 hover:text-red-600"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
        {loose ? (
          <LooseQuantityBox
            id={boxId}
            errorId={errorId}
            item={item}
            error={quantityError ?? null}
            focusSeq={focusSeq}
            onText={onQuantityText}
            onDone={onQuantityDone}
          />
        ) : (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onStep(item.quantity - 1)}
              aria-label={`One less ${item.name}`}
              className="rounded bg-gray-200 p-1 text-gray-600 hover:bg-gray-300 dark:bg-gray-700 dark:text-gray-400"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 12H4" />
              </svg>
            </button>
            <span className="w-8 text-center text-sm font-medium text-gray-900 dark:text-white">
              {formatQuantity(item.quantity)}
            </span>
            <button
              type="button"
              onClick={() => onStep(item.quantity + 1)}
              disabled={addQuantities(item.quantity, 1) > item.stock_quantity}
              aria-label={`One more ${item.name}`}
              className="rounded bg-gray-200 p-1 text-gray-600 hover:bg-gray-300 disabled:opacity-50 dark:bg-gray-700 dark:text-gray-400"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

interface LooseQuantityBoxProps {
  id: string;
  errorId: string;
  item: POSCartItem;
  error: string | null;
  focusSeq: number | null;
  onText: (text: string) => void;
  onDone: () => void;
}

/** A decimal box with the short unit ("2.5 m"), up to 3 decimals, never above stock. */
function LooseQuantityBox({ id, errorId, item, error, focusSeq, onText, onDone }: LooseQuantityBoxProps) {
  // The box keeps what was typed; the cart only takes a quantity that passes the checks.
  const [text, setText] = useState(() => quantityField(item.quantity));
  const inputRef = useRef<HTMLInputElement>(null);

  // A tap or scan of this product puts the cursor here (again on every new request).
  useEffect(() => {
    if (focusSeq === null) return;
    inputRef.current?.focus();
    inputRef.current?.select();
  }, [focusSeq]);

  return (
    <div className="flex flex-col items-end">
      <div className="flex items-center gap-1">
        <label htmlFor={id} className="sr-only">
          Quantity of {item.name} in {shortUnit(item.unit_of_measure)}
        </label>
        <input
          ref={inputRef}
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onText(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onDone();
            }
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`w-20 rounded border px-2 py-1 text-right text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-500/20 dark:bg-gray-900 dark:text-white ${
            error ? "border-red-500" : "border-gray-300 focus:border-brand-500 dark:border-gray-700"
          }`}
        />
        <span className="text-sm text-gray-600 dark:text-gray-300">{shortUnit(item.unit_of_measure)}</span>
      </div>
      {error && (
        <p id={errorId} className="mt-1 max-w-[10rem] text-right text-xs text-red-600" aria-live="polite">
          {error}
        </p>
      )}
    </div>
  );
}
