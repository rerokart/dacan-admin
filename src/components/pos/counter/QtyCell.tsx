"use client";

import React, { useEffect, useRef, useState } from "react";
import type { POSCartItem } from "@/services/pos.service";
import { addQuantities, formatQuantity, isLooseUnit, quantityField, shortUnit } from "@/utils/quantity";
import { typedQuantityToSend } from "./typedQuantity";

type QtyCellProps = {
  item: POSCartItem;
  /** The message the cart gave for this line's typed quantity (shown under the item name) */
  error: string | null;
  /** The id of that message, for aria-describedby */
  errorId: string;
  /** Changes each time this line's box should take the cursor; null when another line has it */
  focusSeq: number | null;
  /** − / + on a whole-unit line (0 removes it) */
  onStep: (quantity: number) => void;
  /** Text typed in the box; answers the cart's message when it didn't take it (void: unknown) */
  onQuantityText: (text: string) => string | null | void;
  /** Enter (or Esc in the typed box): back to the scan box */
  onQuantityDone: () => void;
};

const STEP_BUTTON =
  "pos-focus-ring flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] text-pos-muted transition-colors hover:bg-pos-rule hover:text-pos-text disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

/**
 * The bill's Qty cell. Whole units: − and + (40 px each), with the number between them as a button that
 * turns into a typed box (whole numbers). Loose units (metre, kg...): the decimal box with its short unit.
 * Both boxes carry data-pos-field="qty".
 */
export default function QtyCell(props: QtyCellProps) {
  return isLooseUnit(props.item.unit_of_measure) ? <LooseQuantityBox {...props} /> : <WholeQuantity {...props} />;
}

function WholeQuantity({ item, error, errorId, focusSeq, onStep, onQuantityText, onQuantityDone }: QtyCellProps) {
  const boxId = `pos-qty-${item.line_id}`;
  // The typed box is open after a click on the number, when this line is asked to take the cursor (F6
  // sends a new focusSeq), and while the cart refuses what was typed. `closedSeq` remembers the request
  // already dealt with, so closing the box doesn't reopen it.
  const [clicked, setClicked] = useState(false);
  const [closedSeq, setClosedSeq] = useState<number | null>(null);
  // What the box shows; null shows the line's quantity.
  const [text, setText] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  // Enter and Esc move the cursor away themselves; the blur that follows must not commit again.
  const skipBlurRef = useRef(false);
  // The box's text when it took the cursor: a commit of that same text sends nothing (a scanner burst's
  // restore puts it back while the scan adds 1, and the blur must not undo the scan).
  const openedRef = useRef<string | null>(null);

  const asked = focusSeq !== null && focusSeq !== closedSeq;
  const editing = clicked || asked || !!error;
  const value = text ?? quantityField(item.quantity);

  // A click or a focus request puts the cursor in the box with its text selected.
  useEffect(() => {
    if (!clicked && focusSeq === null) return;
    const input = inputRef.current;
    if (!input || document.activeElement === input) return;
    input.focus();
    input.select();
  }, [clicked, focusSeq]);

  const close = () => {
    setClicked(false);
    setClosedSeq(focusSeq);
    setText(null);
  };

  /** Sends the box's text to the cart; answers true when the cart took it (or nothing changed). */
  const commit = (): boolean => {
    const send = typedQuantityToSend(text, openedRef.current, !!error);
    if (send === null) return !error;
    const answer = onQuantityText(send);
    if (typeof answer === "string") return false;
    return answer === null || !error;
  };

  if (!editing) {
    return (
      <div className="flex items-center justify-center">
        <button
          type="button"
          onClick={() => onStep(item.quantity - 1)}
          aria-label={`One less ${item.name}`}
          className={STEP_BUTTON}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeWidth={2.5} d="M5 12h14" />
          </svg>
        </button>
        <button
          type="button"
          onClick={() => setClicked(true)}
          aria-label={`Quantity of ${item.name}: ${formatQuantity(item.quantity)}. Type a new quantity`}
          title="Type a quantity (F6)"
          className="pos-focus-ring flex h-10 min-w-11 items-center justify-center rounded-[4px] px-1 font-numeral text-lg font-semibold leading-6 tabular-nums text-pos-text underline decoration-pos-rule decoration-dotted underline-offset-4 transition-colors hover:bg-pos-rule"
        >
          {formatQuantity(item.quantity)}
        </button>
        <button
          type="button"
          onClick={() => onStep(item.quantity + 1)}
          disabled={addQuantities(item.quantity, 1) > item.stock_quantity}
          aria-label={`One more ${item.name}`}
          className={STEP_BUTTON}
        >
          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeWidth={2.5} d="M12 5v14M5 12h14" />
          </svg>
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center">
      <label htmlFor={boxId} className="sr-only">
        Quantity of {item.name}
      </label>
      <input
        ref={inputRef}
        id={boxId}
        data-pos-field="qty"
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(e) => setText(e.target.value)}
        onFocus={(e) => {
          skipBlurRef.current = false;
          openedRef.current = e.currentTarget.value;
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            if (!commit()) return;
            skipBlurRef.current = true;
            close();
            onQuantityDone();
          } else if (e.key === "Escape") {
            // Back to the last good quantity (this also drops the cart's message), then the scan box.
            e.preventDefault();
            e.stopPropagation();
            if (error) onQuantityText(quantityField(item.quantity));
            skipBlurRef.current = true;
            close();
            onQuantityDone();
          }
        }}
        onBlur={() => {
          if (skipBlurRef.current) {
            skipBlurRef.current = false;
            return;
          }
          // A refused quantity keeps the box open in red with the cart's message.
          if (commit()) close();
          else setClicked(false);
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`pos-focus-ring h-9 w-[84px] rounded-[4px] border bg-pos-paper px-2 text-right font-numeral text-lg font-semibold leading-6 tabular-nums text-pos-text focus:outline-none ${
          error ? "border-pos-error" : "border-pos-rule-strong/40 focus:border-pos-focus"
        }`}
      />
    </div>
  );
}

/** A decimal box with the short unit ("2.5 m"), up to 3 decimals, never above stock. */
function LooseQuantityBox({ item, error, errorId, focusSeq, onQuantityText, onQuantityDone }: QtyCellProps) {
  const boxId = `pos-qty-${item.line_id}`;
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
    <div className="flex items-center justify-center gap-1.5">
      <label htmlFor={boxId} className="sr-only">
        Quantity of {item.name} in {shortUnit(item.unit_of_measure)}
      </label>
      <input
        ref={inputRef}
        id={boxId}
        data-pos-field="qty"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onQuantityText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onQuantityDone();
          }
        }}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`pos-focus-ring h-9 w-[84px] rounded-[4px] border bg-pos-paper px-2 text-right font-numeral text-lg font-semibold leading-6 tabular-nums text-pos-text focus:outline-none ${
          error ? "border-pos-error" : "border-pos-rule-strong/40 focus:border-pos-focus"
        }`}
      />
      <span className="w-5 text-[13px] font-medium text-pos-muted">{shortUnit(item.unit_of_measure)}</span>
    </div>
  );
}
