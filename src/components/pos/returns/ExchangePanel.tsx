"use client";

import React, { useCallback, useRef, useState } from "react";
import { usePOSProductSearch } from "@/hooks/usePOS";
import { useTaxSettings } from "@/hooks/useTaxSettings";
import { usePermissions } from "@/context/AuthContext";
import { TAX_READ_PERMISSIONS } from "@/components/products/product-form/tabs/PricingTab";
import type { BuyerDraft, POSCartItem, POSProduct } from "@/services/pos.service";
import type { Bill } from "@/services/posBills.service";
import type { ExchangeQuote } from "@/services/posReturns.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { priceWithGst } from "@/utils/margin";
import { fillableFields } from "@/utils/buyerRules";
import ProductSearchPanel from "../cart/ProductSearchPanel";
import CartPanel from "../cart/CartPanel";
import { addToCart as addToCartOp, cartSignature, lineIdOf, removeLine, setLineQuantity } from "../cart/cartOps";
import BuyerFields, { THRESHOLD_MESSAGE } from "../customer/BuyerFields";
import { exchangeStep } from "./returnMath";
import { rupees } from "../print/billText";

/**
 * The exchange's own cart (the POS cart operations from `cartOps`, without the POS page's quote):
 * lines, typed quantity messages, the loose line whose box takes the cursor, and the coupon.
 */
export function useExchangeCart() {
  const [cart, setCart] = useState<POSCartItem[]>([]);
  const cartRef = useRef<POSCartItem[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const [focus, setFocus] = useState<{ lineId: string | null; seq: number }>({ lineId: null, seq: 0 });
  const [quantityErrors, setQuantityErrors] = useState<Record<string, string>>({});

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

  const addToCart = useCallback(
    (product: POSProduct, variantId?: string): { focusLineId: string | null } => {
      const variant = variantId ? product.variants?.find((v) => v.id === variantId) ?? null : null;
      if (variantId && !variant) return { focusLineId: null };
      const result = addToCartOp(cartRef.current, product, variant);
      if (result.cart !== cartRef.current) commit(result.cart);
      if (result.focusLineId) {
        const lineId = result.focusLineId;
        setFocus((prev) => ({ lineId, seq: prev.seq + 1 }));
      }
      return { focusLineId: result.focusLineId };
    },
    [commit]
  );

  const step = useCallback(
    (item: POSCartItem, quantity: number) => {
      const lineId = lineIdOf(item.product_id, item.variant_id);
      if (quantity <= 0) {
        commit(removeLine(cartRef.current, lineId));
        dropError(lineId);
        return;
      }
      const result = setLineQuantity(cartRef.current, lineId, String(quantity));
      if (!result.error) commit(result.cart);
    },
    [commit, dropError]
  );

  const setQuantityText = useCallback(
    (lineId: string, text: string) => {
      const result = setLineQuantity(cartRef.current, lineId, text);
      if (result.error) {
        const error = result.error;
        setQuantityErrors((prev) => (prev[lineId] === error ? prev : { ...prev, [lineId]: error }));
        return;
      }
      if (result.cart !== cartRef.current) commit(result.cart);
      dropError(lineId);
    },
    [commit, dropError]
  );

  const remove = useCallback(
    (item: POSCartItem) => {
      const lineId = lineIdOf(item.product_id, item.variant_id);
      commit(removeLine(cartRef.current, lineId));
      dropError(lineId);
    },
    [commit, dropError]
  );

  const clear = useCallback(() => {
    commit([]);
    setQuantityErrors({});
    setFocus((prev) => ({ lineId: null, seq: prev.seq }));
    setCouponCode("");
  }, [commit]);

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

const BuyerLine = ({ label, value }: { label: string; value: string | null | undefined }) =>
  value ? (
    <p className="text-xs text-gray-600 dark:text-gray-400">
      <span className="text-gray-500">{label}: </span>
      <span className="whitespace-pre-line text-gray-800 dark:text-white/90">{value}</span>
    </p>
  ) : null;

/**
 * Exchange inside the Return screen: the POS product search and cart (own cart state and coupon),
 * the original bill's customer and buyer read-only (only missing name, address or state can be
 * filled when the new bill is ₹50,000 or more), and the credit, new bill total and difference.
 */
export default function ExchangePanel({ bill, cart, quote, credit, fills, onFillsChange, disabled }: ExchangePanelProps) {
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const { can } = usePermissions();
  const { data: taxSettings } = useTaxSettings({ enabled: can(TAX_READ_PERMISSIONS) });
  const { data: searchData, isLoading } = usePOSProductSearch(search);
  const newBill = quote?.new_bill_quote ?? null;
  const summary = newBill?.summary;
  const newTotal = summary?.total_amount ?? null;
  const step = exchangeStep(quote?.difference);

  // Unit prices with GST, as on the POS page; never a guessed exact figure.
  const priceText = (price: number, rate?: number | null) => {
    const includeGst = taxSettings?.prices_include_gst ?? searchData?.prices_include_gst ?? summary?.prices_include_gst;
    if (includeGst === undefined || includeGst === null) return "…";
    if (includeGst) return formatCurrency(price);
    if (rate === null || rate === undefined) return `${formatCurrency(price)} + GST`;
    return formatCurrency(priceWithGst(price, rate, false) ?? price);
  };

  const original = bill.buyer;
  const missing = newTotal !== null ? fillableFields(original, newTotal) : [];
  const who = original?.name || bill.customer?.full_name || "Walk-in";
  const state = original?.state_code ? `${original.state ?? ""} (${original.state_code})`.trim() : null;

  const customerBox = (
    <div className="space-y-2">
      <p className="text-sm font-medium text-gray-800 dark:text-white/90">
        {who}
        {bill.customer?.mobile ? ` · ${bill.customer.mobile}` : ""}
      </p>
      <BuyerLine label="GSTIN" value={original?.gstin} />
      <BuyerLine label="Business" value={original?.business_name} />
      <BuyerLine label="Address" value={original?.address} />
      <BuyerLine label="State" value={state} />
      <p className="text-xs text-gray-500">The new bill keeps the original bill&apos;s customer and buyer details.</p>
      {missing.length > 0 && newTotal !== null && (
        <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-500/40 dark:bg-amber-500/10">
          <p className="text-xs font-medium text-amber-800 dark:text-amber-300">{THRESHOLD_MESSAGE}</p>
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
  );

  const footer = (
    <div className="space-y-3 text-sm">
      <div>
        <label htmlFor="exchange-coupon" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Coupon
        </label>
        <input
          id="exchange-coupon"
          type="text"
          value={cart.couponCode}
          onChange={(e) => cart.setCouponCode(e.target.value.toUpperCase())}
          placeholder="Enter coupon code"
          disabled={disabled || cart.cart.length === 0}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:outline-none disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        />
        {summary?.coupon_error && <p className="mt-1 text-xs text-red-600">{summary.coupon_error}</p>}
        {summary && !summary.coupon_error && summary.coupon_code && (
          <p className="mt-1 text-xs text-green-600">
            {summary.coupon_code} applied: you save {formatCurrency(summary.discount_amount)}
          </p>
        )}
      </div>
      <div className="space-y-1.5">
        <div className="flex justify-between text-gray-600 dark:text-gray-400">
          <span>Credit</span>
          <span>{credit !== null ? rupees(credit) : "—"}</span>
        </div>
        <div className="flex justify-between text-gray-600 dark:text-gray-400">
          <span>New bill total</span>
          <span>{newTotal !== null ? rupees(newTotal) : "—"}</span>
        </div>
        {summary && (
          <p className="text-xs text-gray-500">{summary.prices_include_gst ? "Prices include GST" : "GST added on top"}</p>
        )}
        <div className="flex justify-between border-t border-gray-100 pt-2 text-base font-bold text-gray-900 dark:border-gray-800 dark:text-white">
          <span>{step === "refund" ? "Give back" : step === "pay" ? "Customer pays" : "Difference"}</span>
          <span>
            {step === null || quote?.difference == null
              ? "—"
              : step === "even"
                ? "Nothing to pay"
                : rupees(Math.abs(quote.difference))}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-[640px] min-h-0 gap-4">
      <ProductSearchPanel
        inputRef={searchRef}
        search={search}
        onSearchChange={setSearch}
        products={searchData?.products}
        loading={isLoading}
        priceText={priceText}
        onAdd={cart.addToCart}
      />
      <CartPanel
        cart={cart.cart}
        quoteLines={newBill?.lines}
        quantityErrors={cart.quantityErrors}
        focusLineId={cart.focusLineId}
        focusSeq={cart.focusSeq}
        priceText={priceText}
        onClear={cart.clear}
        onStep={cart.step}
        onQuantityText={cart.setQuantityText}
        onQuantityDone={() => searchRef.current?.focus()}
        onRemove={cart.remove}
        customer={customerBox}
        footer={footer}
      />
    </div>
  );
}
