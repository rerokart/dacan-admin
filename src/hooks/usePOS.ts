"use client";

import { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import {
  posService,
  type POSProduct,
  type POSCustomer,
  type POSCartItem,
  type CreateOfflineOrderRequest,
  type CreatePOSCustomerRequest,
  type POSQuoteRequest,
} from "@/services/pos.service";
import { posBillsService } from "@/services/posBills.service";
import { useToast } from "@/components/ui/toast";
import {
  addToCart as addToCartOp,
  lineIdOf,
  removeLine,
  setLineQuantity,
} from "@/components/pos/cart/cartOps";
import { posKeys } from "./queryKeys";
import { invalidateAfterPosChange } from "./posInvalidation";
import { LOCKED_BILL_MESSAGE } from "@/components/pos/counter/leaveRules";

// Query keys live in queryKeys.ts (re-exported so existing imports keep working).
export { posKeys };

// Search Products for POS. keepPrevious: the last results stay (as placeholder data, flagged by
// isPlaceholderData) while the next query is on its way, so the counter's list doesn't blink per key.
export const usePOSProductSearch = (query: string, enabled = true, keepPrevious = false) => {
  return useQuery({
    queryKey: posKeys.products(query),
    queryFn: () => posService.searchProducts(query),
    enabled: enabled && query.length >= 2,
    ...(keepPrevious ? { placeholderData: keepPreviousData } : {}),
  });
};

// Look up a scanned barcode / GTIN. Resolves to null when nothing matches (404).
// No toast here: the POS page shows the message next to the search box.
export const usePOSScan = () =>
  useMutation({
    mutationFn: (code: string) => posService.scan(code),
  });

/** Customer search starts at this many digits (the server refuses fewer). */
export const CUSTOMER_SEARCH_MIN_DIGITS = 4;

// Search Customers
export const usePOSCustomerSearch = (phone: string, enabled = true) => {
  return useQuery({
    queryKey: posKeys.customers(phone),
    queryFn: () => posService.searchCustomers(phone),
    enabled: enabled && phone.length >= CUSTOMER_SEARCH_MIN_DIGITS,
  });
};

// Create Customer. No error toast: the new-customer window shows the server's message inline.
export const useCreatePOSCustomer = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: CreatePOSCustomerRequest) => posService.createCustomer(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...posKeys.all, "customers"] });
      toast.success("Customer created successfully!");
    },
  });
};

// Server-priced totals for a cart (GST, coupon, round-off). Off for an empty cart.
// staleTime 0: a remount or a refetch never reuses a cached answer (stock and prices move).
export const usePOSQuote = (request: POSQuoteRequest, enabled = true) => {
  return useQuery({
    queryKey: posKeys.quote(request),
    queryFn: () => posService.quoteOrder(request),
    enabled: enabled && request.items.length > 0,
    staleTime: 0,
    placeholderData: (previous) => previous,
  });
};

// Save a sale. No error toast: the Payment window shows the message (and keeps the sale key).
// The success toast names the invoice number (an older backend answers without one).
export const useCreatePOSOrder = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: CreateOfflineOrderRequest) => posService.createOfflineOrder(data),
    onSuccess: ({ order, replay }) => {
      // Stock, the POS search, bills, daily sales and the dashboard all change with a sale.
      invalidateAfterPosChange(queryClient, [order.id]);
      const number = order.invoice_number || order.order_number;
      toast.success(replay ? `Bill ${number} was already saved` : `Bill ${number} saved`);
    },
  });
};

// Email a bill's PDF. No toast: the email window shows "Bill sent to …" or the server's message.
export const useEmailBill = () =>
  useMutation({
    mutationFn: ({ id, email }: { id: string; email: string }) => posBillsService.emailBill(id, email),
  });

// POS Cart Hook
// Every cart change goes through the pure cartOps helpers (new arrays, the old
// state is never changed). The latest cart is also kept in a ref, so two scans
// answered before the next render both count.
export const usePOSCart = ({ isLocked }: { isLocked?: () => boolean } = {}) => {
  const [cart, setCart] = useState<POSCartItem[]>([]);
  const cartRef = useRef<POSCartItem[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<POSCustomer | null>(
    null
  );
  const [couponCode, setCouponCode] = useState("");
  // The loose line whose quantity box should take the cursor; `focusSeq` changes on
  // every request, so a second scan of the same product focuses the box again.
  const [focus, setFocus] = useState<{ lineId: string | null; seq: number }>({ lineId: null, seq: 0 });
  // Messages under the quantity boxes (the cart keeps the last good quantity meanwhile).
  const [quantityErrors, setQuantityErrors] = useState<Record<string, string>>({});
  // The last line added or changed (the bill's left bar, and the line F6 goes to). `flashSeq` changes
  // on every add only, so a repeat scan of the same line flashes it again but typing doesn't.
  const [last, setLast] = useState<{ lineId: string | null; flashSeq: number }>({ lineId: null, flashSeq: 0 });
  const markChanged = useCallback((lineId: string) => {
    setLast((prev) => (prev.lineId === lineId ? prev : { ...prev, lineId }));
  }, []);
  const forgetLast = useCallback((lineId: string | null) => {
    setLast((prev) => (lineId === null || prev.lineId === lineId ? { ...prev, lineId: null } : prev));
  }, []);

  const commit = useCallback((next: POSCartItem[]) => {
    cartRef.current = next;
    setCart(next);
  }, []);

  const dropErrors = useCallback((keep: (lineId: string) => boolean) => {
    setQuantityErrors((prev) => {
      const kept = Object.fromEntries(Object.entries(prev).filter(([id]) => keep(id)));
      return Object.keys(kept).length === Object.keys(prev).length ? prev : kept;
    });
  }, []);

  // Locked while a sale has no answer: the bill on screen must stay the bill that was sent.
  const locked = useCallback(() => isLocked?.() === true, [isLocked]);

  /** Adds a product or one of its variants; answers which quantity box got the cursor. */
  const addToCart = useCallback(
    (product: POSProduct, variantId?: string): { focusLineId: string | null; locked?: boolean } => {
      if (locked()) return { focusLineId: null, locked: true };
      const variant = variantId ? product.variants?.find((v) => v.id === variantId) ?? null : null;
      // A variant id the answer doesn't list is never sold as the product itself.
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
    [commit, locked]
  );

  /** Puts the cursor in a line's quantity box (F6, Enter on a bill row): the loose box, or the whole-unit typed box. */
  const focusLine = useCallback((lineId: string) => {
    if (!cartRef.current.some((line) => line.line_id === lineId)) return;
    setFocus((prev) => ({ lineId, seq: prev.seq + 1 }));
  }, []);

  /** − / + on a whole-unit line; 0 or less removes the line. */
  const updateQuantity = useCallback(
    (productId: string, variantId: string | undefined, quantity: number) => {
      if (locked()) return;
      const lineId = lineIdOf(productId, variantId);
      if (quantity <= 0) {
        commit(removeLine(cartRef.current, lineId));
        dropErrors((id) => id !== lineId);
        forgetLast(lineId);
        return;
      }
      const result = setLineQuantity(cartRef.current, lineId, String(quantity));
      if (!result.error) {
        commit(result.cart);
        // A good quantity replaces whatever was typed in the line's box before.
        dropErrors((id) => id !== lineId);
        markChanged(lineId);
      }
    },
    [commit, dropErrors, forgetLast, markChanged, locked]
  );

  /**
   * Text typed in a line's quantity box ("2.5", or a whole number in the typed box of a whole-unit line).
   * Answers the message when the cart didn't take it (the line keeps its last good quantity), else null.
   */
  const setQuantityText = useCallback(
    (lineId: string, text: string): string | null => {
      if (locked()) return LOCKED_BILL_MESSAGE;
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
      dropErrors((id) => id !== lineId);
      return null;
    },
    [commit, dropErrors, markChanged, locked]
  );

  const removeFromCart = useCallback(
    (productId: string, variantId?: string) => {
      if (locked()) return;
      const lineId = lineIdOf(productId, variantId);
      commit(removeLine(cartRef.current, lineId));
      dropErrors((id) => id !== lineId);
      forgetLast(lineId);
    },
    [commit, dropErrors, forgetLast, locked]
  );

  const clearCart = useCallback(() => {
    commit([]);
    setQuantityErrors({});
    setFocus((prev) => ({ lineId: null, seq: prev.seq }));
    forgetLast(null);
    setSelectedCustomer(null);
    setCouponCode("");
  }, [commit, forgetLast]);

  // Totals come from the server quote, never from a local GST calculation.
  // The request is debounced (300 ms); until the quote for the current cart,
  // customer and coupon has arrived, no total is shown and `canCharge` is false.
  const liveRequest = useMemo<POSQuoteRequest>(
    () => ({
      items: cart.map((item) => ({
        product_id: item.product_id,
        variant_id: item.variant_id,
        quantity: item.quantity,
      })),
      // Walk-in has an empty id: send no customer
      customer_id: selectedCustomer?.id || undefined,
      coupon_code: couponCode.trim() || undefined,
    }),
    [cart, selectedCustomer, couponCode]
  );
  const liveKey = JSON.stringify(liveRequest);
  const [debounced, setDebounced] = useState<{ key: string; request: POSQuoteRequest }>(
    { key: liveKey, request: liveRequest }
  );
  useEffect(() => {
    if (debounced.key === liveKey) return;
    const timer = setTimeout(
      () => setDebounced({ key: liveKey, request: liveRequest }),
      300
    );
    return () => clearTimeout(timer);
  }, [liveKey, liveRequest, debounced.key]);

  const hasCart = cart.length > 0;
  const {
    data: quoteData,
    isFetching,
    isPlaceholderData,
    isError,
    error: quoteFailure,
    dataUpdatedAt: quoteUpdatedAt,
    refetch: refetchQuote,
  } = usePOSQuote(debounced.request, hasCart);
  const isStale = hasCart && debounced.key !== liveKey;
  // An empty cart must never show the last cart's totals; a placeholder is the
  // previous request's quote and does not count as current.
  const quote = hasCart && !isStale && !isPlaceholderData && !isError ? quoteData : undefined;
  const isQuoting = hasCart && !isError && (isStale || isFetching || isPlaceholderData);
  const lineErrors = (quote?.lines ?? []).filter((line) => line.error);
  const couponError = quote?.summary.coupon_error ?? null;
  const hasQuantityError = Object.keys(quantityErrors).length > 0;
  const totals = {
    subtotal: quote?.summary.subtotal ?? null,
    discount: quote?.summary.discount_amount ?? 0,
    tax: quote?.summary.tax_amount ?? null,
    total: quote?.summary.total_amount ?? null,
    // The last total the server priced for this cart, also while a newer quote is on its way
    // (the buyer box uses it for the ₹50,000 rule, so it doesn't close and reopen on each change).
    lastKnownTotal: hasCart ? quoteData?.summary.total_amount ?? null : null,
    // Lines, not units: 2.5 m and 3 hinges are 2 items
    itemCount: cart.length,
    quote,
    isQuoting,
    quoteError: hasCart && isError && !isStale,
    couponError,
    lineErrors,
    // Only a fresh, error-free server quote may be charged, and no quantity box
    // may hold text the cart didn't take.
    canCharge: !!quote && lineErrors.length === 0 && !couponError && !hasQuantityError,
  };

  return {
    cart,
    selectedCustomer,
    setSelectedCustomer,
    couponCode,
    setCouponCode,
    addToCart,
    updateQuantity,
    setQuantityText,
    quantityErrors,
    focusLineId: focus.lineId,
    focusSeq: focus.seq,
    focusLine,
    /** The last line added or changed (null after it is removed or the bill is cleared) */
    lastLineId: last.lineId,
    /** Changes on every add (a repeat add of the same line too): the bill flashes that row again */
    lastFlashSeq: last.flashSeq,
    /** The last answered quote's lines, also while a newer quote is on its way (for muted Amounts) */
    lastQuoteLines: hasCart ? quoteData?.lines : undefined,
    /** The last answered quote's summary, also while a newer quote is on its way (muted totals rows) */
    lastQuoteSummary: hasCart ? quoteData?.summary : undefined,
    removeFromCart,
    clearCart,
    totals,
    /** For the no-internet rule: when the last quote arrived, its error, and a way to ask again */
    quoteStatus: { updatedAt: hasCart ? quoteUpdatedAt : 0, error: hasCart ? quoteFailure : null, refetch: refetchQuote },
  };
};
