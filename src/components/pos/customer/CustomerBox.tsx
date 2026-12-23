"use client";

import React, { useState } from "react";
import Can from "@/components/auth/Can";
import { CUSTOMER_SEARCH_MIN_DIGITS, usePOSCustomerSearch } from "@/hooks/usePOS";
import type { BuyerDraft, POSCustomer } from "@/services/pos.service";
import { firstBuyerProblem, requiredBuyerFields } from "@/utils/buyerRules";
import BuyerFields, { THRESHOLD_MESSAGE, inputClass, isBigBill } from "./BuyerFields";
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
}

const hasAnyBuyerDetail = (buyer: BuyerDraft) =>
  [buyer.gstin, buyer.business_name, buyer.address, buyer.state_code].some((text) => text.trim() !== "");

/**
 * The POS customer box: phone search (from 4 digits), "+ New customer", Walk-in, and the buyer details.
 * Picking a customer prefills the buyer from the profile; Walk-in clears both.
 */
export default function CustomerBox({ value, onChange, total }: CustomerBoxProps) {
  const { customer, buyer } = value;
  const [phone, setPhone] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [expanded, setExpanded] = useState(false);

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
  };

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
