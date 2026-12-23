"use client";

import React from "react";
import type { POSCartItem, POSQuoteLine } from "@/services/pos.service";
import CartLine from "./CartLine";

interface CartPanelProps {
  cart: POSCartItem[];
  /** The server quote's lines, in cart order (for each line's GST rate and error) */
  quoteLines?: POSQuoteLine[];
  quantityErrors: Record<string, string>;
  focusLineId: string | null;
  focusSeq: number;
  /** Unit price with GST for a cart line, ready to show */
  priceText: (price: number, rate?: number | null) => string;
  onClear: () => void;
  onStep: (item: POSCartItem, quantity: number) => void;
  onQuantityText: (lineId: string, text: string) => void;
  /** Enter in a quantity box: back to the search box */
  onQuantityDone: () => void;
  onRemove: (item: POSCartItem) => void;
  /** The customer box, under the header */
  customer?: React.ReactNode;
  /** Payment and totals, under the lines */
  footer?: React.ReactNode;
}

/** The right-hand column of the POS: header, customer box, cart lines, then the footer. */
export default function CartPanel({
  cart,
  quoteLines,
  quantityErrors,
  focusLineId,
  focusSeq,
  priceText,
  onClear,
  onStep,
  onQuantityText,
  onQuantityDone,
  onRemove,
  customer,
  footer,
}: CartPanelProps) {
  return (
    <div className="w-96 flex flex-col rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-800">
        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Current Sale</h2>
        {cart.length > 0 && (
          <button type="button" onClick={onClear} className="text-sm text-red-600 hover:text-red-700">
            Clear
          </button>
        )}
      </div>

      {customer && <div className="border-b border-gray-200 p-4 dark:border-gray-800">{customer}</div>}

      <div className="flex-1 overflow-y-auto p-4">
        {cart.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-gray-500">
            <svg className="w-12 h-12 mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
            </svg>
            <p>Cart is empty</p>
          </div>
        ) : (
          <div className="space-y-3">
            {cart.map((item, index) => {
              const quoteLine = quoteLines?.[index];
              return (
                <CartLine
                  key={item.line_id}
                  item={item}
                  priceLabel={priceText(item.price, quoteLine?.gst_rate ?? item.gst_rate)}
                  error={quoteLine?.error ?? null}
                  quantityError={quantityErrors[item.line_id] ?? null}
                  focusSeq={focusLineId === item.line_id ? focusSeq : null}
                  onStep={(quantity) => onStep(item, quantity)}
                  onQuantityText={(text) => onQuantityText(item.line_id, text)}
                  onQuantityDone={onQuantityDone}
                  onRemove={() => onRemove(item)}
                />
              );
            })}
          </div>
        )}
      </div>

      {footer && <div className="border-t border-gray-200 p-4 dark:border-gray-800">{footer}</div>}
    </div>
  );
}
