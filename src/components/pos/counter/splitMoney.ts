// Splits a formatted amount ("₹4,455.00", "-₹45") into the parts MoneyFigure draws separately:
// the sign, the rupee sign (drawn in the UI font, because the numeral font may not have ₹) and the digits.

export type MoneyParts = {
  /** "" or "−" (U+2212, a true minus, so it is as wide as a figure). */
  sign: "" | "−";
  /** "₹", or "" when the text has none. */
  symbol: "" | "₹";
  /** The digits as the formatter wrote them ("12,34,567.00"). */
  digits: string;
  /** The whole text, trimmed: the accessible name. */
  text: string;
};

const MINUS = /^[-−–]/;
const SPACE = /^[\s\u00a0\u202f]+/;

export function splitMoney(formatted: string | null | undefined): MoneyParts | null {
  const text = (formatted ?? "").trim();
  if (!text) return null;

  let rest = text;
  let negative = false;
  let symbol: MoneyParts["symbol"] = "";

  if (MINUS.test(rest)) {
    negative = true;
    rest = rest.slice(1).replace(SPACE, "");
  }
  if (rest.startsWith("₹")) {
    symbol = "₹";
    rest = rest.slice(1).replace(SPACE, "");
  }
  if (!negative && MINUS.test(rest)) {
    negative = true;
    rest = rest.slice(1).replace(SPACE, "");
  }

  return { sign: negative ? "−" : "", symbol, digits: rest, text };
}
