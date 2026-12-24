// The Payment window's rows as typed (text boxes), and how they read as PaymentRow for the maths.
// Pure: no React.
import type { PaymentRow } from "./paymentMath";
import { moneyFromText } from "./saleBody";

export type SaleMethod = "cash" | "upi" | "card";

export interface PaymentDraft {
  method: SaleMethod;
  /** What this row pays (for cash: the cash part) */
  amountText: string;
  /** Cash only: the notes handed over; blank counts as exact */
  receivedText: string;
  /** UPI / card only, at most 40 characters */
  reference: string;
  /** UPI / card only: ticked after checking the money arrived */
  received: boolean;
}

export const METHOD_LABELS: Record<SaleMethod, string> = { cash: "Cash", upi: "UPI", card: "Card" };

/** "4521" for whole rupees, "120.50" otherwise (what a box starts with). */
export const moneyText = (rupees: number): string =>
  Number.isInteger(rupees) ? String(rupees) : (Math.round(rupees * 100) / 100).toFixed(2);

export const draftFromRow = (row: PaymentRow): PaymentDraft => ({
  method: row.method as SaleMethod,
  amountText: moneyText(row.amount),
  receivedText: "",
  reference: "",
  received: false,
});

/** The rows for the maths: a box that doesn't read as money counts as 0 (rowProblem names it). */
export const rowsFromDrafts = (drafts: readonly PaymentDraft[]): PaymentRow[] =>
  drafts.map((draft) => {
    const row: PaymentRow = { method: draft.method, amount: moneyFromText(draft.amountText) ?? 0 };
    if (draft.method === "cash") {
      const received = moneyFromText(draft.receivedText);
      if (draft.receivedText.trim() !== "" && received !== null) row.amount_received = received;
    } else {
      row.reference = draft.reference;
      row.received = draft.received;
    }
    return row;
  });

/** A box the server would refuse, in plain words; null when every box reads well. */
export function rowProblem(drafts: readonly PaymentDraft[]): string | null {
  if (drafts.length === 0) return "Add at least one payment";
  for (const draft of drafts) {
    const amount = moneyFromText(draft.amountText);
    if (amount === null || amount <= 0) {
      return `Enter the ${METHOD_LABELS[draft.method]} amount, more than 0 with up to 2 decimals`;
    }
    if (draft.method === "cash" && draft.receivedText.trim() !== "" && moneyFromText(draft.receivedText) === null) {
      return "Enter the cash received with up to 2 decimals";
    }
    if (draft.reference.trim().length > 40) return "Reference can be at most 40 characters";
  }
  return null;
}
