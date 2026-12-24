"use client";

import React from "react";
import type { BuyerDraft } from "@/services/pos.service";
import { cleanGstin } from "@/utils/gstin";
import { INDIA_STATES } from "@/utils/indiaStates";
import {
  BUYER_DETAILS_THRESHOLD,
  fillableFields,
  filledBuyer,
  firstBuyerProblem,
  problemField,
  requiredBuyerFields,
  type BuyerField,
  type BuyerInput,
} from "@/utils/buyerRules";

export const THRESHOLD_MESSAGE = "Bills of ₹50,000 or more need the customer's name and address";

export const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

/** The counter's look for the same boxes: pos-* tokens and the POS focus ring. */
export const posInputClass =
  "pos-focus-ring w-full rounded-md border border-pos-rule bg-pos-paper px-3 py-2 text-sm text-pos-text transition-colors placeholder:text-pos-muted hover:border-pos-muted/50 focus:border-pos-focus disabled:opacity-60";

interface BuyerFieldsProps {
  value: BuyerDraft;
  onChange: (next: BuyerDraft) => void;
  /** The bill's payable total (₹50,000 rule) */
  total: number;
  /**
   * 'full' (default): every field can be typed. 'fillMissing' (exchange bill): only the name, address
   * or state the `original` bill lacks, and only at ₹50,000 or more (`fillableFields`); the rest of
   * the buyer is the original's and isn't shown here. `value` then holds only what was filled.
   */
  mode?: "full" | "fillMissing";
  /** fillMissing only: the original bill's buyer copy */
  original?: BuyerInput | null;
  /** A saved customer's name is read from the customer, not typed (walk-in only types it) */
  nameReadOnly?: boolean;
  /** Prefix for the input ids, so two boxes on one page don't clash */
  idPrefix?: string;
  /** "admin" (default) or "pos": the counter's tokens (same fields, words and rules) */
  look?: "admin" | "pos";
}

/** True when the bill's total is ₹50,000.00 or more (compared in paise). */
export const isBigBill = (total: number) => Math.round(total * 100) >= BUYER_DETAILS_THRESHOLD * 100;

/**
 * The buyer details of one bill: Name (walk-in), Buyer GSTIN, Business name, Address and State.
 * Required marks follow `requiredBuyerFields`; the first problem shows under its field.
 */
export default function BuyerFields({
  value,
  onChange,
  total,
  mode = "full",
  original = null,
  nameReadOnly = false,
  idPrefix = "buyer",
  look = "admin",
}: BuyerFieldsProps) {
  const pos = look === "pos";
  const boxClass = pos ? posInputClass : inputClass;
  const errorClass = pos ? "mt-1 text-xs font-medium text-pos-error" : "mt-1 text-xs text-red-600";
  const labelClass = pos
    ? "mb-1 block text-xs font-medium text-pos-muted"
    : "mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400";
  const fillMissing = mode === "fillMissing";
  const fillable = fillMissing ? new Set<BuyerField>(fillableFields(original, total)) : null;
  // The rules read the whole buyer: in fillMissing mode the original's copy plus what was filled.
  const buyer: BuyerInput = fillMissing ? filledBuyer(original, value, total) : value;
  const required = fillable ?? new Set<BuyerField>(requiredBuyerFields({ gstin: buyer.gstin, total }));
  const shows = (key: BuyerField | "gstin") =>
    fillable ? key !== "gstin" && fillable.has(key) : key !== "name" || !nameReadOnly;
  const problem = firstBuyerProblem(buyer, total);
  const field = problemField(problem);
  // The ₹50,000 notice already shows above the fields; don't repeat it under the address.
  const fieldProblem = (name: BuyerField | "gstin") =>
    field === name && problem !== THRESHOLD_MESSAGE ? (
      <p className={errorClass} role="alert">
        {problem}
      </p>
    ) : null;
  const set = (key: keyof BuyerDraft, text: string) => onChange({ ...value, [key]: text });
  const label = (text: string, key: BuyerField | null, htmlFor: string) => (
    <label htmlFor={htmlFor} className={labelClass}>
      {text}
      {key && required.has(key) ? <span className={pos ? "text-pos-error" : "text-red-600"}> *</span> : null}
    </label>
  );
  const id = (key: string) => `${idPrefix}-${key}`;

  if (fillable && fillable.size === 0) return null;

  // The counter lays the fields in two columns so the whole form fits the right panel at 1366x768
  // (QA 2026-12-24 ISSUE-008): Name | GSTIN, Business name | State, then the address across.
  return (
    <div className={pos ? "grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2.5" : "space-y-3"}>
      {shows("name") && (
        <div>
          {label("Name", "name", id("name"))}
          <input
            id={id("name")}
            type="text"
            maxLength={100}
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Customer's name"
            data-pos-field="buyer"
            className={boxClass}
          />
          {fieldProblem("name")}
        </div>
      )}
      {shows("gstin") && (
      <div>
        {label("Buyer GSTIN", null, id("gstin"))}
        <input
          id={id("gstin")}
          type="text"
          value={value.gstin}
          onChange={(e) => set("gstin", e.target.value.toUpperCase())}
          onBlur={() => {
            const cleaned = cleanGstin(value.gstin);
            if (cleaned !== value.gstin) set("gstin", cleaned);
          }}
          placeholder="29ABCDE1234F1Z5"
          data-pos-field="buyer"
          className={`${boxClass} uppercase`}
        />
        {fieldProblem("gstin")}
      </div>
      )}
      {shows("business_name") && (
      <div>
        {label("Business name", "business_name", id("business-name"))}
        <input
          id={id("business-name")}
          type="text"
          maxLength={100}
          value={value.business_name}
          onChange={(e) => set("business_name", e.target.value)}
          data-pos-field="buyer"
          className={boxClass}
        />
        {fieldProblem("business_name")}
      </div>
      )}
      {shows("address") && (
      <div className={pos ? "order-last col-span-2" : undefined}>
        {label("Address", "address", id("address"))}
        <textarea
          id={id("address")}
          rows={pos ? 2 : 3}
          maxLength={200}
          value={value.address}
          onChange={(e) => set("address", e.target.value)}
          placeholder="Up to 3 lines"
          className={boxClass}
        />
        {fieldProblem("address")}
      </div>
      )}
      {shows("state_code") && (
      <div>
        {label("State", "state_code", id("state"))}
        <select
          id={id("state")}
          value={value.state_code}
          onChange={(e) => set("state_code", e.target.value)}
          className={boxClass}
        >
          <option value="">Select state</option>
          {/* A saved code the list doesn't know stays visible, so the problem under it makes sense */}
          {value.state_code && !INDIA_STATES.some((s) => s.code === value.state_code) && (
            <option value={value.state_code}>{value.state_code}</option>
          )}
          {INDIA_STATES.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name} ({s.code})
            </option>
          ))}
        </select>
        {fieldProblem("state_code")}
      </div>
      )}
    </div>
  );
}
