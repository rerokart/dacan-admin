// GSTIN clean and check, shared by Settings → Tax (store GSTIN) and the POS buyer details.
// Same pattern as the backend tax_settings_service.GSTIN_RE. Pure: no React (node test loads it).

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const GSTIN_MESSAGE = "GSTIN must be 15 characters in capitals, like 29ABCDE1234F1Z5";

/** All whitespace removed (inner spaces and tabs too), capitals: "29abcde 1234f1z5" → "29ABCDE1234F1Z5". */
export function cleanGstin(text: string | null | undefined): string {
  return (text ?? "").replace(/\s+/g, "").toUpperCase();
}

/** True when the text, as given, is a well-formed GSTIN (clean it first for typed input). */
export function isGstin(text: string): boolean {
  return GSTIN_RE.test(text);
}
