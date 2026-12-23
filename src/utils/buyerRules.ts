// Buyer details on a POS bill: which fields are required and the first problem, in the same order and
// words as the backend `pos_buyer_rules.clean_buyer`, so the screen names the missing field before the
// server does. Pure: no React (node test loads it). Money compared in paise.
import { cleanGstin, GSTIN_MESSAGE, isGstin } from "./gstin";
import { gstinMatchesState, stateName } from "./indiaStates";

export type BuyerField = "name" | "business_name" | "address" | "state_code";

export interface BuyerInput {
  name?: string | null;
  gstin?: string | null;
  business_name?: string | null;
  address?: string | null;
  state_code?: string | null;
}

/** A final payable total of ₹50,000.00 or more needs the buyer's name, address and state. */
export const BUYER_DETAILS_THRESHOLD = 50000;

const MSG = {
  businessName: "Enter the business name for this GSTIN",
  address: "Enter the buyer's address",
  state: "Enter the buyer's state",
  stateUnknown: "Pick the buyer's state from the list",
  mismatch: "GSTIN and state don't match",
  threshold: "Bills of ₹50,000 or more need the customer's name and address",
  nameLength: "Name can be at most 100 characters",
  businessNameLength: "Business name can be at most 100 characters",
  addressLength: "Address can be at most 200 characters",
  addressLines: "Address can have at most 3 lines",
} as const;

const toPaise = (rupees: number) => Math.round(rupees * 100);
const overThreshold = (total: number) => toPaise(total) >= toPaise(BUYER_DETAILS_THRESHOLD);

/** Spaces collapsed, ends trimmed (the backend does the same per field). */
const oneLine = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** Address lines as the backend keeps them: spaces collapsed per line, blank lines dropped. */
const addressLines = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\r?\n/)
    .map(oneLine)
    .filter((line) => line !== "");

/** The fields the bill needs, in screen order: name, business_name, address, state_code. */
export function requiredBuyerFields({ gstin, total }: { gstin?: string | null; total: number }): BuyerField[] {
  const hasGstin = cleanGstin(gstin) !== "";
  const big = overThreshold(total);
  const fields: BuyerField[] = [];
  if (big) fields.push("name");
  if (hasGstin) fields.push("business_name");
  if (hasGstin || big) fields.push("address", "state_code");
  return fields;
}

/**
 * The first rule the buyer details break, or null. Order (as the backend): GSTIN format, business name,
 * address, state missing, state unknown, GSTIN/state mismatch, ₹50,000 name/address, ₹50,000 state;
 * then the length limits.
 */
export function firstBuyerProblem(buyer: BuyerInput, total: number): string | null {
  const gstin = cleanGstin(buyer.gstin);
  const name = oneLine(buyer.name);
  const businessName = oneLine(buyer.business_name);
  const lines = addressLines(buyer.address);
  const address = lines.join("\n");
  const stateCode = (buyer.state_code ?? "").trim();

  if (gstin) {
    if (!isGstin(gstin)) return GSTIN_MESSAGE;
    if (!businessName) return MSG.businessName;
    if (!address) return MSG.address;
    if (!stateCode) return MSG.state;
  }
  if (stateCode && stateName(stateCode) === null) return MSG.stateUnknown;
  if (gstin && !gstinMatchesState(gstin, stateCode)) return MSG.mismatch;
  if (overThreshold(total)) {
    if (!name || !address) return MSG.threshold;
    if (!stateCode) return MSG.state;
  }
  if (name.length > 100) return MSG.nameLength;
  if (businessName.length > 100) return MSG.businessNameLength;
  if (address.length > 200) return MSG.addressLength;
  if (lines.length > 3) return MSG.addressLines;
  return null;
}

const FIELD_OF: Record<string, BuyerField | "gstin"> = {
  [GSTIN_MESSAGE]: "gstin",
  [MSG.businessName]: "business_name",
  [MSG.address]: "address",
  [MSG.state]: "state_code",
  [MSG.stateUnknown]: "state_code",
  // The state is the field picked last, next to the GSTIN; the message names both.
  [MSG.mismatch]: "state_code",
  // The name is usually filled (a saved customer); the address is what is missing.
  [MSG.threshold]: "address",
  [MSG.nameLength]: "name",
  [MSG.businessNameLength]: "business_name",
  [MSG.addressLength]: "address",
  [MSG.addressLines]: "address",
};

/** The field a buyer message belongs next to, or null for any other message. */
export function problemField(message: string | null | undefined): BuyerField | "gstin" | null {
  if (!message) return null;
  return FIELD_OF[message] ?? null;
}

/** Email to prefill for "Email bill": "" for none or the placeholder `…@pos.rerokart.com` address. */
export function prefillEmail(customer: { email?: string | null } | null | undefined): string {
  const email = (customer?.email ?? "").trim();
  if (!email || email.toLowerCase().endsWith("@pos.rerokart.com")) return "";
  return email;
}
