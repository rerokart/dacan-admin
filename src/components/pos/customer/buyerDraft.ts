// The POS customer box's data: the buyer draft prefilled from a saved customer, the new-customer
// body, and the five buyer fields a sale sends. Pure: only type imports from the service (erased),
// so `node --test` can load this file directly. The rules themselves live in utils/buyerRules.
import type { BuyerDraft, CreatePOSCustomerRequest, POSCustomer } from "@/services/pos.service";
import { cleanGstin } from "@/utils/gstin";
import { firstBuyerProblem } from "@/utils/buyerRules";

export const EMPTY_BUYER: BuyerDraft = Object.freeze({
  name: "",
  gstin: "",
  business_name: "",
  address: "",
  state_code: "",
});

/** The new-customer window's fields (text as typed). */
export interface NewCustomerForm {
  full_name: string;
  mobile: string;
  email: string;
  gstin: string;
  business_name: string;
  address: string;
  state_code: string;
}

export const EMPTY_NEW_CUSTOMER: NewCustomerForm = Object.freeze({
  full_name: "",
  mobile: "",
  email: "",
  gstin: "",
  business_name: "",
  address: "",
  state_code: "",
});

const oneLine = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

/** Spaces collapsed per line, blank lines dropped (as the server keeps an address). */
const cleanAddress = (text: string | null | undefined) =>
  (text ?? "")
    .split(/\r?\n/)
    .map(oneLine)
    .filter((line) => line !== "")
    .join("\n");

/** The buyer for a picked customer (name and saved billing details); a walk-in (null) is all blank. */
export function buyerFromCustomer(customer: POSCustomer | null | undefined): BuyerDraft {
  if (!customer) return { ...EMPTY_BUYER };
  return {
    name: customer.full_name ?? "",
    gstin: customer.gstin ?? "",
    business_name: customer.business_name ?? "",
    address: customer.billing_address ?? "",
    state_code: customer.billing_state_code ?? "",
  };
}

/** POST pos/customers body: trimmed, blank optional fields left out, GSTIN cleaned. */
export function newCustomerBody(form: NewCustomerForm): CreatePOSCustomerRequest {
  const body: CreatePOSCustomerRequest = { full_name: oneLine(form.full_name), mobile: form.mobile.trim() };
  const email = form.email.trim();
  const gstin = cleanGstin(form.gstin);
  const businessName = oneLine(form.business_name);
  const address = cleanAddress(form.address);
  const stateCode = form.state_code.trim();
  if (email) body.email = email;
  if (gstin) body.gstin = gstin;
  if (businessName) body.business_name = businessName;
  if (address) body.billing_address = address;
  if (stateCode) body.billing_state_code = stateCode;
  return body;
}

/**
 * The first problem in the new-customer window, or null: name, phone, then the bill's GSTIN rules
 * (a GSTIN needs business name, address and a matching state; no ₹50,000 rule on a profile).
 * The phone format itself is the server's check.
 */
export function newCustomerProblem(form: NewCustomerForm): string | null {
  if (!oneLine(form.full_name)) return "Enter the customer's name";
  if (!form.mobile.trim()) return "Enter the phone number";
  return firstBuyerProblem(
    { gstin: form.gstin, business_name: form.business_name, address: form.address, state_code: form.state_code },
    0,
  );
}

/** The five buyer fields of a sale body: what the screen shows, a blank field sent as null. */
export function saleBuyerFields(buyer: BuyerDraft): {
  buyer_name: string | null;
  buyer_gstin: string | null;
  buyer_business_name: string | null;
  buyer_address: string | null;
  buyer_state_code: string | null;
} {
  return {
    buyer_name: oneLine(buyer.name) || null,
    buyer_gstin: cleanGstin(buyer.gstin) || null,
    buyer_business_name: oneLine(buyer.business_name) || null,
    buyer_address: cleanAddress(buyer.address) || null,
    buyer_state_code: buyer.state_code.trim() || null,
  };
}
