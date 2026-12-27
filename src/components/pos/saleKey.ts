// The sale key keeps a retried Complete Sale from saving a second bill: the server answers a key it
// has already saved with that bill (200). The key stays the same across a failed or unanswered
// attempt and is renewed only after a success or when the cart or the quoted total changes.
// Pure: no React (node test loads it).

export interface SaleKeyState {
  /** A random UUID, sent as `sale_key` */
  key: string;
  /** What the key was made for (saleSignature) */
  signature: string;
  /** True once a sale with this key was saved: the next sale needs a new key */
  settled: boolean;
}

const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

/** A version 4 UUID; falls back to getRandomValues where randomUUID is missing (a plain-http page). */
function newUuid(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const h = hex(bytes);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/**
 * The key to send for a sale with this signature: the previous key when it was made for the same
 * signature and its sale has not been saved yet; a new one otherwise. Never changes `previous`.
 */
export function saleKeyFor(previous: SaleKeyState | null, signature: string): SaleKeyState {
  if (previous && !previous.settled && previous.signature === signature) return previous;
  return { key: newUuid(), signature, settled: false };
}

/** The cart signature (cartSignature) plus the quoted total in paise; "none" while there is no total. */
export function saleSignature(cartSignature: string, total: number | null | undefined): string {
  const paise = typeof total === "number" && Number.isFinite(total) ? String(Math.round(total * 100)) : "none";
  return `${cartSignature}|${paise}`;
}

/**
 * True when a request got no answer from the server (timeout, connection lost): the error carries
 * no HTTP status. A server refusal (409, 400, 403...) or a body with `status: 0` is an answer.
 */
export function isNoAnswer(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const status = (error as { status?: unknown }).status;
  return status === undefined || status === null;
}

/** True when the request ran out of time (the server may still have saved it). */
export function isTimeout(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  return code === "ECONNABORTED" || code === "ETIMEDOUT";
}

/**
 * What to do after Complete Sale failed (ISSUE-06, live QA 2026-12-27):
 * - "resend": no answer (timeout or lost connection). The bill may already be saved, so the next
 *   press sends the very same body and sale key straight away, without waiting for a new quote:
 *   the saved sale may have taken the stock, and a fresh quote would then block the button. The
 *   server answers a saved key with that bill. `offline` is true only for a lost connection; a slow
 *   answer alone doesn't pause sales with the no-internet banner.
 * - "refused": the server answered no (stock, price, buyer rules): ask for the quote again.
 */
export type SaleFailureStep = { kind: "resend"; offline: boolean } | { kind: "refused" };

export function saleFailureStep(error: unknown): SaleFailureStep {
  if (isNoAnswer(error)) return { kind: "resend", offline: !isTimeout(error) };
  return { kind: "refused" };
}
