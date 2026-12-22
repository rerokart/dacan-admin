// Pure barcode text helpers (no imports, so `node --test` can load this file directly).

/** EAN-13 check digit for the first 12 digits. Throws on anything but 12 digits. */
export function ean13CheckDigit(first12: string): number {
  if (!/^\d{12}$/.test(first12)) throw new Error("An EAN-13 check digit needs exactly 12 digits");
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    // Positions 1, 3, 5... weigh 1; positions 2, 4, 6... weigh 3.
    sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

/** 13 digits with the right check digit (no spaces). */
export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  return ean13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

export type BarcodeSymbology = "ean13" | "code128";

/**
 * How a barcode value is drawn: EAN-13 when it is a valid EAN-13 (our internal
 * `200…` codes and most manufacturer codes), else Code 128 for any other printable
 * ASCII text an admin typed. null when there is nothing (or nothing printable) to draw.
 */
export function barcodeSymbology(value: string | null | undefined): BarcodeSymbology | null {
  const text = (value ?? "").trim();
  if (!text) return null;
  if (isValidEan13(text)) return "ean13";
  if (/^[\x20-\x7e]+$/.test(text)) return "code128";
  return null;
}

/**
 * True when POS search text looks like a scanned barcode or GTIN: 8 to 14 digits
 * after trimming (EAN-8, UPC-A, EAN-13, GTIN-14). Anything else is a normal search.
 */
export function isScannableCode(text: string): boolean {
  return /^\d{8,14}$/.test(text.trim());
}

/** File name for a downloaded barcode picture: the given name (e.g. the SKU) or "barcode-<value>". */
export function barcodeFileName(value: string, name?: string | null): string {
  const clean = (s: string) =>
    s
      .trim()
      .replace(/[^A-Za-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const base = clean(name ?? "") || `barcode-${clean(value)}`;
  return `${base}.png`;
}
