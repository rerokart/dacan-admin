// Print page CSS for bills and credit notes. Pure: no React (node test loads it).

export type PrintSize = "80mm" | "a4";

/** Class of the bill or credit note block inside the print-only container. */
export const RECEIPT_CLASS = "rk-receipt";

/**
 * The @page rule and the receipt width for one paper size.
 * - 80 mm roll: 80 mm wide, margin 0, content 72 mm wide (4 mm each side). No page height is set,
 *   so the roll printer cuts at the end of the content.
 * - A4: `size: A4` with 10 mm margins, content 190 mm wide.
 */
export function receiptPageCss(size: PrintSize): string {
  if (size === "a4") {
    return [
      "@page { size: A4; margin: 10mm; }",
      `.${RECEIPT_CLASS} { width: 190mm; box-sizing: border-box; }`,
    ].join("\n");
  }
  return [
    "@page { margin: 0; }",
    `.${RECEIPT_CLASS} { width: 80mm; padding: 2mm 4mm; box-sizing: border-box; }`,
    `.${RECEIPT_CLASS} .rk-content { width: 72mm; }`,
  ].join("\n");
}
