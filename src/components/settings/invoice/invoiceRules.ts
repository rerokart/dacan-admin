// Settings → Invoice and Settings → Returns: the form checks, with the backend's messages
// (`invoice_settings_service.py`, `return_settings_service.py`). Pure: no React (node test loads it).

export interface InvoiceDraft {
  store_name: string;
  store_address: string;
  store_phone: string;
  invoice_footer: string;
  invoice_prefix: string;
  credit_note_prefix: string;
}

export type InvoiceField = keyof InvoiceDraft;

/** The editable fields as saved on the server (blank optional fields are null). */
export interface InvoiceSaved {
  store_name: string;
  store_address: string | null;
  store_phone: string | null;
  invoice_footer: string | null;
  invoice_prefix: string;
  credit_note_prefix: string;
}

export const STORE_NAME_MAX = 60;
export const STORE_ADDRESS_MAX = 200;
export const STORE_ADDRESS_LINES_MAX = 3;
export const STORE_PHONE_MAX = 20;
export const FOOTER_MAX = 120;
export const RETURN_WINDOW_MAX = 365;

export const PREFIX_MESSAGE = "Prefix must be 1 to 3 capital letters or digits";
export const RETURN_WINDOW_MESSAGE = "Enter a whole number from 0 to 365";

const PREFIX_RE = /^[A-Z0-9]{1,3}$/;

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();

/** Address lines as the server keeps them: spaces collapsed per line, blank lines dropped. */
const addressLines = (text: string) => text.split(/\r\n|\r|\n/).map(oneLine).filter(Boolean);

/** Prefixes are upper-cased as typed: "rk" → "RK". */
export const cleanPrefix = (text: string) => text.trim().toUpperCase();

function cleanDraft(draft: InvoiceDraft): InvoiceSaved {
  const address = addressLines(draft.store_address).join("\n");
  return {
    store_name: oneLine(draft.store_name),
    store_address: address || null,
    store_phone: oneLine(draft.store_phone) || null,
    invoice_footer: oneLine(draft.invoice_footer) || null,
    invoice_prefix: cleanPrefix(draft.invoice_prefix),
    credit_note_prefix: cleanPrefix(draft.credit_note_prefix),
  };
}

/** One message per field with a problem; {} when the draft can be saved. */
export function checkInvoiceDraft(draft: InvoiceDraft): Partial<Record<InvoiceField, string>> {
  const problems: Partial<Record<InvoiceField, string>> = {};
  const clean = cleanDraft(draft);

  if (!clean.store_name) problems.store_name = "Enter the store name";
  else if (clean.store_name.length > STORE_NAME_MAX)
    problems.store_name = `Store name can be at most ${STORE_NAME_MAX} characters`;

  const lines = addressLines(draft.store_address);
  if (lines.join("\n").length > STORE_ADDRESS_MAX)
    problems.store_address = `Store address can be at most ${STORE_ADDRESS_MAX} characters`;
  else if (lines.length > STORE_ADDRESS_LINES_MAX)
    problems.store_address = `Store address can have at most ${STORE_ADDRESS_LINES_MAX} lines`;

  if ((clean.store_phone ?? "").length > STORE_PHONE_MAX)
    problems.store_phone = `Store phone can be at most ${STORE_PHONE_MAX} characters`;

  if ((clean.invoice_footer ?? "").length > FOOTER_MAX)
    problems.invoice_footer = `Footer can be at most ${FOOTER_MAX} characters`;

  if (!PREFIX_RE.test(clean.invoice_prefix)) problems.invoice_prefix = PREFIX_MESSAGE;
  if (!PREFIX_RE.test(clean.credit_note_prefix)) problems.credit_note_prefix = PREFIX_MESSAGE;

  return problems;
}

/** Only the fields that differ from the saved values, cleaned as the server would keep them. */
export function invoiceChanges(saved: InvoiceSaved, draft: InvoiceDraft): Partial<InvoiceSaved> {
  const clean = cleanDraft(draft);
  const changes: Partial<InvoiceSaved> = {};
  for (const key of Object.keys(clean) as (keyof InvoiceSaved)[]) {
    if ((saved[key] ?? null) !== clean[key]) {
      (changes as Record<string, string | null>)[key] = clean[key];
    }
  }
  return changes;
}

/** "Returns allowed within N days": a whole number from 0 to 365 (0 switches returns off). */
export function checkReturnWindow(text: string): { value: number } | { error: string } {
  const trimmed = text.trim();
  if (!/^\d+$/.test(trimmed)) return { error: RETURN_WINDOW_MESSAGE };
  const value = Number(trimmed);
  if (value > RETURN_WINDOW_MAX) return { error: RETURN_WINDOW_MESSAGE };
  return { value };
}
