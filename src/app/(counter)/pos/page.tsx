"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { usePOSProductSearch, usePOSCart, useCreatePOSOrder } from "@/hooks/usePOS";
import type { BuyerDraft, OfflineOrderResponse } from "@/services/pos.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { priceWithGst } from "@/utils/margin";
import { useTaxSettings } from "@/hooks/useTaxSettings";
import { useInvoiceSettings } from "@/hooks/usePosSettings";
import { usePermissions } from "@/context/AuthContext";
import { TAX_READ_PERMISSIONS } from "@/components/products/product-form/tabs/PricingTab";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Can from "@/components/auth/Can";
import ProductSearchPanel from "@/components/pos/cart/ProductSearchPanel";
import BillTable from "@/components/pos/counter/BillTable";
import { useClearBill } from "@/components/pos/counter/useClearBill";
import { cartSignature } from "@/components/pos/cart/cartOps";
import CustomerBox from "@/components/pos/customer/CustomerBox";
import { EMPTY_BUYER, saleBuyerFields } from "@/components/pos/customer/buyerDraft";
import { firstBuyerProblem } from "@/utils/buyerRules";
import PaymentWindow from "@/components/pos/payment/PaymentWindow";
import { formatRupeesShort, type PaymentRow } from "@/components/pos/payment/paymentMath";
import { paymentsBody } from "@/components/pos/payment/saleBody";
import { isNoAnswer, saleKeyFor, saleSignature, type SaleKeyState } from "@/components/pos/saleKey";
import { useSalesOnline } from "@/components/pos/useSalesOnline";
import NoInternetBanner from "@/components/pos/NoInternetBanner";
import DoneScreen from "@/components/pos/DoneScreen";
import CounterTopBar from "@/components/pos/counter/CounterTopBar";
import ShortcutBar, { type PosAction } from "@/components/pos/counter/ShortcutBar";
import { useLeaveGuard } from "@/components/pos/counter/useLeaveGuard";

const NO_ANSWER_MESSAGE = "No answer from the server. Check the connection and press Complete Sale again.";
/** While sales are paused by a request with no answer, the quote is asked again this often. */
const RECHECK_MS = 5000;

function POSPageContent() {
  const [productSearch, setProductSearch] = useState("");
  // The bill's buyer details (the customer itself lives in usePOSCart, which the quote reads).
  const [buyer, setBuyer] = useState<BuyerDraft>(EMPTY_BUYER);
  const [paymentOpen, setPaymentOpen] = useState(false);
  // The total the Payment window opened with; the window waits while the quote reads otherwise.
  const [paymentTotal, setPaymentTotal] = useState<number | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  // The saved bill: the done screen shows while it is set.
  const [doneBill, setDoneBill] = useState<OfflineOrderResponse | null>(null);
  // The sale key (saleKeyFor): kept across a failed or unanswered attempt, renewed after a
  // success or when the cart or the quoted total changes. Read only in handlers.
  const saleKeyRef = useRef<SaleKeyState | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Prices shown with GST (what the customer pays per unit). Totals still come from the server quote.
  const { can, admin } = usePermissions();
  const { data: taxSettings } = useTaxSettings({ enabled: can(TAX_READ_PERMISSIONS) });
  const {
    cart,
    selectedCustomer,
    setSelectedCustomer,
    couponCode,
    setCouponCode,
    addToCart,
    updateQuantity,
    setQuantityText,
    quantityErrors,
    focusLineId,
    focusSeq,
    lastLineId,
    lastFlashSeq,
    lastQuoteLines,
    removeFromCart,
    clearCart,
    totals,
    quoteStatus,
  } = usePOSCart();
  // The bill row picked with a click or the arrows (Del removes it, task 8). A removed line just
  // stops matching any row.
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);

  // Online only: the banner shows when the browser is offline or a request got no answer, and
  // clears once the browser is online and the next quote succeeds.
  const { online, browserOnline, markNoAnswer, markQuoteOk } = useSalesOnline();
  const { updatedAt: quoteUpdatedAt, error: quoteFailure, refetch: refetchQuote } = quoteStatus;
  useEffect(() => {
    if (quoteUpdatedAt) markQuoteOk();
  }, [quoteUpdatedAt, markQuoteOk]);
  useEffect(() => {
    if (quoteFailure && isNoAnswer(quoteFailure)) markNoAnswer();
  }, [quoteFailure, markNoAnswer]);
  const hasCart = cart.length > 0;
  useEffect(() => {
    // Paused with the browser online: ask for the quote again until the server answers.
    if (online || !browserOnline || !hasCart) return;
    const timer = setInterval(() => void refetchQuote(), RECHECK_MS);
    return () => clearInterval(timer);
  }, [online, browserOnline, hasCart, refetchQuote]);

  // Bills print "Tax Invoice" only with a store GSTIN (Settings → Tax).
  const { data: invoiceSettings } = useInvoiceSettings();
  const missingGstin = !!invoiceSettings && !invoiceSettings.gstin;

  const { data: searchData, isLoading: loadingProducts } = usePOSProductSearch(productSearch);
  const products = searchData?.products;
  const priceText = (price: number, rate?: number | null) => {
    // The store setting comes from the tax settings, the product search or the quote.
    // Until one of them has answered, show a placeholder, never a bare number.
    const includeGst =
      taxSettings?.prices_include_gst ?? searchData?.prices_include_gst ?? totals.quote?.summary.prices_include_gst;
    if (includeGst === undefined || includeGst === null) return "…";
    if (includeGst) return formatCurrency(price);
    // With no known rate we never guess an exact figure: show the price with "+ GST".
    if (rate === null || rate === undefined) return `${formatCurrency(price)} + GST`;
    return formatCurrency(priceWithGst(price, rate, false) ?? price);
  };

  const { mutate: createOrder, isPending: creatingOrder } = useCreatePOSOrder();

  // Focus search input on mount
  useEffect(() => {
    searchInputRef.current?.focus();
  }, []);

  // Clearing the cart also clears the customer (usePOSCart), so the buyer goes with it.
  const handleClearCart = useCallback(() => {
    clearCart();
    setBuyer(EMPTY_BUYER);
    searchInputRef.current?.focus();
  }, [clearCart]);
  // Clear bill asks first when the bill has lines ("Clear this bill? Its lines will be lost.").
  const { askClear } = useClearBill(cart.length > 0, handleClearCart);

  // Change and the payment checks use only the server quote's total.
  const quotedTotal = totals.canCharge ? totals.total : null;
  const quoteFresh = totals.canCharge && !totals.isQuoting && quotedTotal !== null;
  const summary = totals.quote?.summary;
  // The buyer details must pass the bill's rules (GSTIN, ₹50,000) before the sale can complete.
  const buyerProblem = firstBuyerProblem(buyer, quotedTotal ?? 0);
  const signature = saleSignature(cartSignature(cart, couponCode), quotedTotal);

  const openPayment = useCallback(() => {
    if (cart.length === 0 || !quoteFresh) return;
    saleKeyRef.current = saleKeyFor(saleKeyRef.current, signature);
    setPaymentTotal(quotedTotal);
    setPayError(null);
    setPaymentOpen(true);
  }, [cart.length, quoteFresh, signature, quotedTotal]);

  const handleCompleteSale = useCallback(
    (rows: PaymentRow[]) => {
      if (cart.length === 0 || !quoteFresh || quotedTotal !== paymentTotal || !online || creatingOrder) return;
      // Same signature and not yet saved: the same key, so a retry returns the bill already saved.
      const keyState = saleKeyFor(saleKeyRef.current, signature);
      saleKeyRef.current = keyState;
      setPayError(null);
      createOrder(
        {
          items: cart.map((item) => ({
            product_id: item.product_id,
            variant_id: item.variant_id,
            quantity: item.quantity,
          })),
          customer_id: selectedCustomer?.id || undefined,
          // Send the coupon the server just priced
          ...(summary?.coupon_code ? { coupon_code: summary.coupon_code } : {}),
          payments: paymentsBody(rows),
          sale_key: keyState.key,
          // The buyer details as the screen shows them (blank as null)
          ...saleBuyerFields(buyer),
        },
        {
          onSuccess: ({ order }) => {
            saleKeyRef.current = { ...keyState, settled: true };
            setPaymentOpen(false);
            setDoneBill(order);
          },
          onError: (error: Error) => {
            // Keep the key and the window either way: pressing again is safe.
            if (isNoAnswer(error)) {
              markNoAnswer();
              setPayError(NO_ANSWER_MESSAGE);
              return;
            }
            setPayError(error?.message || "Couldn't save the sale. Try again.");
            // The server refused (stock or price changed): ask for the quote again, so the bill
            // shows the new line errors and total. The sale key rules stay as they are.
            void refetchQuote();
          },
        }
      );
    },
    [cart, quoteFresh, quotedTotal, paymentTotal, online, creatingOrder, signature, selectedCustomer, summary, buyer, createOrder, markNoAnswer, refetchQuote]
  );

  // Leaving with lines asks first (top bar links, the GSTIN link, reload or close). The done screen's
  // bill is already saved, so it doesn't ask there.
  const { confirmLeave } = useLeaveGuard(cart.length > 0 && !doneBill);

  const canCharge = can("pos.create") && cart.length > 0 && quoteFresh;
  const handleShortcut = useCallback(
    (action: PosAction) => {
      if (action === "scan" || action === "back") {
        searchInputRef.current?.focus();
        if (action === "scan") searchInputRef.current?.select();
      } else if (action === "charge") {
        openPayment();
      }
    },
    [openPayment]
  );

  const handleNewSale = useCallback(() => {
    clearCart();
    setBuyer(EMPTY_BUYER);
    setDoneBill(null);
    setPaymentOpen(false);
    setPayError(null);
    saleKeyRef.current = null;
    searchInputRef.current?.focus();
  }, [clearCart]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CounterTopBar adminName={admin?.full_name} online={online} confirmLeave={confirmLeave} />
      <NoInternetBanner show={!online} variant="strip" />
      {missingGstin && (
        <p className="flex h-8 shrink-0 items-center bg-pos-warn-bg px-4 text-[13px] text-pos-warn-text">
          <span>
            Add the store GSTIN in{" "}
            <Link
              href="/settings/tax"
              onClick={(e) => confirmLeave("/settings/tax", e)}
              className="pos-focus-ring rounded-sm font-semibold underline underline-offset-2"
            >
              Settings → Tax
            </Link>{" "}
            to print tax invoices
          </span>
        </p>
      )}
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_clamp(400px,34vw,600px)]">
        {/* Left: the search (until task 6 brings the scan bar and dropdown) above the bill. */}
        <div className="grid min-h-0 grid-rows-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
          <ProductSearchPanel
            inputRef={searchInputRef}
            search={productSearch}
            onSearchChange={setProductSearch}
            products={products}
            loading={loadingProducts}
            priceText={priceText}
            onAdd={addToCart}
          />
          <BillTable
            cart={cart}
            quoteLines={totals.quote?.lines}
            lastQuoteLines={lastQuoteLines}
            quantityErrors={quantityErrors}
            focusLineId={focusLineId}
            focusSeq={focusSeq}
            lastLineId={lastLineId}
            lastFlashSeq={lastFlashSeq}
            selectedLineId={selectedLineId}
            priceText={priceText}
            onClear={askClear}
            onStep={(item, qty) => updateQuantity(item.product_id, item.variant_id, qty)}
            onQuantityText={setQuantityText}
            onQuantityDone={() => searchInputRef.current?.focus()}
            onRemove={(item) => removeFromCart(item.product_id, item.variant_id)}
            onSelectRow={setSelectedLineId}
          />
        </div>

        {/* Right: customer, coupon, totals and Charge (task 7 brings the new column). */}
        <aside className="flex min-h-0 flex-col overflow-y-auto rounded-md border border-pos-rule bg-pos-paper">
          <div className="p-4">
            <CustomerBox
              value={{ customer: selectedCustomer, buyer }}
              onChange={(next) => {
                setSelectedCustomer(next.customer);
                setBuyer(next.buyer);
              }}
              total={totals.lastKnownTotal ?? 0}
            />
          </div>
          <div className="shrink-0 border-t border-pos-rule p-4">
            <>
              {/* Coupon */}
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Coupon
                </label>
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  disabled={cart.length === 0}
                  className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm uppercase focus:border-brand-500 focus:outline-none disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                />
                {totals.couponError && (
                  <p className="mt-1 text-xs text-red-600">{totals.couponError}</p>
                )}
                {summary && !totals.couponError && summary.coupon_code && (
                  <p className="mt-1 text-xs text-green-600">
                    {summary.coupon_code} applied: you save {formatCurrency(summary.discount_amount)}
                  </p>
                )}
                {summary?.coupon_note && !totals.couponError && (
                  <p className="mt-1 text-xs text-gray-500">{summary.coupon_note}</p>
                )}
              </div>

              {/* Totals (server quote) */}
              <div className="space-y-2 text-sm">
                {cart.length > 0 && totals.quoteError ? (
                  <p className="text-red-600">Could not price this sale. Change the cart or try again.</p>
                ) : cart.length > 0 && !summary ? (
                  <p className="text-gray-500">Calculating totals...</p>
                ) : summary ? (
                  <>
                    <div className="flex justify-between text-gray-600 dark:text-gray-400">
                      <span>Subtotal ({totals.itemCount} items)</span>
                      <span>{formatCurrency(summary.subtotal)}</span>
                    </div>
                    {summary.discount_amount > 0 && (
                      <div className="flex justify-between text-green-600">
                        <span>Coupon discount</span>
                        <span>-{formatCurrency(summary.discount_amount)}</span>
                      </div>
                    )}
                    {summary.delivery_charge > 0 && (
                      <div className="flex justify-between text-gray-600 dark:text-gray-400">
                        <span>Delivery</span>
                        <span>{formatCurrency(summary.delivery_charge)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-gray-600 dark:text-gray-400">
                      <span>Taxable value</span>
                      <span>{formatCurrency(summary.taxable_amount)}</span>
                    </div>
                    <div className="flex justify-between text-gray-600 dark:text-gray-400">
                      <span>CGST</span>
                      <span>{formatCurrency(summary.cgst_amount)}</span>
                    </div>
                    <div className="flex justify-between text-gray-600 dark:text-gray-400">
                      <span>SGST</span>
                      <span>{formatCurrency(summary.sgst_amount)}</span>
                    </div>
                    {summary.round_off !== 0 && (
                      <div className="flex justify-between text-gray-600 dark:text-gray-400">
                        <span>Round off</span>
                        <span>{formatCurrency(summary.round_off)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white">
                      <span>Total</span>
                      <span>{formatCurrency(summary.total_amount)}</span>
                    </div>
                    <p className="text-xs text-gray-500">
                      {summary.prices_include_gst ? "Prices include GST" : "GST added on top"}
                    </p>
                  </>
                ) : (
                  <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white">
                    <span>Total</span>
                    <span>{formatCurrency(0)}</span>
                  </div>
                )}
              </div>

              {/* Charge: opens the Payment window */}
              <Can permission="pos.create">
                <button
                  type="button"
                  onClick={openPayment}
                  disabled={cart.length === 0 || !quoteFresh}
                  className="mt-4 w-full rounded-xl bg-green-600 py-3 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {quotedTotal !== null ? `Charge ${formatRupeesShort(quotedTotal)}` : "Charge"}
                </button>
              </Can>
            </>
          </div>
        </aside>
      </main>

      <ShortcutBar
        enabled={{ scan: true, back: true, charge: canCharge }}
        onAction={handleShortcut}
      />

      <PaymentWindow
        isOpen={paymentOpen && !doneBill}
        onClose={() => setPaymentOpen(false)}
        total={paymentTotal ?? 0}
        quoteFresh={quoteFresh && quotedTotal === paymentTotal}
        online={online}
        buyerProblem={buyerProblem}
        submitting={creatingOrder}
        error={payError}
        onComplete={handleCompleteSale}
      />

      {doneBill && (
        <DoneScreen bill={doneBill} online={online} onNoAnswer={markNoAnswer} onNewSale={handleNewSale} />
      )}
    </div>
  );
}

export default function POSPage() {
  return (
    <PermissionGuard permission="pos.view">
      <POSPageContent />
    </PermissionGuard>
  );
}
