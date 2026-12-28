"use client";

import React, { useState, useCallback, useRef, useEffect } from "react";
import Link from "next/link";
import { usePOSCart, useCreatePOSOrder } from "@/hooks/usePOS";
import type { BuyerDraft, CreateOfflineOrderRequest, OfflineOrderResponse, POSCartItem } from "@/services/pos.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { addQuantities, isLooseUnit } from "@/utils/quantity";
import { priceWithGst } from "@/utils/margin";
import { useTaxSettings } from "@/hooks/useTaxSettings";
import { useInvoiceSettings } from "@/hooks/usePosSettings";
import { usePermissions } from "@/context/AuthContext";
import { TAX_READ_PERMISSIONS } from "@/components/products/product-form/tabs/PricingTab";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Can from "@/components/auth/Can";
import ScanBar from "@/components/pos/counter/ScanBar";
import SearchDropdown from "@/components/pos/counter/SearchDropdown";
import { useScanSearch } from "@/components/pos/counter/useScanSearch";
import BillTable, { focusBillRow } from "@/components/pos/counter/BillTable";
import { useClearBill } from "@/components/pos/counter/useClearBill";
import { rowAfterRemove } from "@/components/pos/counter/billRows";
import { cartSignature } from "@/components/pos/cart/cartOps";
import CustomerBox, { type CustomerBoxHandle } from "@/components/pos/customer/CustomerBox";
import CouponField from "@/components/pos/counter/CouponField";
import TotalsBlock from "@/components/pos/counter/TotalsBlock";
import ChargeButton from "@/components/pos/counter/ChargeButton";
import { chargeBlockReason } from "@/components/pos/counter/chargeBlock";
import { useTaxDetailsOpen } from "@/components/pos/counter/useTaxDetailsOpen";
import { EMPTY_BUYER, saleBuyerFields } from "@/components/pos/customer/buyerDraft";
import { firstBuyerProblem } from "@/utils/buyerRules";
import PaymentWindow from "@/components/pos/payment/PaymentWindow";
import type { PaymentRow } from "@/components/pos/payment/paymentMath";
import { paymentsBody } from "@/components/pos/payment/saleBody";
import { isNoAnswer, saleFailureStep, saleKeyFor, saleSignature, type SaleKeyState } from "@/components/pos/saleKey";
import { useSalesOnline } from "@/components/pos/useSalesOnline";
import NoInternetBanner from "@/components/pos/NoInternetBanner";
import DoneScreen from "@/components/pos/DoneScreen";
import CounterTopBar from "@/components/pos/counter/CounterTopBar";
import ShortcutBar from "@/components/pos/counter/ShortcutBar";
import { lessStep, type BarAction } from "@/components/pos/counter/shortcuts";
import { usePosShortcuts, type ShortcutContext, type ShortcutHandlers } from "@/components/pos/counter/usePosShortcuts";
import { useLeaveGuard } from "@/components/pos/counter/useLeaveGuard";
import { LOCKED_BILL_MESSAGE } from "@/components/pos/counter/leaveRules";
import { useScanCapture } from "@/components/pos/counter/useScanCapture";
import { HELD_FULL_NOTE, heldScanNote } from "@/components/pos/counter/heldScans";
import QuickItemsPanel from "@/components/pos/quick/QuickItemsPanel";
import { useQuickItems } from "@/components/pos/quick/useQuickItems";

const NO_ANSWER_MESSAGE = "No answer from the server. Check the connection and press Complete Sale again.";
// A timeout: the server may have saved the bill. The next press sends the same sale, never a second bill.
const SLOW_ANSWER_MESSAGE =
  "The server is slow to answer. The bill may already be saved: press Complete Sale again to check. It won't be billed twice.";
/** While sales are paused by a request with no answer, the quote is asked again this often. */
const RECHECK_MS = 5000;

/** A line as the notes name it: "Hinge (4 inch)". */
const lineName = (item: POSCartItem) => (item.variant_name ? `${item.name} (${item.variant_name})` : item.name);

/** What the page's own live regions say ("Removed …" politely, a blocked F9 assertively). */
type Spoken = { text: string; tone: "polite" | "assertive"; seq: number };

function POSPageContent() {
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
  // A sale that got no answer (ISSUE-06): the exact body (with its sale key) and total it was sent
  // with. Until the server answers, Charge and Complete Sale resend it as it is, whatever the quote
  // says now (the saved bill may have taken the last stock). Cleared by an answer or a cleared bill.
  const pendingSaleRef = useRef<{ body: CreateOfflineOrderRequest; total: number } | null>(null);
  const [salePending, setSalePending] = useState(false);
  const setPending = useCallback((value: { body: CreateOfflineOrderRequest; total: number } | null) => {
    pendingSaleRef.current = value;
    setSalePending(value !== null);
  }, []);

  const searchInputRef = useRef<HTMLInputElement>(null);
  // F3 and F8 put the cursor here.
  const customerRef = useRef<CustomerBoxHandle>(null);
  const couponInputRef = useRef<HTMLInputElement>(null);
  const [taxOpen, setTaxOpen] = useTaxDetailsOpen();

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
    focusLine,
    lastLineId,
    lastFlashSeq,
    lastQuoteLines,
    lastQuoteSummary,
    removeFromCart,
    clearCart,
    totals,
    quoteStatus,
  } = usePOSCart({ isLocked: useCallback(() => pendingSaleRef.current !== null, []) });
  // The bill row picked with a click or the arrows (Del removes it). A removed line just stops
  // matching any row.
  const [selectedLineId, setSelectedLineId] = useState<string | null>(null);
  // F9 while Charge is blocked: the reason flashes (the counter restarts it) and is announced.
  const [chargeFlash, setChargeFlash] = useState(0);
  const [spoken, setSpoken] = useState<Spoken>({ text: "", tone: "polite", seq: 0 });
  const say = useCallback(
    (text: string, tone: Spoken["tone"]) => setSpoken((prev) => ({ text, tone, seq: prev.seq + 1 })),
    []
  );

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

  // The scan box and its result list: the search, the scan path and the combobox keys.
  const {
    searchData,
    scan: scanCode,
    add: addFromSearch,
    choose: chooseProduct,
    notify: notifyScan,
    bar: scanBar,
    list: searchList,
  } = useScanSearch({ onAdd: addToCart, inputRef: searchInputRef });
  // Quick items under the bill: pinned from the result list's star, added with one tap.
  const {
    paneRef: quickPaneRef,
    visible: quickVisible,
    panel: quickPanel,
    isPinned,
    togglePin,
  } = useQuickItems({
    searchEmpty: scanBar.search === "",
    lineCount: cart.length,
    add: addFromSearch,
    choose: chooseProduct,
    notify: notifyScan,
  });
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
  // The "Added …" note belongs to the old bill: it goes too (QA 2026-12-24 ISSUE-010).
  const handleClearCart = useCallback(() => {
    setPending(null);
    clearCart();
    setBuyer(EMPTY_BUYER);
    notifyScan(null);
    searchInputRef.current?.focus();
  }, [clearCart, notifyScan, setPending]);
  // Clear bill asks first when the bill has lines ("Clear this bill? Its lines will be lost.").
  const { askClear } = useClearBill(cart.length > 0, handleClearCart, salePending);

  // Change and the payment checks use only the server quote's total.
  const quotedTotal = totals.canCharge ? totals.total : null;
  const quoteFresh = totals.canCharge && !totals.isQuoting && quotedTotal !== null;
  const summary = totals.quote?.summary;
  // The buyer details must pass the bill's rules (GSTIN, ₹50,000) before the sale can complete.
  const buyerProblem = firstBuyerProblem(buyer, quotedTotal ?? 0);
  const signature = saleSignature(cartSignature(cart, couponCode), quotedTotal);
  // Charge is grey with the first reason under it (offline, empty, quantities, lines, coupon, quote, buyer).
  const chargeReason = salePending ? null : chargeBlockReason({
    online,
    lineCount: cart.length,
    hasQuantityError: Object.keys(quantityErrors).length > 0,
    lineError: totals.lineErrors[0]?.error ?? null,
    couponError: totals.couponError,
    quoteFailed: totals.quoteError,
    quoteReady: !!totals.quote && !totals.isQuoting && totals.total !== null,
    buyerProblem,
  });

  const openPayment = useCallback(() => {
    const pending = pendingSaleRef.current;
    if (pending) {
      // Back to the unanswered sale: its window, its total, its key.
      setPaymentTotal(pending.total);
      setPaymentOpen(true);
      return;
    }
    if (cart.length === 0 || !quoteFresh || chargeReason !== null) return;
    saleKeyRef.current = saleKeyFor(saleKeyRef.current, signature);
    setPaymentTotal(quotedTotal);
    setPayError(null);
    setPaymentOpen(true);
  }, [cart.length, quoteFresh, chargeReason, signature, quotedTotal]);

  const sendSale = useCallback(
    (body: CreateOfflineOrderRequest, total: number, keyState: SaleKeyState) => {
      setPayError(null);
      createOrder(body, {
        onSuccess: ({ order }) => {
          saleKeyRef.current = { ...keyState, settled: true };
          setPending(null);
          setPaymentOpen(false);
          setDoneBill(order);
        },
        onError: (error: Error) => {
          const step = saleFailureStep(error);
          if (step.kind === "resend") {
            // Keep the body and the key: the next press sends this very sale again.
            setPending({ body, total });
            if (step.offline) markNoAnswer();
            setPayError(step.offline ? NO_ANSWER_MESSAGE : SLOW_ANSWER_MESSAGE);
            return;
          }
          setPending(null);
          setPayError(error?.message || "Couldn't save the sale. Try again.");
          // The server refused (stock or price changed): ask for the quote again, so the bill
          // shows the new line errors and total. The sale key rules stay as they are.
          void refetchQuote();
        },
      });
    },
    [createOrder, markNoAnswer, refetchQuote, setPending]
  );

  const handleCompleteSale = useCallback(
    (rows: PaymentRow[]) => {
      if (creatingOrder) return;
      const pending = pendingSaleRef.current;
      if (pending) {
        // Same body, same key: the server saves it once or answers the bill it already saved.
        const keyState = saleKeyRef.current ?? { key: pending.body.sale_key ?? "", signature: "", settled: false };
        sendSale(pending.body, pending.total, keyState);
        return;
      }
      if (cart.length === 0 || !quoteFresh || quotedTotal !== paymentTotal || !online) return;
      // Same signature and not yet saved: the same key, so a retry returns the bill already saved.
      const keyState = saleKeyFor(saleKeyRef.current, signature);
      saleKeyRef.current = keyState;
      const body: CreateOfflineOrderRequest = {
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
      };
      sendSale(body, quotedTotal ?? 0, keyState);
    },
    [cart, quoteFresh, quotedTotal, paymentTotal, online, creatingOrder, signature, selectedCustomer, summary, buyer, sendSale]
  );

  // Leaving with lines asks first (top bar links, the GSTIN link, reload or close). The done screen's
  // bill is already saved, so it doesn't ask there.
  const { confirmLeave } = useLeaveGuard(cart.length > 0 && !doneBill, salePending);

  const canCharge = can("pos.create") && chargeReason === null;

  const handleNewSale = useCallback(() => {
    clearCart();
    setBuyer(EMPTY_BUYER);
    notifyScan(null);
    setDoneBill(null);
    setPaymentOpen(false);
    setPayError(null);
    saleKeyRef.current = null;
    setPending(null);
    searchInputRef.current?.focus();
  }, [clearCart, notifyScan, setPending]);

  // ---- Keyboard shortcuts (plan "Keyboard map"); the shortcut bar's buttons run the same handlers. ----
  const focusScan = (select = false) => {
    searchInputRef.current?.focus();
    if (select) searchInputRef.current?.select();
  };
  const lineOf = (context: ShortcutContext) => cart.find((line) => line.line_id === context.target?.dataset.lineId);
  /** Removes a line and says so. From a focused row the focus goes to the next row (else the one above). */
  const removeLine = (item: POSCartItem, from: "row" | "scan") => {
    if (pendingSaleRef.current) {
      say(LOCKED_BILL_MESSAGE, "assertive");
      return;
    }
    const neighbour = rowAfterRemove(
      cart.map((line) => line.line_id),
      item.line_id
    );
    if (from === "row" && neighbour) focusBillRow(neighbour);
    else focusScan();
    removeFromCart(item.product_id, item.variant_id);
    say(`Removed ${lineName(item)}`, "polite");
  };
  const moveRow = (context: ShortcutContext, step: 1 | -1) => {
    const index = cart.findIndex((line) => line.line_id === context.target?.dataset.lineId);
    const next = index >= 0 ? cart[index + step] : undefined;
    if (next) focusBillRow(next.line_id);
  };
  const shortcutHandlers: ShortcutHandlers = {
    newSale: () => {
      // The done screen: the next sale at once. The bill: with lines, "Clear this bill?" first.
      if (doneBill) handleNewSale();
      else if (cart.length > 0) askClear();
      else focusScan();
    },
    customer: () => customerRef.current?.focus(),
    scan: () => focusScan(true),
    qty: () => {
      // The last line added or changed, else the last row.
      const lineId = cart.some((line) => line.line_id === lastLineId) ? lastLineId : cart.at(-1)?.line_id;
      if (!lineId) return;
      setSelectedLineId(lineId);
      focusLine(lineId);
    },
    coupon: () => couponInputRef.current?.focus(),
    charge: () => {
      if (!can("pos.create")) return;
      if (chargeReason !== null) {
        setChargeFlash((n) => n + 1);
        say(chargeReason, "assertive");
        return;
      }
      openPayment();
    },
    remove: (context) => {
      if (context.field === "row") {
        const item = lineOf(context);
        if (item) removeLine(item, "row");
        return;
      }
      // The empty scan box removes the last row; the bar's button the selected row, else the last.
      const selected = context.field === "scan" ? undefined : cart.find((line) => line.line_id === selectedLineId);
      const item = selected ?? cart.at(-1);
      if (item) removeLine(item, "scan");
    },
    back: () => focusScan(),
    rowUp: (context) => moveRow(context, -1),
    rowDown: (context) => moveRow(context, 1),
    rowQty: (context) => {
      const item = lineOf(context);
      if (item) focusLine(item.line_id);
    },
    more: (context) => {
      const item = lineOf(context);
      if (!item || isLooseUnit(item.unit_of_measure)) return;
      if (addQuantities(item.quantity, 1) > item.stock_quantity) return;
      updateQuantity(item.product_id, item.variant_id, item.quantity + 1);
    },
    less: (context) => {
      const item = lineOf(context);
      if (!item || isLooseUnit(item.unit_of_measure)) return;
      // One less than 1 removes the line, as the − button does; a held "-" stops at 1.
      const step = lessStep(item.quantity, context.repeat);
      if (step === "remove") removeLine(item, "row");
      else if (step === "step") updateQuantity(item.product_id, item.variant_id, item.quantity - 1);
    },
    typeToScan: (context) => {
      // "Type anywhere to search": the character goes on the end of the scan box's text.
      const input = searchInputRef.current;
      if (!input) return;
      input.focus();
      scanBar.onSearchChange(input.value + context.key);
    },
  };
  const screen = doneBill ? "done" : paymentOpen ? "payment" : searchList.open ? "dropdown" : "bill";
  usePosShortcuts({ mode: screen, handlers: shortcutHandlers });

  // A scanner's burst anywhere on the screen: scanned now on the bill, held while Payment, the done
  // screen or another window is open ("Scanned {code}. It goes on the next bill.").
  const { held: heldScans, refused: refusedScan } = useScanCapture({
    mode: screen,
    scanInputRef: searchInputRef,
    scan: scanCode,
    onRefused: (code) => say(HELD_FULL_NOTE(code), "assertive"),
  });
  const heldNote = refusedScan ? HELD_FULL_NOTE(refusedScan) : heldScanNote(heldScans);
  const handleShortcut = (action: BarAction) => shortcutHandlers[action]?.({ key: "", field: "none", target: null, repeat: false });

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CounterTopBar adminName={admin?.full_name} online={online} confirmLeave={confirmLeave} />
      <NoInternetBanner show={!online} variant="strip" />
      {salePending && (
        <p role="alert" className="flex min-h-8 shrink-0 items-center bg-pos-warn-bg px-4 py-1 text-[13px] font-medium text-pos-warn-text">
          {LOCKED_BILL_MESSAGE}
        </p>
      )}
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
      <ScanBar inputRef={searchInputRef} {...scanBar} heldNote={heldNote}>
        <SearchDropdown
          {...searchList}
          priceText={priceText}
          isPinned={isPinned}
          onTogglePin={togglePin}
        />
      </ScanBar>
      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 p-3 lg:grid-cols-[minmax(0,1fr)_clamp(400px,34vw,600px)]">
        {/* Left: the bill, with the quick items under it while the rows leave room. */}
        <div ref={quickPaneRef} className="flex min-h-0 flex-col">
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
            footer={quickVisible ? <QuickItemsPanel {...quickPanel} /> : null}
          />
        </div>

        {/* Right: the customer (scrolls on its own), the coupon, then the totals and Charge pinned to the foot.
            While the buyer details are open the customer box keeps its full height and the whole panel
            scrolls, with Charge (which shows the total) held at the foot: on a 1366x768 screen the form
            no longer hides in a 200 px box (QA 2026-12-24 ISSUE-008). */}
        <aside
          aria-label="Customer and totals"
          className="flex min-h-0 flex-col overflow-hidden overscroll-contain rounded-md border border-pos-rule bg-pos-paper has-[[data-buyer-open]]:overflow-y-auto"
        >
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3 pt-2.5 has-[[data-buyer-open]]:min-h-max has-[[data-buyer-open]]:overflow-visible">
            <CustomerBox
              compact
              focusRef={customerRef}
              value={{ customer: selectedCustomer, buyer }}
              onChange={(next) => {
                if (pendingSaleRef.current) return say(LOCKED_BILL_MESSAGE, "assertive");
                setSelectedCustomer(next.customer);
                setBuyer(next.buyer);
              }}
              total={totals.lastKnownTotal ?? 0}
            />
          </div>
          <CouponField
            inputRef={couponInputRef}
            value={couponCode}
            onChange={setCouponCode}
            disabled={cart.length === 0 || salePending}
            error={totals.couponError}
            summary={summary}
          />
          {/* Totals and Charge stay together at the foot: while the buyer form makes the panel
              scroll, the big total stays in full view above Charge (ISSUE-05, live QA 2026-12-27). */}
          <div className="sticky bottom-0 z-10 bg-pos-paper">
            <TotalsBlock
              hasLines={cart.length > 0}
              itemCount={totals.itemCount}
              summary={summary}
              lastSummary={lastQuoteSummary}
              quoteError={totals.quoteError}
              isQuoting={totals.isQuoting}
              lastKnownTotal={totals.lastKnownTotal}
              taxOpen={taxOpen}
              onTaxOpenChange={setTaxOpen}
            />
            <Can permission="pos.create">
              <ChargeButton
                total={quoteFresh ? quotedTotal : null}
                reason={chargeReason}
                onCharge={openPayment}
                flashSeq={chargeFlash}
              />
            </Can>
          </div>
        </aside>
      </main>

      <ShortcutBar
        enabled={{
          newSale: true,
          customer: true,
          scan: true,
          qty: hasCart,
          coupon: hasCart,
          charge: canCharge,
          remove: hasCart,
          back: true,
        }}
        onAction={handleShortcut}
      />

      {/* The page's own announcements; an alternating no-break space makes a repeat be read again. */}
      <p role="status" className="sr-only">
        {spoken.tone === "polite" && spoken.text ? `${spoken.text}${spoken.seq % 2 ? "\u00a0" : ""}` : ""}
      </p>
      <p role="alert" className="sr-only">
        {spoken.tone === "assertive" && spoken.text ? `${spoken.text}${spoken.seq % 2 ? "\u00a0" : ""}` : ""}
      </p>

      <PaymentWindow
        isOpen={paymentOpen && !doneBill}
        onClose={() => setPaymentOpen(false)}
        total={paymentTotal ?? 0}
        quoteFresh={salePending || (quoteFresh && quotedTotal === paymentTotal)}
        online={salePending || online}
        buyerProblem={buyerProblem}
        submitting={creatingOrder}
        error={payError}
        onComplete={handleCompleteSale}
        heldNote={heldNote}
      />

      {doneBill && (
        <DoneScreen
          bill={doneBill}
          online={online}
          onNoAnswer={markNoAnswer}
          onNewSale={handleNewSale}
          heldNote={heldNote}
        />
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
