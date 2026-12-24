"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useCreatePOSCustomer } from "@/hooks/usePOS";
import type { POSCustomer } from "@/services/pos.service";
import { problemField } from "@/utils/buyerRules";
import BuyerFields, { inputClass } from "./BuyerFields";
import { EMPTY_NEW_CUSTOMER, newCustomerBody, newCustomerProblem, type NewCustomerForm } from "./buyerDraft";

interface NewCustomerModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Digits typed in the phone search, to start the phone box with */
  initialMobile?: string;
  /** The created customer, selected on the bill */
  onCreated: (customer: POSCustomer) => void;
}

/** "+ New customer": name and phone required; email and the billing details optional. */
export default function NewCustomerModal({ isOpen, onClose, initialMobile = "", onCreated }: NewCustomerModalProps) {
  if (!isOpen) return null;
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-lg p-6 sm:p-8 m-4">
      <Body initialMobile={initialMobile} onClose={onClose} onCreated={onCreated} />
    </Modal>
  );
}

function Body({
  initialMobile,
  onClose,
  onCreated,
}: {
  initialMobile: string;
  onClose: () => void;
  onCreated: (customer: POSCustomer) => void;
}) {
  const [form, setForm] = useState<NewCustomerForm>({ ...EMPTY_NEW_CUSTOMER, mobile: initialMobile });
  const [serverError, setServerError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  const { mutate: createCustomer, isPending } = useCreatePOSCustomer();

  const problem = newCustomerProblem(form);
  // Name and phone messages show once Add was pressed; the GSTIN rules show under their fields.
  const buyerProblem = problemField(problem) !== null;
  const set = (patch: Partial<NewCustomerForm>) => {
    setForm((prev) => ({ ...prev, ...patch }));
    setServerError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (problem || isPending) return;
    createCustomer(newCustomerBody(form), {
      onSuccess: (customer) => {
        onCreated(customer);
        onClose();
      },
      onError: (error: Error) => setServerError(error?.message || "Couldn't add the customer. Try again."),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">New customer</h3>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="new-customer-name" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Name <span className="text-red-600">*</span>
          </label>
          <input
            id="new-customer-name"
            type="text"
            maxLength={100}
            autoFocus
            value={form.full_name}
            onChange={(e) => set({ full_name: e.target.value })}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="new-customer-mobile" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
            Phone <span className="text-red-600">*</span>
          </label>
          <input
            id="new-customer-mobile"
            type="tel"
            inputMode="numeric"
            value={form.mobile}
            onChange={(e) => set({ mobile: e.target.value })}
            className={inputClass}
          />
        </div>
      </div>
      <div>
        <label htmlFor="new-customer-email" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
          Email (optional)
        </label>
        <input
          id="new-customer-email"
          type="email"
          value={form.email}
          onChange={(e) => set({ email: e.target.value })}
          className={inputClass}
        />
      </div>
      <BuyerFields
        idPrefix="new-customer"
        nameReadOnly
        total={0}
        value={{
          name: form.full_name,
          gstin: form.gstin,
          business_name: form.business_name,
          address: form.address,
          state_code: form.state_code,
        }}
        onChange={(next) =>
          set({ gstin: next.gstin, business_name: next.business_name, address: next.address, state_code: next.state_code })
        }
      />
      {tried && problem && !buyerProblem && (
        <p className="text-sm text-red-600" role="alert">
          {problem}
        </p>
      )}
      {serverError && (
        <p className="text-sm text-red-600" role="alert">
          {serverError}
        </p>
      )}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || (tried && !!problem)}
          className="flex-1 rounded-lg bg-brand-500 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {isPending ? "Adding…" : "Add customer"}
        </button>
      </div>
    </form>
  );
}
