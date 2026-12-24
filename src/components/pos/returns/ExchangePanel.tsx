"use client";

import React, { useCallback, useRef, useState } from "react";
import { useTaxSettings } from "@/hooks/useTaxSettings";
import { usePermissions } from "@/context/AuthContext";
import { TAX_READ_PERMISSIONS } from "@/components/products/product-form/tabs/PricingTab";
import type { BuyerDraft, POSCartItem, POSProduct } from "@/services/pos.service";
import type { Bill } from "@/services/posBills.service";
import type { ExchangeQuote } from "@/services/posReturns.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { priceWithGst } from "@/utils/margin";
import { addQuantities, isLooseUnit } from "@/utils/quantity";
import { fillableFields } from "@/utils/buyerRules";
import ScanBar from "../counter/ScanBar";
import SearchDropdown from "../counter/SearchDropdown";
import { useScanSearch } from "../counter/useScanSearch";
import BillTable, { focusBillRow } from "../counter/BillTable";
import MoneyFigure from "../counter/MoneyFigure";
import { useClearBill } from "../counter/useClearBill";
import { rowAfterRemove } from "../counter/billRows";
import { lessStep } from "../counter/shortcuts";
import { usePosShortcuts, type ShortcutContext, type ShortcutHandlers } from "../counter/usePosShortcuts";
import { addToCart as addToCartOp, cartSignature, lineIdOf, removeLine, setLineQuantity } from "../cart/cartOps";
import BuyerFields, { THRESHOLD_MESSAGE } from "../customer/BuyerFields";
import { exchangeStep } from "./returnMath";
import { rupees } from "../print/billText";

/**
 * The exchange's own cart (the POS cart operations from `cartOps`, without the POS page's quote):
 * lines, typed quantity messages, the line whose quantity box takes the cursor, the last line added or
 * changed (the bill's left bar), and the coupon. The same rules as the counter's `usePOSCart`.
 */
export function useExchangeCart() {
  const [cart, setCart] = useState<POSCartItem[]>([]);
  const cartRef = useRef<POSCartItem[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [focus, setFocus] = useState<{ lineId: string | null; seq: number }>({ lineId: null, seq: 0 });
  const [quantityErrors, setQuantityErrors] = useState<Record<string, string>>({});
  // The last line added or changed; `flashSeq` changes on every add only (a repeat add flashes it again).
  const [last, setLast] = useState<{ lineId: string | null; flashSeq: number }>({ lineId: null, flashSeq: 0 });

  const commit = useCallback((next: POSCartItem[]) => {
    cartRef.current = next;
    setCart(next);
  }, []);
  const dropError = useCallback((lineId: string) => {
    setQuantityErrors((prev) => {
      if (!(lineId in prev)) return prev;
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  }, []);
  const markChanged = useCallback((lineId: string) => {
    setLast((prev) => (prev.lineId === lineId ? prev : { ...prev, lineId }));
  }, []);
  const forgetLast = useCallback((lineId: string | null) => {
    setLast((prev) => (lineId === null || prev.lineId === lineId ? { ...prev, lineId: null } : prev));
  }, []);

  const addToCart = useCallback(
    (product: POSProduct, variantId?: string): { focusLineId: string | null } => {
      const variant = variantId ? product.variants?.find((v) => v.id === variantId) ?? null : null;
      if (variantId && !variant) return { focusLineId: null };
      const result = addToCartOp(cartRef.current, product, variant);
      if (result.cart !== cartRef.current) {
        commit(result.cart);
        const lineId = lineIdOf(product.id, variant?.id);
        setLast((prev) => ({ lineId, flashSeq: prev.flashSeq + 1 }));
      }
      if (result.focusLineId) {
        const lineId = result.focusLineId;
        setFocus((prev) => ({ lineId, seq: prev.seq + 1 }));
      }
      return { focusLineId: result.focusLineId };
    },
    [commit]
  );

  /** Puts the cursor in a line's quantity box (Enter on a bill row): the loose box, or the whole-unit typed box. */
  const focusLine = useCallback((lineId: string) => {
    if (!cartRef.current.some((line) => line.line_id === lineId)) return;
    setFocus((prev) => ({ lineId, seq: prev.seq + 1 }));
  }, []);

  const step = useCallback(
    (item: POSCartItem, quantity: number) => {
      const lineId = lineIdOf(item.product_id, item.variant_id);
      if (quantity <= 0) {
        commit(removeLine(cartRef.current, lineId));
        dropError(lineId);
        forgetLast(lineId);
        return;
      }
      const result = setLineQuantity(cartRef.current, lineId, String(quantity));
      if (!result.error) {
        commit(result.cart);
        // A good quantity replaces whatever was typed in the line's box before.
        dropError(lineId);
        markChanged(lineId);
      }
    },
    [commit, dropError, forgetLast, markChanged]
  );

  /** Text typed in a line's quantity box; answers the message when the cart didn't take it, else null. */
  const setQuantityText = useCallback(
    (lineId: string, text: string): string | null => {
      const result = setLineQuantity(cartRef.current, lineId, text);
      if (result.error) {
        const error = result.error;
        setQuantityErrors((prev) => (prev[lineId] === error ? prev : { ...prev, [lineId]: error }));
        return error;
      }
      if (result.cart !== cartRef.current) {
        commit(result.cart);
        markChanged(lineId);
      }
      dropError(lineId);
      return null;
    },
    [commit, dropError, markChanged]
  );

  const remove = useCallback(
    (item: POSCartItem) => {
      const lineId = lineIdOf(item.product_id, item.variant_id);
      commit(removeLine(cartRef.current, lineId));
      dropError(lineId);
      forgetLast(lineId);
    },
    [commit, dropError, forgetLast]
  );

  const clear = useCallback(() => {
    commit([]);
    setQuantityErrors({});
    setFocus((prev) => ({ lineId: null, seq: prev.seq }));
    forgetLast(null);
    setCouponCode("");
  }, [commit, forgetLast]);

  return {
    cart,
    couponCode,
    setCouponCode,
    addToCart,
    step,
    setQuantityText,
    remove,
    clear,
    quantityErrors,
    /** The first quantity box the cart didn't take */
    quantityError: Object.values(quantityErrors)[0] ?? null,
    focusLineId: focus.lineId,
    focusSeq: focus.seq,
    focusLine,
    /** The last line added or changed (null after it is removed or the cart is cleared) */
    lastLineId: last.lineId,
    /** Changes on every add: the bill flashes that row again */
    lastFlashSeq: last.flashSeq,
    /** Changes whenever a line, a quantity or the coupon changes (the sale key follows it) */
    signature: cartSignature(cart, couponCode),
    /** The quote's `exchange.items` */
    items: cart.map((item) => ({ product_id: item.product_id, variant_id: item.variant_id, quantity: item.quantity })),
  };
}

export type ExchangeCart = ReturnType<typeof useExchangeCart>;

interface ExchangePanelProps {
  bill: Bill;
  cart: ExchangeCart;
  /** The quote's exchange part for the current lines and items; undefined while it is on its way */
  quote: ExchangeQuote | undefined;
  /** The return's credit value, once quoted */
  credit: number | null;
  /** The name, address or state typed for the new bill (only the ones the original lacks) */
  fills: BuyerDraft;
  onFillsChange: (next: BuyerDraft) => void;
  disabled?: boolean;
}

/** The counter's column head: 11 px uppercase, muted. */
const HEAD = "text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted";

/**
 * Two columns once the panel is wide enough for the bill's columns (648 px) beside the 20 rem right
 * column; narrower (a 1280 screen with the sidebar open), the right column goes under the bill.
 */
const TWO_COLUMNS = "@min-[63rem]:grid-cols-[minmax(0,1fr)_20rem]";

const BuyerLine = ({ label, value }: { label: string; value: string | null | undefined }) =>
  value ? (
    <p className="text-xs leading-5 text-pos-muted">
      <span>{label}: </span>
      <span className="whitespace-pre-line text-pos-text">{value}</span>
    </p>
  ) : null;

/** One totals row: label in Outfit, figure in the numeral font ("—" until the quote answers). */
const FigureRow = ({ label, amount }: { label: string; amount: number | null }) => (
  <div className="flex h-6 items-baseline justify-between gap-3">
    <dt className="text-sm text-pos-muted">{label}</dt>
    <dd>
      {amount !== null ? (
        <MoneyFigure amount={amount} text={rupees(amount)} className="text-lg font-semibold leading-6 text-pos-text" />
      ) : (
        <span className="text-sm text-pos-muted">—</span>
      )}
    </dd>
  </div>
);

/**
 * Exchange inside the Return screen, built from the counter's pieces: the scan box with its result list
 * (one-step variant chips) and the dense bill table on the left; the original bill's customer and buyer
 * read-only (only missing name, address or state can be filled when the new bill is ₹50,000 or more), the
 * coupon, and the credit, new bill total and difference on the right. Own cart state and coupon.
 */
export default function ExchangePanel({ bill, cart, quote, credit, fills, onFillsChange, disabled }: ExchangePanelProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const { can } = usePermissions();
  const { data: taxSettings } = useTaxSettings({ enabled: can(TAX_READ_PERMISSIONS) });
  const { searchData, bar, list } = useScanSearch({ onAdd: cart.addToCart, inputRef: searchRef });
  const newBill = quote?.new_bill_quote ?? null;
  const summary = newBill?.summary;
  const newTotal = summary?.total_amount ?? null;
  const step = exchangeStep(quote?.difference);

  // The last answered quote's lines: while the next quote is on its way, an unchanged line keeps its
  // Amount, muted (lineAmount checks the product and quantity), instead of "…".
  const currentLines = newBill?.lines;
  const [lastLines, setLastLines] = useState(currentLines);
  if (currentLines && currentLines !== lastLines) setLastLines(currentLines);
  const hasLines = cart.cart.length > 0;

  // The bill row picked with a click or the arrows.
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ text: string; seq: number }>({ text: "", seq: 0 });

  // Unit prices with GST, as on the POS page; never a guessed exact figure.
  const priceText = (price: number, rate?: number | null) => {
    const includeGst = taxSettings?.prices_include_gst ?? searchData?.prices_include_gst ?? summary?.prices_include_gst;
    if (includeGst === undefined || includeGst === null) return "…";
    if (includeGst) return formatCurrency(price);
    if (rate === null || rate === undefined) return `${formatCurrency(price)} + GST`;
    return formatCurrency(priceWithGst(price, rate, false) ?? price);
  };

  const focusScan = () => searchRef.current?.focus();
  const { clear } = cart;
  const handleClear = useCallback(() => {
    clear();
    searchRef.current?.focus();
  }, [clear]);
  // Clear bill asks first when the bill has lines, as on the counter.
  const { askClear } = useClearBill(hasLines, handleClear);

  // The bill table's row keys (↑ / ↓, Enter, + / −, Del), F4 for the scan box, and Del from the empty scan
  // box: the counter's keyboard map, only these actions (the other keys stay with the Return screen).
  const lineOf = (context: ShortcutContext) => cart.cart.find((line) => line.line_id === context.target?.dataset.lineId);
  const removeRow = (item: POSCartItem, from: "row" | "scan") => {
    const neighbour = rowAfterRemove(
      cart.cart.map((line) => line.line_id),
      item.line_id
    );
    if (from === "row" && neighbour) focusBillRow(neighbour);
    else focusScan();
    cart.remove(item);
    const name = item.variant_name ? `${item.name} (${item.variant_name})` : item.name;
    setRemoved((prev) => ({ text: `Removed ${name}`, seq: prev.seq + 1 }));
  };
  const moveRow = (context: ShortcutContext, by: 1 | -1) => {
    const index = cart.cart.findIndex((line) => line.line_id === context.target?.dataset.lineId);
    const next = index >= 0 ? cart.cart[index + by] : undefined;
    if (next) focusBillRow(next.line_id);
  };
  const handlers: ShortcutHandlers = {
    scan: () => {
      focusScan();
      searchRef.current?.select();
    },
    remove: (context) => {
      if (disabled) return;
      const item = context.field === "row" ? lineOf(context) : cart.cart.at(-1);
      if (item) removeRow(item, context.field === "row" ? "row" : "scan");
    },
    rowUp: (context) => moveRow(context, -1),
    rowDown: (context) => moveRow(context, 1),
    rowQty: (context) => {
      const item = lineOf(context);
      if (item) cart.focusLine(item.line_id);
    },
    more: (context) => {
      const item = lineOf(context);
      if (disabled || !item || isLooseUnit(item.unit_of_measure)) return;
      if (addQuantities(item.quantity, 1) > item.stock_quantity) return;
      cart.step(item, item.quantity + 1);
    },
    less: (context) => {
      const item = lineOf(context);
      if (disabled || !item || isLooseUnit(item.unit_of_measure)) return;
      // One less than 1 removes the line, as the − button does; a held "-" stops at 1.
      const step = lessStep(item.quantity, context.repeat);
      if (step === "remove") removeRow(item, "row");
      else if (step === "step") cart.step(item, item.quantity - 1);
    },
  };
  usePosShortcuts({ mode: list.open ? "dropdown" : "bill", handlers });

  const original = bill.buyer;
  const missing = newTotal !== null ? fillableFields(original, newTotal) : [];
  const who = original?.name || bill.customer?.full_name || "Walk-in";
  const state = original?.state_code ? `${original.state ?? ""} (${original.state_code})`.trim() : null;
  const differenceLabel = step === "refund" ? "Give back" : step === "pay" ? "Customer pays" : "Difference";

  return (
    <div className="@container">
      <div className="pos-surface flex flex-col overflow-hidden rounded-lg border border-pos-rule bg-pos-desk text-pos-text @min-[63rem]:h-[640px]">
        <ScanBar inputRef={searchRef} {...bar} layoutClass={TWO_COLUMNS}>
          <SearchDropdown {...list} priceText={priceText} />
        </ScanBar>

        <div className={`grid min-h-0 flex-1 grid-cols-1 gap-3 px-3 pb-3 pt-1 @min-[63rem]:pt-0 ${TWO_COLUMNS}`}>
          {/* Left: the new bill (a fixed height when the right column sits under it). */}
          <div className="flex h-[400px] min-h-0 flex-col @min-[63rem]:h-auto">
            <BillTable
              cart={cart.cart}
              quoteLines={currentLines}
              lastQuoteLines={hasLines ? lastLines : undefined}
              quantityErrors={cart.quantityErrors}
              focusLineId={cart.focusLineId}
              focusSeq={cart.focusSeq}
              lastLineId={cart.lastLineId}
              lastFlashSeq={cart.lastFlashSeq}
              selectedLineId={selectedLineId}
              priceText={priceText}
              onClear={askClear}
              onStep={cart.step}
              onQuantityText={cart.setQuantityText}
              onQuantityDone={focusScan}
              onRemove={cart.remove}
              onSelectRow={setSelectedLineId}
            />
          </div>

          {/* Right: the original customer (scrolls on its own), the coupon, then the credit and the difference. */}
          <aside
            aria-label="Customer and difference"
            className="flex min-h-0 flex-col overflow-hidden rounded-md border border-pos-rule bg-pos-paper"
          >
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-4 pb-3 pt-2.5">
              <p className={HEAD}>Customer</p>
              <p className="text-sm font-semibold text-pos-text">
                {who}
                {bill.customer?.mobile ? (
                  <span className="font-numeral text-[15px] font-semibold tabular-nums">{` · ${bill.customer.mobile}`}</span>
                ) : (
                  ""
                )}
              </p>
              <BuyerLine label="GSTIN" value={original?.gstin} />
              <BuyerLine label="Business" value={original?.business_name} />
              <BuyerLine label="Address" value={original?.address} />
              <BuyerLine label="State" value={state} />
              <p className="text-xs leading-4 text-pos-muted">
                The new bill keeps the original bill&apos;s customer and buyer details.
              </p>
              {missing.length > 0 && newTotal !== null && (
                <div className="mt-2 space-y-2 rounded-md border border-warning-300 bg-pos-warn-bg p-3 dark:border-warning-500/40">
                  <p className="text-xs font-medium text-pos-warn-text">{THRESHOLD_MESSAGE}</p>
                  <BuyerFields
                    mode="fillMissing"
                    original={original}
                    value={fills}
                    onChange={onFillsChange}
                    total={newTotal}
                    idPrefix="exchange-buyer"
                  />
                </div>
              )}
            </div>

            <div className="shrink-0 border-t border-pos-rule px-4 py-3">
              <div className="flex items-center gap-3">
                <label htmlFor="exchange-coupon" className={`${HEAD} w-[60px] shrink-0`}>
                  Coupon
                </label>
                <input
                  id="exchange-coupon"
                  type="text"
                  data-pos-field="coupon"
                  autoComplete="off"
                  spellCheck={false}
                  value={cart.couponCode}
                  onChange={(e) => cart.setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  disabled={disabled || !hasLines}
                  aria-invalid={!!summary?.coupon_error || undefined}
                  aria-describedby="exchange-coupon-note"
                  className={`pos-focus-ring h-10 min-w-0 flex-1 rounded-md border bg-pos-paper px-3 font-numeral text-[17px] font-semibold uppercase tracking-[0.06em] text-pos-text transition-colors placeholder:font-outfit placeholder:text-sm placeholder:font-normal placeholder:normal-case placeholder:tracking-normal placeholder:text-pos-muted hover:border-pos-muted/50 focus:border-pos-focus disabled:cursor-not-allowed disabled:opacity-50 ${
                    summary?.coupon_error ? "border-pos-error" : "border-pos-rule"
                  }`}
                />
              </div>
              <div id="exchange-coupon-note" className="pl-[72px] text-xs leading-4 empty:hidden" aria-live="polite">
                {summary?.coupon_error && <p className="mt-1.5 font-medium text-pos-error">{summary.coupon_error}</p>}
                {summary && !summary.coupon_error && summary.coupon_code && (
                  <p className="mt-1.5 font-medium text-pos-text">
                    {summary.coupon_code} applied: you save {formatCurrency(summary.discount_amount)}
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0 px-4 pb-4 pt-1">
              <dl className="space-y-0.5">
                <FigureRow label="Credit" amount={credit} />
                <FigureRow label="New bill total" amount={newTotal} />
              </dl>
              {summary && (
                <p className="mt-0.5 text-right text-xs text-pos-muted">
                  {summary.prices_include_gst ? "Prices include GST" : "GST added on top"}
                </p>
              )}
              {/* The ledger's closing double rule, then what the difference asks for. */}
              <div className="mt-2.5 flex items-end justify-between gap-3 border-t-[3px] border-double border-pos-rule-strong pt-2">
                <p className={`${HEAD} pb-1`}>{differenceLabel}</p>
                <p className="text-right" aria-live="off">
                  {step === null || quote?.difference == null ? (
                    <span className="text-2xl text-pos-muted">—</span>
                  ) : step === "even" ? (
                    <span className="text-lg font-semibold text-pos-text">Nothing to pay</span>
                  ) : (
                    <MoneyFigure
                      amount={Math.abs(quote.difference)}
                      text={rupees(Math.abs(quote.difference))}
                      className="text-[40px] font-bold leading-[44px] tracking-[-0.01em] text-pos-text"
                    />
                  )}
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* "Removed {name}" for screen readers; an alternating no-break space makes a repeat be read again. */}
      <p role="status" className="sr-only">
        {removed.text ? `${removed.text}${removed.seq % 2 ? "\u00a0" : ""}` : ""}
      </p>
    </div>
  );
}
