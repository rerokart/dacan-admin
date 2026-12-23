"use client";

import React from "react";
import type { BuyerDraft } from "@/services/pos.service";
import { cleanGstin } from "@/utils/gstin";
import { INDIA_STATES } from "@/utils/indiaStates";
import { BUYER_DETAILS_THRESHOLD, firstBuyerProblem, problemField, requiredBuyerFields, type BuyerField } from "@/utils/buyerRules";

export const THRESHOLD_MESSAGE = "Bills of ₹50,000 or more need the customer's name and address";

export const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none disabled:opacity-60 dark:border-gray-700 dark:bg-gray-900 dark:text-white";

interface BuyerFieldsProps {
  value: BuyerDraft;
  onChange: (next: BuyerDraft) => void;
  /** The bill's payable total (₹50,000 rule) */
  total: number;
  /** 'full' (default): every field can be typed. Task 39 adds 'fillMissing' for exchange bills. */
  mode?: "full";
  /** A saved customer's name is read from the customer, not typed (walk-in only types it) */
  nameReadOnly?: boolean;
  /** Prefix for the input ids, so two boxes on one page don't clash */
  idPrefix?: string;
}

/** True when the bill's total is ₹50,000.00 or more (compared in paise). */
export const isBigBill = (total: number) => Math.round(total * 100) >= BUYER_DETAILS_THRESHOLD * 100;

/**
 * The buyer details of one bill: Name (walk-in), Buyer GSTIN, Business name, Address and State.
 * Required marks follow `requiredBuyerFields`; the first problem shows under its field.
 */
export default function BuyerFields({ value, onChange, total, nameReadOnly = false, idPrefix = "buyer" }: BuyerFieldsProps) {
  const required = new Set<BuyerField>(requiredBuyerFields({ gstin: value.gstin, total }));
  const problem = firstBuyerProblem(value, total);
  const field = problemField(problem);
  // The ₹50,000 notice already shows above the fields; don't repeat it under the address.
  const fieldProblem = (name: BuyerField | "gstin") =>
    field === name && problem !== THRESHOLD_MESSAGE ? (
      <p className="mt-1 text-xs text-red-600" role="alert">
        {problem}
      </p>
    ) : null;
  const set = (key: keyof BuyerDraft, text: string) => onChange({ ...value, [key]: text });
  const label = (text: string, key: BuyerField | null, htmlFor: string) => (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
      {text}
      {key && required.has(key) ? <span className="text-red-600"> *</span> : null}
    </label>
  );
  const id = (key: string) => `${idPrefix}-${key}`;

  return (
    <div className="space-y-3">
      {!nameReadOnly && (
        <div>
          {label("Name", "name", id("name"))}
          <input
            id={id("name")}
            type="text"
            maxLength={100}
            value={value.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Customer's name"
            className={inputClass}
          />
          {fieldProblem("name")}
        </div>
      )}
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
          className={`${inputClass} uppercase`}
        />
        {fieldProblem("gstin")}
      </div>
      <div>
        {label("Business name", "business_name", id("business-name"))}
        <input
          id={id("business-name")}
          type="text"
          maxLength={100}
          value={value.business_name}
          onChange={(e) => set("business_name", e.target.value)}
          className={inputClass}
        />
        {fieldProblem("business_name")}
      </div>
      <div>
        {label("Address", "address", id("address"))}
        <textarea
          id={id("address")}
          rows={3}
          maxLength={200}
          value={value.address}
          onChange={(e) => set("address", e.target.value)}
          placeholder="Up to 3 lines"
          className={inputClass}
        />
        {fieldProblem("address")}
      </div>
      <div>
        {label("State", "state_code", id("state"))}
        <select
          id={id("state")}
          value={value.state_code}
          onChange={(e) => set("state_code", e.target.value)}
          className={inputClass}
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
    </div>
  );
}
