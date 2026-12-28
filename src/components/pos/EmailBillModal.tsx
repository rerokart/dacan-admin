"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useEmailBill } from "@/hooks/usePOS";
import { prefillEmail } from "@/utils/buyerRules";
import type { BillCustomer } from "@/services/posBills.service";
import { isNoAnswer } from "./saleKey";
import { emailErrorText } from "./emailError";
import { NO_INTERNET_MESSAGE } from "./NoInternetBanner";

interface EmailBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  billId: string;
  /** "RK/26-27/00001" (or the order number of an older bill), for the heading */
  billNumber: string;
  /** Prefills the address, never with the placeholder `…@pos.rerokart.com` one */
  customer: Pick<BillCustomer, "email"> | null;
  online: boolean;
  /** A request got no answer (pauses sales, like the sale itself) */
  onNoAnswer: () => void;
}

/** "Email bill": sends the A4 PDF. A failure never touches the sale. */
export default function EmailBillModal({ isOpen, onClose, ...rest }: EmailBillModalProps) {
  if (!isOpen) return null;
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-md p-4 sm:p-4 m-4">
      <Body onClose={onClose} {...rest} />
    </Modal>
  );
}

function Body({ onClose, billId, billNumber, customer, online, onNoAnswer }: Omit<EmailBillModalProps, "isOpen">) {
  const [email, setEmail] = useState(() => prefillEmail(customer));
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { mutate: send, isPending } = useEmailBill();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const address = email.trim();
    if (!address) {
      setError("Enter the customer's email address");
      return;
    }
    if (!online || isPending) return;
    setError(null);
    setSentTo(null);
    send(
      { id: billId, email: address },
      {
        onSuccess: (result) => setSentTo(result.sent_to),
        onError: (err: Error) => {
          if (isNoAnswer(err)) {
            onNoAnswer();
            setError("No answer from the server. Check the connection and try again.");
            return;
          }
          setError(emailErrorText(err as Error & { status?: number }));
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Email bill {billNumber}</h3>
      <div>
        <label htmlFor="email-bill-address" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
          Email address
        </label>
        <input
          id="email-bill-address"
          type="email"
          autoFocus
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setError(null);
            setSentTo(null);
          }}
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        />
      </div>
      {sentTo && (
        <p className="text-sm text-green-600" role="status">
          Bill sent to {sentTo}
        </p>
      )}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {!online && <p className="text-sm text-red-600">{NO_INTERNET_MESSAGE}</p>}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 rounded-lg border border-gray-300 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
        >
          {sentTo ? "Close" : "Cancel"}
        </button>
        <button
          type="submit"
          disabled={isPending || !online}
          className="flex-1 rounded-lg bg-brand-500 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {isPending ? "Sending…" : sentTo ? "Send again" : "Send"}
        </button>
      </div>
    </form>
  );
}
