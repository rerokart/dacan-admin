"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { usePermissions } from "@/context/AuthContext";
import { usePosBill } from "@/hooks/usePosBills";
import { useCreateReturn, useReturnQuote } from "@/hooks/usePosReturns";
import { posBillsService, type Bill } from "@/services/posBills.service";
import type {
  CreateReturnRequest,
  CreditNote,
  ReturnKind,
  ReturnQuoteRequest,
  ReturnReason,
} from "@/services/posReturns.service";
import type { BuyerDraft } from "@/services/pos.service";
import { exchangeBuyerBody, filledBuyer, firstBuyerProblem } from "@/utils/buyerRules";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import NoInternetBanner, { NO_INTERNET_MESSAGE } from "../NoInternetBanner";
import { isNoAnswer, saleKeyFor, saleSignature, type SaleKeyState } from "../saleKey";
import { useSalesOnline } from "../useSalesOnline";
import { moneyFromText, paymentsBody, type SalePaymentBody } from "../payment/saleBody";
import { moneyText } from "../payment/paymentDraft";
import CreditNotePrintSheet from "../print/CreditNotePrintSheet";
import BillPrintSheet from "../print/BillPrintSheet";
import PaymentWindow from "../payment/PaymentWindow";
import type { PaymentRow } from "../payment/paymentMath";
import { EMPTY_BUYER } from "../customer/buyerDraft";
import { getPrintChoice, setPrintChoice } from "../print/printChoice";
import type { PrintSize } from "../print/receiptCss";
import { dayText, rupees } from "../print/billText";
import ReturnLines, { type LineDraft } from "./ReturnLines";
import RefundRows, { type RefundRowDraft } from "./RefundRows";
import OverridePanel from "./OverridePanel";
import ExchangePanel, { useExchangeCart } from "./ExchangePanel";
import {
  RETURN_REASONS,
  RETURN_RECHECK_MS,
  checkReturnQuantity,
  exchangeProblem,
  exchangeStep,
  pausedRecheck,
  refundProblem,
  returnLineSignature,
  returnSaveProblem,
  windowClosedMessage,
  type RefundDraft,
  type ReturnLineBody,
} from "./returnMath";

const NO_ANSWER_MESSAGE = "No answer from the server. Check the connection and press Save return again.";
const NO_BILL_MESSAGE = "No bill with this number";
const OLD_BILL_MESSAGE =
  "This bill was made before invoice numbers and can't be returned here. Use a stock correction instead.";

const SECONDARY =
  "rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800";

/** The invoice (or order) number typed or scanned, as the server stores it. */
const cleanNumber = (text: string) => text.trim().toUpperCase();

/**
 * The Return screen (`/pos/returns/new`): find the bill by `?bill=<id>` or by its invoice number,
 * pick lines with a quantity and Good / Damaged, a reason, the window (and "Allow anyway"), the
 * refund rows, then save. The done panel prints the credit note.
 */
export default function ReturnScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const billId = searchParams.get("bill");

  const { online, browserOnline, markNoAnswer, markQuoteOk } = useSalesOnline();
  const [lookupText, setLookupText] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);

  const showBill = (id: string | null) => {
    const next = new URLSearchParams(searchParams.toString());
    if (id) next.set("bill", id);
    else next.delete("bill");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  // Scan or type: Sales list search with no dates (looks on every day), then an exact number match.
  const lookUp = async () => {
    const number = cleanNumber(lookupText);
    if (!number || looking) return;
    setLooking(true);
    setLookupError(null);
    try {
      const { bills } = await posBillsService.listBills({ q: number, limit: 20 });
      markQuoteOk();
      const match =
        bills.find((b) => (b.invoice_number ?? "").toUpperCase() === number) ??
        bills.find((b) => b.order_number.toUpperCase() === number);
      if (!match) {
        setLookupError(NO_BILL_MESSAGE);
        return;
      }
      setLookupText("");
      showBill(match.id);
    } catch (error) {
      if (isNoAnswer(error)) {
        markNoAnswer();
        setLookupError("No answer from the server. Check the connection and try again.");
      } else {
        setLookupError((error as Error)?.message || NO_BILL_MESSAGE);
      }
    } finally {
      setLooking(false);
    }
  };

  return (
    <div className="space-y-5">
      <NoInternetBanner show={!online} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void lookUp();
        }}
        className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]"
      >
        <label htmlFor="return-bill" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
          Scan or type the invoice number
        </label>
        <div className="flex gap-2">
          <input
            id="return-bill"
            autoFocus={!billId}
            value={lookupText}
            onChange={(e) => setLookupText(e.target.value)}
            placeholder="RK/26-27/00012"
            className="h-8 w-full max-w-md rounded-lg border border-gray-300 px-3 text-sm focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90 dark:focus:border-brand-800"
          />
          <button
            type="submit"
            disabled={looking || !lookupText.trim()}
            className="rounded-lg bg-brand-500 whitespace-nowrap px-3 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            {looking ? "Finding…" : "Find bill"}
          </button>
        </div>
        {lookupError && <p className="mt-2 text-sm text-error-600">{lookupError}</p>}
      </form>

      {billId && (
        // Keyed by bill, so another bill starts with a fresh form and a fresh return key.
        <ReturnForm
          key={billId}
          billId={billId}
          online={online}
          browserOnline={browserOnline}
          markNoAnswer={markNoAnswer}
          markOk={markQuoteOk}
          onNewReturn={() => showBill(null)}
        />
      )}
    </div>
  );
}

interface ReturnFormProps {
  billId: string;
  online: boolean;
  /** The browser reports a connection (sales may still be paused after a request with no answer) */
  browserOnline: boolean;
  markNoAnswer: () => void;
  markOk: () => void;
  onNewReturn: () => void;
}

/** A saved return: its credit note and, for an exchange, the new bill. */
interface SavedReturn {
  note: CreditNote;
  exchangeBill: Bill | null;
}

function ReturnForm({ billId, online, browserOnline, markNoAnswer, markOk, onNewReturn }: ReturnFormProps) {
  const { data: bill, isLoading, error, dataUpdatedAt, refetch: refetchBill } = usePosBill(billId);
  const [done, setDone] = useState<SavedReturn | null>(null);

  // Paused with the browser online: ask for the bill again every 5 s, so a good answer clears the
  // pause (nothing else fetches while the bill and quote are fresh). The quote is asked again too.
  const recheckBill = !done && pausedRecheck({ online, browserOnline, quoteAsked: false }).includes("bill");
  useEffect(() => {
    if (!recheckBill) return;
    const timer = setInterval(() => void refetchBill(), RETURN_RECHECK_MS);
    return () => clearInterval(timer);
  }, [recheckBill, refetchBill]);

  useEffect(() => {
    if (dataUpdatedAt) markOk();
  }, [dataUpdatedAt, markOk]);
  useEffect(() => {
    if (error && isNoAnswer(error)) markNoAnswer();
  }, [error, markNoAnswer]);

  if (done) return <ReturnDone note={done.note} exchangeBill={done.exchangeBill} onNewReturn={onNewReturn} />;
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }
  if (!bill && !error) {
    // The query waits (paused) while the browser is offline.
    return <Notice>{NO_INTERNET_MESSAGE}</Notice>;
  }
  if (!bill) {
    // A failed recheck of a loaded bill keeps the form (and what was typed); only a bill that never
    // loaded shows the error.
    const message = error && isNoAnswer(error) ? "No answer from the server. Check the connection and try again." : error?.message;
    return <Notice>{message || "Bill not found"}</Notice>;
  }
  if (bill.status === "cancelled") return <Notice bill={bill}>This bill was cancelled</Notice>;
  if (!bill.invoice_number) return <Notice bill={bill}>{OLD_BILL_MESSAGE}</Notice>;
  if (!bill.lines.some((line) => line.is_returnable)) {
    return <Notice bill={bill}>Nothing on this bill can be returned</Notice>;
  }
  return (
    <ReturnEditor
      bill={bill}
      online={online}
      browserOnline={browserOnline}
      markNoAnswer={markNoAnswer}
      markOk={markOk}
      onSaved={setDone}
    />
  );
}

function BillHeading({ bill }: { bill: Bill }) {
  const who = bill.buyer?.name || bill.customer?.full_name || "Walk-in";
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        Bill {bill.invoice_number ?? bill.order_number}
      </h3>
      <p className="text-sm text-gray-500 dark:text-gray-400">
        {formatIndiaDateTime(bill.created_at)} · {who}
        {bill.customer?.mobile ? ` · ${bill.customer.mobile}` : ""} · Total {rupees(bill.totals.total_amount)}
      </p>
    </div>
  );
}

function Notice({ bill, children }: { bill?: Bill; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      {bill && <BillHeading bill={bill} />}
      <p className="text-sm text-error-600">{children}</p>
    </div>
  );
}

interface ReturnEditorProps {
  bill: Bill;
  online: boolean;
  browserOnline: boolean;
  markNoAnswer: () => void;
  markOk: () => void;
  onSaved: (saved: SavedReturn) => void;
}

function ReturnEditor({ bill, online, browserOnline, markNoAnswer, markOk, onSaved }: ReturnEditorProps) {
  const { can } = usePermissions();
  const [drafts, setDrafts] = useState<Record<string, LineDraft>>({});
  const [reason, setReason] = useState<ReturnReason | "">("");
  const [reasonNote, setReasonNote] = useState("");
  const [overrideAllowed, setOverrideAllowed] = useState(false);
  const [overrideReason, setOverrideReason] = useState("");
  // Refund rows typed for one quote (its prefilled rows); a new quote starts from its own prefill.
  const [refundState, setRefundState] = useState<{ key: string; rows: RefundRowDraft[] } | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Money back or exchange; the exchange has its own cart, buyer fill-ins and Payment window.
  const [kind, setKind] = useState<ReturnKind>("refund");
  const exchangeCart = useExchangeCart();
  const [fills, setFills] = useState<BuyerDraft>(EMPTY_BUYER);
  const [paymentOpen, setPaymentOpen] = useState(false);
  // The new bill total the Payment window opened with; it waits while the quote reads otherwise.
  const [paymentTotal, setPaymentTotal] = useState<number | null>(null);
  // The return key: kept across a failed or unanswered attempt, renewed after a change or a success.
  const returnKeyRef = useRef<SaleKeyState | null>(null);
  // The exchange bill's own sale key (same rule, signature: the exchange cart and its total).
  const saleKeyRef = useRef<SaleKeyState | null>(null);
  const exchanging = kind === "exchange";
  const { mutate: createReturn, isPending: saving } = useCreateReturn();

  // Picked lines: a quantity typed. Each is checked here first (the server checks again).
  const errors: Record<string, string> = {};
  const picked: ReturnLineBody[] = [];
  for (const line of bill.lines) {
    const draft = drafts[line.order_item_id];
    if (!line.is_returnable || !draft || !draft.text.trim()) continue;
    const checked = checkReturnQuantity(draft.text, line);
    if ("error" in checked) errors[line.order_item_id] = checked.error;
    else picked.push({ order_item_id: line.order_item_id, quantity: checked.value, condition: draft.condition });
  }
  const pickedCount = picked.length + Object.keys(errors).length;
  const lineError = Object.values(errors)[0] ?? null;

  // The quote needs every picked line to be right; Good / Damaged doesn't change the credit.
  const quoteBody: ReturnQuoteRequest | null =
    picked.length > 0 && !lineError
      ? {
          order_id: bill.id,
          lines: picked.map(({ order_item_id, quantity }) => ({ order_item_id, quantity, condition: null })),
          kind,
          ...(exchanging
            ? {
                exchange: {
                  items: exchangeCart.items,
                  ...(exchangeCart.couponCode.trim() ? { coupon_code: exchangeCart.couponCode.trim() } : {}),
                },
              }
            : {}),
        }
      : null;
  const quoteQuery = useReturnQuote(quoteBody);
  const quote = quoteBody && !quoteQuery.isStale && !quoteQuery.isFetching ? quoteQuery.data : undefined;
  const quoteError = quoteBody && !quoteQuery.isStale && !quoteQuery.isFetching ? quoteQuery.error : null;
  const { dataUpdatedAt: quoteUpdatedAt } = quoteQuery;
  useEffect(() => {
    if (quoteUpdatedAt) markOk();
  }, [quoteUpdatedAt, markOk]);
  useEffect(() => {
    if (quoteError && isNoAnswer(quoteError)) markNoAnswer();
  }, [quoteError, markNoAnswer]);
  // Paused with the browser online: ask for the quote again every 5 s (only a settled body, never
  // one still waiting for its debounce), so a good answer clears the pause.
  const { refetch: refetchQuote } = quoteQuery;
  const recheckQuote = pausedRecheck({
    online,
    browserOnline,
    quoteAsked: !!quoteBody && !quoteQuery.isStale,
  }).includes("quote");
  useEffect(() => {
    if (!recheckQuote) return;
    const timer = setInterval(() => void refetchQuote(), RETURN_RECHECK_MS);
    return () => clearInterval(timer);
  }, [recheckQuote, refetchQuote]);

  // The window: the quote's once lines are picked, the bill's before.
  const returnWindow = quote?.window ?? {
    open: bill.return_window.open,
    last_day: bill.return_window.last_day,
    can_override: !bill.return_window.open && can("settings.edit"),
  };
  const closedMessage = windowClosedMessage(returnWindow.last_day, dayText);
  const canOverride = returnWindow.can_override || (!returnWindow.open && can("settings.edit"));

  const credit = quote?.totals.total ?? 0;
  // Exchange: the new bill's quote and what the difference asks for.
  const exchangeQuote = exchanging ? quote?.exchange ?? undefined : undefined;
  const newBill = exchangeQuote?.new_bill_quote ?? null;
  const newTotal = newBill?.summary.total_amount ?? null;
  const difference = newBill ? exchangeQuote?.difference ?? null : null;
  const step = exchanging ? exchangeStep(difference) : null;
  // Money back: the whole credit; exchange: only what the new bill leaves of it.
  const refundAmount = exchanging ? (step === "refund" ? -(difference as number) : 0) : credit;
  const prefillKey = quote ? JSON.stringify([quote.totals.total, quote.refunds.rows]) : "";
  const refundRows: RefundRowDraft[] =
    refundState && refundState.key === prefillKey
      ? refundState.rows
      : (quote?.refunds.rows ?? []).map((row) => ({ method: row.method, amountText: moneyText(row.amount), note: "" }));
  const refundDrafts: RefundDraft[] = refundRows.map((row) => ({
    method: row.method,
    amount: moneyFromText(row.amountText),
    note: row.note,
  }));
  const refundIssue = quote ? refundProblem(refundDrafts, refundAmount, quote.refunds.caps) : null;
  const buyerProblem =
    exchanging && newTotal !== null ? firstBuyerProblem(filledBuyer(bill.buyer, fills, newTotal), newTotal) : null;
  const newBillError = newBill
    ? newBill.lines.find((line) => line.error)?.error ?? newBill.summary.coupon_error ?? null
    : null;
  const exchangeIssue = exchanging
    ? exchangeProblem({
        itemCount: exchangeCart.cart.length,
        cartError: exchangeCart.quantityError,
        newBillError,
        difference: quote ? difference : null,
        buyerProblem,
        refundIssue,
      })
    : null;
  // Before the quote, an empty exchange cart says so rather than "Waiting for the latest credit value".
  const kindIssue = exchanging ? (quote || exchangeCart.cart.length === 0 ? exchangeIssue : null) : refundIssue;

  const saveLines: ReturnLineBody[] = picked;
  const problem = returnSaveProblem({
    picked: pickedCount,
    lineError,
    missingCondition: saveLines.some((line) => !line.condition),
    reason,
    reasonNote,
    windowOpen: returnWindow.open,
    closedMessage,
    canOverride,
    overrideAllowed,
    overrideReason,
    quoteReady: !!quote || (exchanging && exchangeCart.cart.length === 0),
    refundIssue: kindIssue,
  });
  const quoteMessage =
    quoteError && !isNoAnswer(quoteError) ? quoteError.message || "Couldn't work out the credit. Try again." : null;
  const blockReason = !online ? NO_INTERNET_MESSAGE : quoteMessage ?? problem;

  const setLine = (orderItemId: string, draft: LineDraft) => {
    setSaveError(null);
    setDrafts((prev) => ({ ...prev, [orderItemId]: draft }));
  };

  // The exchange bill's sale key follows its cart, coupon and total, like a POS sale.
  const exchangeSignature = saleSignature(exchangeCart.signature, newTotal);
  const sendsRefunds = !exchanging || step === "refund";

  const submit = (payments: SalePaymentBody[]) => {
    if (blockReason || saving || !quote) return;
    const refunds = sendsRefunds ? refundDrafts : [];
    const keyState = saleKeyFor(
      returnKeyRef.current,
      returnLineSignature(saveLines, kind, refunds, exchanging ? exchangeSignature : "")
    );
    returnKeyRef.current = keyState;
    let saleKeyState: SaleKeyState | null = null;
    if (exchanging) {
      saleKeyState = saleKeyFor(saleKeyRef.current, exchangeSignature);
      saleKeyRef.current = saleKeyState;
    }
    setSaveError(null);
    const body: CreateReturnRequest = {
      return_key: keyState.key,
      order_id: bill.id,
      lines: saveLines,
      reason: reason as ReturnReason,
      reason_note: reasonNote.trim() || null,
      kind,
      refunds: refunds.map((row) => ({
        method: row.method,
        amount: row.amount as number,
        note: (row.note ?? "").trim() || null,
      })),
      override_reason: !returnWindow.open && overrideAllowed ? overrideReason.trim() : null,
    };
    if (exchanging && saleKeyState && newTotal !== null) {
      body.exchange = {
        items: exchangeCart.items,
        // Send the coupon the server just priced
        ...(newBill?.summary.coupon_code ? { coupon_code: newBill.summary.coupon_code } : {}),
        payments: step === "pay" ? payments : [],
        sale_key: saleKeyState.key,
        ...exchangeBuyerBody(bill.buyer, fills, newTotal),
      };
    }
    createReturn(
      body,
      {
        onSuccess: ({ credit_note, exchange_bill }) => {
          returnKeyRef.current = { ...keyState, settled: true };
          if (saleKeyState) saleKeyRef.current = { ...saleKeyState, settled: true };
          setPaymentOpen(false);
          onSaved({ note: credit_note, exchangeBill: exchange_bill });
        },
        onError: (error: Error) => {
          // Keep the key either way: pressing again with the same return is safe.
          if (isNoAnswer(error)) {
            markNoAnswer();
            setSaveError(NO_ANSWER_MESSAGE);
            return;
          }
          setSaveError(error?.message || "Couldn't save the return. Try again.");
        },
      }
    );
  };

  // Save return: straight away, or through the Payment window when the new bill costs more.
  const save = () => {
    if (blockReason || saving || !quote) return;
    if (step === "pay" && newTotal !== null) {
      setPaymentTotal(newTotal);
      setSaveError(null);
      setPaymentOpen(true);
      return;
    }
    submit([]);
  };

  const completePayment = (rows: PaymentRow[]) => {
    if (step !== "pay" || newTotal !== paymentTotal) return;
    submit(paymentsBody(rows));
  };

  const changeKind = (next: ReturnKind) => {
    setSaveError(null);
    setKind(next);
  };

  return (
    <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-white/[0.03]">
      <BillHeading bill={bill} />

      {!returnWindow.open && (
        <OverridePanel
          closedMessage={closedMessage}
          canOverride={canOverride}
          allowed={overrideAllowed}
          onAllowedChange={setOverrideAllowed}
          reason={overrideReason}
          onReasonChange={setOverrideReason}
          disabled={saving}
        />
      )}

      <ReturnLines lines={bill.lines} drafts={drafts} errors={errors} onChange={setLine} disabled={saving} />

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="return-reason" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Reason
          </label>
          <select
            id="return-reason"
            value={reason}
            disabled={saving}
            onChange={(e) => setReason(e.target.value as ReturnReason | "")}
            className="h-8 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          >
            <option value="">Pick a reason</option>
            {RETURN_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="return-note" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">
            Note {reason === "other" ? "(required)" : "(optional)"}
          </label>
          <input
            id="return-note"
            value={reasonNote}
            disabled={saving}
            onChange={(e) => setReasonNote(e.target.value)}
            className="h-8 w-full rounded-lg border border-gray-300 px-3 text-sm dark:border-gray-700 dark:bg-gray-900 dark:text-white/90"
          />
        </div>
      </div>

      <div className="space-y-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-gray-300 p-0.5 dark:border-gray-700" role="group" aria-label="Money back or exchange">
            {(
              [
                ["refund", "Money back"],
                ["exchange", "Exchange"],
              ] as [ReturnKind, string][]
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={kind === value}
                disabled={saving}
                onClick={() => changeKind(value)}
                className={`rounded-md px-4 py-1.5 text-sm font-medium ${
                  kind === value
                    ? "bg-brand-500 text-white"
                    : "text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {quote && (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Credit value <span className="font-semibold text-gray-900 dark:text-white">{rupees(credit)}</span>
              {quote.totals.tax_amount ? ` (GST ${rupees(quote.totals.tax_amount)})` : ""}
            </p>
          )}
        </div>
        {exchanging && (
          <ExchangePanel
            bill={bill}
            cart={exchangeCart}
            quote={exchangeQuote}
            credit={quote ? credit : null}
            fills={fills}
            onFillsChange={(next) => {
              setSaveError(null);
              setFills(next);
            }}
            disabled={saving}
          />
        )}
        {quote && sendsRefunds ? (
          <>
            {exchanging && <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Money back for the rest</p>}
            <RefundRows
              rows={refundRows}
              onChange={(rows) => {
                setSaveError(null);
                setRefundState({ key: prefillKey, rows });
              }}
              caps={quote.refunds.caps}
              amount={refundAmount}
              disabled={saving}
            />
          </>
        ) : (
          !quote && quoteBody && !quoteMessage && <p className="text-sm text-gray-500">Working out the credit…</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-gray-100 pt-4 dark:border-gray-800">
        {(saveError || blockReason) && (
          <p className="mr-auto text-sm text-error-600">{saveError ?? blockReason}</p>
        )}
        <button
          type="button"
          onClick={save}
          disabled={!!blockReason || saving}
          className="rounded-lg bg-green-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving && !paymentOpen
            ? "Saving…"
            : step === "pay" && difference !== null
              ? `Take payment ${rupees(difference)}`
              : "Save return"}
        </button>
      </div>

      {exchanging && (
        <PaymentWindow
          isOpen={paymentOpen}
          onClose={() => setPaymentOpen(false)}
          total={paymentTotal ?? 0}
          exchangeCredit={credit}
          quoteFresh={!!quote && step === "pay" && newTotal === paymentTotal}
          online={online}
          buyerProblem={buyerProblem}
          submitting={saving}
          error={paymentOpen ? saveError : null}
          onComplete={completePayment}
          submitLabel="Save return"
        />
      )}
    </div>
  );
}

interface ReturnDoneProps {
  note: CreditNote;
  /** The exchange's new bill, else null */
  exchangeBill: Bill | null;
  onNewReturn: () => void;
}

function ReturnDone({ note, exchangeBill, onNewReturn }: ReturnDoneProps) {
  const [lastChoice, setLastChoice] = useState<PrintSize>(() => getPrintChoice());
  // An exchange prints the credit note, then the new bill, in the same size.
  const [printing, setPrinting] = useState<{ size: PrintSize; doc: "note" | "bill" } | null>(null);
  const change = Number(exchangeBill?.change_given ?? 0);
  const cash = (note.refunds ?? []).find((r) => r.method === "cash");
  const others = (note.refunds ?? []).filter((r) => r.method !== "cash");

  const print = (size: PrintSize) => {
    setPrintChoice(size);
    setLastChoice(size);
    setPrinting({ size, doc: "note" });
  };
  const notePrinted = () =>
    setPrinting((current) => (current && exchangeBill ? { size: current.size, doc: "bill" } : null));

  return (
    <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-gray-200 bg-white p-4 text-center dark:border-gray-800 dark:bg-white/[0.03]">
      <p className="text-sm font-medium text-green-600">Return saved</p>
      <div>
        <p className="text-xs text-gray-500">Credit note No.</p>
        <p className="text-2xl font-bold text-gray-900 dark:text-white">{note.credit_note_number}</p>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Credit {rupees(note.totals.total_amount)}</p>
      </div>
      {exchangeBill && (
        <div>
          <p className="text-xs text-gray-500">New bill</p>
          <p className="text-xl font-bold text-gray-900 dark:text-white">
            {exchangeBill.invoice_number ?? exchangeBill.order_number}
          </p>
          <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">Total {rupees(exchangeBill.totals.total_amount)}</p>
        </div>
      )}
      {change > 0 && (
        <p className="rounded-xl bg-green-50 py-3 text-3xl font-bold text-green-700 dark:bg-green-500/10 dark:text-green-400">
          Return {rupees(change)}
        </p>
      )}
      {cash && (
        <p className="rounded-xl bg-green-50 py-3 text-3xl font-bold text-green-700 dark:bg-green-500/10 dark:text-green-400">
          Give back {rupees(cash.amount)}
        </p>
      )}
      {others.map((refund) => (
        <p key={refund.method} className="text-sm text-gray-600 dark:text-gray-400">
          {refund.method === "upi" ? "UPI" : "Card"} refund {rupees(refund.amount)}
          {refund.note ? ` (${refund.note})` : ""}
        </p>
      ))}
      <div className="grid grid-cols-2 gap-2">
        {(["80mm", "a4"] as PrintSize[]).map((size) => (
          <button
            key={size}
            type="button"
            autoFocus={size === lastChoice}
            onClick={() => print(size)}
            className={
              size === lastChoice
                ? "rounded-lg bg-brand-500 py-1.5 text-sm font-semibold text-white hover:bg-brand-600"
                : SECONDARY
            }
          >
            {size === "a4" ? "Print A4" : "Print 80 mm"}
            {exchangeBill ? " (both)" : ""}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onNewReturn}
        className="w-full rounded-lg bg-green-600 py-1.5 text-sm font-semibold text-white hover:bg-green-700"
      >
        New return
      </button>
      {printing?.doc === "note" && <CreditNotePrintSheet note={note} size={printing.size} onDone={notePrinted} />}
      {printing?.doc === "bill" && exchangeBill && (
        <BillPrintSheet bill={exchangeBill} size={printing.size} onDone={() => setPrinting(null)} />
      )}
    </div>
  );
}
