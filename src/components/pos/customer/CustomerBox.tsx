"use client";

import React, { useEffect, useImperativeHandle, useRef, useState } from "react";
import Can from "@/components/auth/Can";
import { CUSTOMER_SEARCH_MIN_DIGITS, usePOSCustomerSearch } from "@/hooks/usePOS";
import type { BuyerDraft, POSCustomer } from "@/services/pos.service";
import { firstBuyerProblem, requiredBuyerFields } from "@/utils/buyerRules";
import BuyerFields, { THRESHOLD_MESSAGE, inputClass, isBigBill, posInputClass } from "./BuyerFields";
import NewCustomerModal from "./NewCustomerModal";
import { EMPTY_BUYER, buyerFromCustomer } from "./buyerDraft";

/** The bill's customer (null = walk-in) and the buyer details shown for this bill. */
export interface CustomerBoxValue {
  customer: POSCustomer | null;
  buyer: BuyerDraft;
}

interface CustomerBoxProps {
  value: CustomerBoxValue;
  onChange: (next: CustomerBoxValue) => void;
  /** The bill's payable total (₹50,000 rule); 0 while unknown */
  total: number;
  /**
   * The counter's one-line box: phone search with "+ New", then "Walk-in · Buyer details ▸"; a picked
   * customer is a two-line card with "Change". The rules, the forced opening and every message are the same.
   */
  compact?: boolean;
  /** `focus()` puts the cursor in the phone box, or on Change when a customer is picked (F3) */
  focusRef?: React.Ref<CustomerBoxHandle>;
}

/** What the page can do with the box (F3). */
export interface CustomerBoxHandle {
  focus: () => void;
}

const hasAnyBuyerDetail = (buyer: BuyerDraft) =>
  [buyer.gstin, buyer.business_name, buyer.address, buyer.state_code].some((text) => text.trim() !== "");

/**
 * The POS customer box: phone search (from 4 digits), "+ New customer", Walk-in, and the buyer details.
 * Picking a customer prefills the buyer from the profile; Walk-in clears both.
 */
export default function CustomerBox({ value, onChange, total, compact = false, focusRef }: CustomerBoxProps) {
  const { customer, buyer } = value;
  const [phone, setPhone] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const phoneRef = useRef<HTMLInputElement>(null);
  const changeRef = useRef<HTMLButtonElement>(null);
  // Compact: after a pick or Change the cursor goes to what replaced the pressed button.
  const refocus = useRef(false);

  useImperativeHandle(
    focusRef,
    () => ({
      focus: () => {
        if (changeRef.current) {
          changeRef.current.focus();
        } else {
          phoneRef.current?.focus();
          phoneRef.current?.select();
        }
      },
    }),
    []
  );

  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    if (customer) changeRef.current?.focus();
    else phoneRef.current?.focus();
  }, [customer]);

  const digits = phone.trim();
  const searching = digits.length >= CUSTOMER_SEARCH_MIN_DIGITS;
  const { data: customers, isLoading, isError } = usePOSCustomerSearch(digits, !customer);

  const big = isBigBill(total);
  // The box opens itself when the bill needs buyer details, when they hold a problem, or when the
  // picked customer has saved billing details (so staff see what will print).
  const forcedOpen =
    big ||
    requiredBuyerFields({ gstin: buyer.gstin, total }).length > 0 ||
    firstBuyerProblem(buyer, total) !== null ||
    hasAnyBuyerDetail(buyer);
  const open = forcedOpen || expanded;

  const pick = (next: POSCustomer | null) => {
    onChange({ customer: next, buyer: next ? buyerFromCustomer(next) : { ...EMPTY_BUYER } });
    setPhone("");
    setExpanded(false);
    if (compact) refocus.current = true;
  };

  if (compact) {
    return (
      <CompactBox
        customer={customer}
        buyer={buyer}
        total={total}
        phone={phone}
        onPhoneChange={setPhone}
        phoneRef={phoneRef}
        changeRef={changeRef}
        searching={searching}
        isLoading={isLoading}
        isError={isError}
        customers={customers}
        big={big}
        forcedOpen={forcedOpen}
        open={open}
        onToggle={() => setExpanded((prev) => !prev)}
        onPick={pick}
        onBuyerChange={(next) => onChange({ customer, buyer: next })}
        onNew={() => setShowNew(true)}
      >
        <NewCustomerModal
          isOpen={showNew}
          onClose={() => setShowNew(false)}
          initialMobile={/^\d+$/.test(digits) ? digits : ""}
          onCreated={(created) => pick(created)}
        />
      </CompactBox>
    );
  }

  return (
    <div className="space-y-3">
      {customer ? (
        <div className="flex items-center justify-between rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
          <div className="min-w-0">
            <p className="truncate font-medium text-gray-900 dark:text-white">{customer.full_name}</p>
            <p className="text-sm text-gray-500">{customer.mobile}</p>
            {customer.business_name && <p className="truncate text-xs text-gray-500">{customer.business_name}</p>}
          </div>
          <button
            type="button"
            onClick={() => pick(null)}
            className="text-sm font-medium text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
            title="Bill as walk-in"
          >
            Walk-in
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="relative">
            <input
              type="tel"
              inputMode="numeric"
              aria-label="Search customer by phone"
              placeholder="Search customer by phone..."
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={inputClass}
            />
            {searching && isLoading && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-500 border-t-transparent"></div>
              </div>
            )}
          </div>
          {!digits && <p className="text-xs text-gray-500">No customer picked: this bill is a walk-in.</p>}
          {digits && !searching && (
            <p className="text-xs text-gray-500">Type at least {CUSTOMER_SEARCH_MIN_DIGITS} digits</p>
          )}
          {searching && isError && <p className="text-xs text-red-600">Couldn&apos;t search customers. Try again.</p>}
          {searching && customers && customers.length === 0 && !isLoading && (
            <p className="text-xs text-gray-500">No customer with this number</p>
          )}
          {searching && customers && customers.length > 0 && (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-700">
              {customers.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  onClick={() => pick(c)}
                  className="w-full px-3 py-2 text-left text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <p className="font-medium text-gray-900 dark:text-white">{c.full_name}</p>
                  <p className="text-gray-500">
                    {c.mobile}
                    {c.business_name ? ` · ${c.business_name}` : ""}
                  </p>
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2">
            <Can permission="pos.create">
              <button
                type="button"
                onClick={() => setShowNew(true)}
                className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
              >
                + New customer
              </button>
            </Can>
            <button
              type="button"
              onClick={() => pick(null)}
              title="Bill with no customer (clears the buyer details)"
              className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
            >
              Walk-in
            </button>
          </div>
        </div>
      )}

      {big && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-500/10 dark:text-amber-300" role="status">
          {THRESHOLD_MESSAGE}
        </p>
      )}

      <div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          disabled={forcedOpen}
          aria-expanded={open}
          className="flex w-full items-center justify-between text-sm font-medium text-gray-700 disabled:cursor-default dark:text-gray-300"
        >
          <span>Buyer details{forcedOpen ? "" : " (GSTIN, address)"}</span>
          {!forcedOpen && <span aria-hidden="true">{open ? "−" : "+"}</span>}
        </button>
        {open && (
          <div className="mt-3">
            <BuyerFields
              value={buyer}
              onChange={(next) => onChange({ customer, buyer: next })}
              total={total}
              nameReadOnly={!!customer}
            />
          </div>
        )}
      </div>

      <NewCustomerModal
        isOpen={showNew}
        onClose={() => setShowNew(false)}
        initialMobile={/^\d+$/.test(digits) ? digits : ""}
        onCreated={(created) => pick(created)}
      />
    </div>
  );
}

type CompactBoxProps = {
  customer: POSCustomer | null;
  buyer: BuyerDraft;
  total: number;
  phone: string;
  onPhoneChange: (text: string) => void;
  phoneRef: React.RefObject<HTMLInputElement | null>;
  changeRef: React.RefObject<HTMLButtonElement | null>;
  searching: boolean;
  isLoading: boolean;
  isError: boolean;
  customers?: POSCustomer[];
  big: boolean;
  forcedOpen: boolean;
  open: boolean;
  onToggle: () => void;
  onPick: (next: POSCustomer | null) => void;
  onBuyerChange: (next: BuyerDraft) => void;
  onNew: () => void;
  /** The New customer window */
  children: React.ReactNode;
};

const SMALL_BUTTON =
  "pos-focus-ring inline-flex h-10 shrink-0 items-center rounded-md px-3 text-sm font-medium transition-colors";

/** The counter's customer box (CustomerBox `compact`). Same words and rules as the full box. */
function CompactBox({
  customer,
  buyer,
  total,
  phone,
  onPhoneChange,
  phoneRef,
  changeRef,
  searching,
  isLoading,
  isError,
  customers,
  big,
  forcedOpen,
  open,
  onToggle,
  onPick,
  onBuyerChange,
  onNew,
  children,
}: CompactBoxProps) {
  const digits = phone.trim();
  return (
    <div className="space-y-2">
      <div className="flex h-6 items-center justify-between">
        <h2 className="text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted">Customer</h2>
        <kbd
          aria-hidden="true"
          className="inline-flex h-5 items-center rounded border border-pos-rule px-1 font-numeral text-[12px] font-semibold leading-none text-pos-muted"
        >
          F3
        </kbd>
      </div>

      {customer ? (
        <div className="flex items-center gap-3 rounded-md border border-pos-rule bg-pos-desk/60 py-1.5 pl-3 pr-1.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-5 text-pos-text" title={customer.full_name}>
              {customer.full_name}
            </p>
            <p className="truncate text-xs leading-4 text-pos-muted">
              <span className="font-numeral text-[13px] font-medium tracking-wide text-pos-text/80">{customer.mobile}</span>
              {customer.business_name ? ` · ${customer.business_name}` : ""}
            </p>
          </div>
          <button
            ref={changeRef}
            type="button"
            onClick={() => onPick(null)}
            data-pos-customer="change"
            title="Bill as walk-in or pick another customer (clears the buyer details)"
            className={`${SMALL_BUTTON} text-brand-600 hover:bg-brand-500/10 dark:text-brand-300`}
          >
            Change
          </button>
        </div>
      ) : (
        <div>
          <div className="flex gap-2">
            <div className="relative min-w-0 flex-1">
              <input
                ref={phoneRef}
                type="tel"
                inputMode="numeric"
                autoComplete="off"
                data-pos-field="phone"
                aria-label="Search customer by phone"
                aria-describedby="pos-customer-hint"
                placeholder="Search customer by phone..."
                value={phone}
                onChange={(e) => onPhoneChange(e.target.value)}
                className={`${posInputClass} h-10 py-0 font-numeral text-[17px] font-medium tracking-wide placeholder:font-outfit placeholder:text-sm placeholder:font-normal placeholder:tracking-normal`}
              />
              {searching && isLoading && (
                <span aria-hidden="true" className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin rounded-full border-2 border-brand-500 border-t-transparent motion-reduce:animate-none" />
              )}
            </div>
            <Can permission="pos.create">
              <button
                type="button"
                onClick={onNew}
                title="New customer"
                aria-label="+ New customer"
                className={`${SMALL_BUTTON} border border-pos-rule text-pos-text hover:border-pos-muted/50 hover:bg-pos-desk`}
              >
                + New
              </button>
            </Can>
          </div>
          <div id="pos-customer-hint" className="text-xs leading-4 empty:hidden">
            {digits && !searching && (
              <p className="mt-1.5 text-pos-muted">Type at least {CUSTOMER_SEARCH_MIN_DIGITS} digits</p>
            )}
            {searching && isError && (
              <p className="mt-1.5 font-medium text-pos-error">Couldn&apos;t search customers. Try again.</p>
            )}
            {searching && customers && customers.length === 0 && !isLoading && (
              <p className="mt-1.5 text-pos-muted">No customer with this number</p>
            )}
          </div>
          {searching && customers && customers.length > 0 && (
            <ul aria-label="Customers" className="mt-1.5 max-h-48 overflow-y-auto rounded-md border border-pos-rule">
              {customers.map((c) => (
                <li key={c.id} className="border-b border-pos-rule last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onPick(c)}
                    className="pos-focus-ring flex min-h-10 w-full flex-col justify-center px-3 py-1.5 text-left text-sm hover:bg-pos-flash focus-visible:-outline-offset-2"
                  >
                    <span className="truncate font-medium text-pos-text">{c.full_name}</span>
                    <span className="truncate text-xs text-pos-muted">
                      <span className="font-numeral text-[13px] tracking-wide">{c.mobile}</span>
                      {c.business_name ? ` · ${c.business_name}` : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="flex min-h-10 items-center gap-1 text-sm">
        {!customer && (
          <>
            <button
              type="button"
              onClick={() => onPick(null)}
              title="Bill with no customer (clears the buyer details)"
              className="pos-focus-ring -ml-1 inline-flex h-10 items-center rounded-md px-1 font-medium text-pos-text hover:bg-pos-desk"
            >
              Walk-in
            </button>
            <span aria-hidden="true" className="text-pos-muted">
              ·
            </span>
          </>
        )}
        <button
          type="button"
          onClick={onToggle}
          disabled={forcedOpen}
          aria-expanded={open}
          title={forcedOpen ? undefined : "GSTIN, address"}
          className={`pos-focus-ring inline-flex h-10 items-center gap-1 rounded-md px-1 font-medium disabled:cursor-default ${
            customer ? "-ml-1" : ""
          } ${forcedOpen ? "text-pos-text" : "text-brand-600 hover:bg-brand-500/10 dark:text-brand-300"}`}
        >
          Buyer details
          {!forcedOpen && (
            <svg
              aria-hidden="true"
              viewBox="0 0 12 12"
              className={`h-3 w-3 transition-transform motion-reduce:transition-none ${open ? "rotate-90" : ""}`}
              fill="currentColor"
            >
              <path d="M4 2.5 8 6 4 9.5z" />
            </svg>
          )}
        </button>
      </div>

      {big && (
        <p className="rounded-md bg-pos-warn-bg px-3 py-2 text-xs font-medium text-pos-warn-text" role="status">
          {THRESHOLD_MESSAGE}
        </p>
      )}

      {open && (
        // data-buyer-open: the counter's right panel scrolls as a whole while the form is open (page.tsx)
        <div data-buyer-open="">
          <BuyerFields value={buyer} onChange={onBuyerChange} total={total} nameReadOnly={!!customer} idPrefix="pos-buyer" look="pos" />
        </div>
      )}

      {children}
    </div>
  );
}
