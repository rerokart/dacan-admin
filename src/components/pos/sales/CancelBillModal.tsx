"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { useCancelBill } from "@/hooks/usePosBills";
import { isNoAnswer } from "../saleKey";
import { NO_INTERNET_MESSAGE } from "../NoInternetBanner";
import { cancelReasonProblem } from "./billActions";

interface CancelBillModalProps {
  isOpen: boolean;
  onClose: () => void;
  billId: string;
  /** "RK/26-27/00001", for the heading */
  billNumber: string;
  online: boolean;
  /** A request got no answer (pauses the page's actions) */
  onNoAnswer: () => void;
}

/**
 * Cancel bill: a reason of 5 to 200 characters. The server decides the rest (same India day, no
 * return, no exchange credit) and its 400 / 409 messages show here as they come.
 */
export default function CancelBillModal({ isOpen, onClose, ...rest }: CancelBillModalProps) {
  if (!isOpen) return null;
  return (
    <Modal isOpen={isOpen} onClose={onClose} className="max-w-md p-6 sm:p-8 m-4">
      <Body onClose={onClose} {...rest} />
    </Modal>
  );
}

function Body({ onClose, billId, billNumber, online, onNoAnswer }: Omit<CancelBillModalProps, "isOpen">) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { mutate: cancel, isPending } = useCancelBill();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = cancelReasonProblem(reason);
    if (problem) {
      setError(problem);
      return;
    }
    if (!online || isPending) return;
    setError(null);
    cancel(
      { id: billId, reason: reason.trim() },
      {
        onSuccess: () => onClose(),
        onError: (err: Error) => {
          if (isNoAnswer(err)) {
            onNoAnswer();
            setError("No answer from the server. Check the connection and try again.");
            return;
          }
          setError(err?.message || "Couldn't cancel the bill. Try again.");
        },
      }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Cancel bill {billNumber}</h3>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          The bill keeps its number and is marked Cancelled. Its items go back to stock.
        </p>
      </div>
      <div>
        <label htmlFor="cancel-bill-reason" className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
          Reason
        </label>
        <textarea
          id="cancel-bill-reason"
          rows={3}
          autoFocus
          maxLength={200}
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setError(null);
          }}
          placeholder="For example: wrong item billed"
          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none dark:border-gray-700 dark:bg-gray-900 dark:text-white"
        />
        <p className="mt-1 text-right text-xs text-gray-400">{reason.trim().length} / 200</p>
      </div>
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
          Keep bill
        </button>
        <button
          type="submit"
          disabled={isPending || !online}
          className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
        >
          {isPending ? "Cancelling…" : "Cancel bill"}
        </button>
      </div>
    </form>
  );
}
