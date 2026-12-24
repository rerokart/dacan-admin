// Stock quantities: the check for typed text, the display format and exact
// maths in thousandths (3 decimal places). Mirrors the backend product_rules
// quantity rules. Imports only productRules so the node tests can load it.
import { LOOSE_UNITS, UNIT_SHORT, type LooseUnit } from "./productRules";

export const QTY_MAX = 999_999_999.999;
export const NUMBER_MESSAGE = "Enter a number";
export const DECIMAL_PLACES_MESSAGE = "Enter up to 3 decimal places";
export const WHOLE_UNITS_MESSAGE = "This product is sold in whole units";
export const MORE_THAN_ZERO_MESSAGE = "Enter more than 0";
export const MAX_MESSAGE = "Enter a number up to 999,999,999.999";

type Unit = string | null | undefined;

/** True for the units that take decimals (metre, feet, kg, g, litre). */
export const isLooseUnit = (unit: Unit): boolean =>
  typeof unit === "string" && (LOOSE_UNITS as readonly string[]).includes(unit);

/** "m", "ft", "kg", "g" or "L" for a loose unit; "" for every other unit. */
export const shortUnit = (unit: Unit): string => (isLooseUnit(unit) ? UNIT_SHORT[unit as LooseUnit] : "");

export interface QuantityOptions {
  allowZero?: boolean;
  allowNegative?: boolean;
}

export type QuantityCheck = { value: number } | { error: string };

// Plain digits with at most one "." (".5" and "2." too); a leading "-" is
// matched here and refused below unless negatives are allowed.
const QTY_TEXT = /^(-?)(\d+\.?\d*|\.\d+)$/;

/**
 * A typed quantity, checked in this order: plain number (no commas,
 * exponents, hex, NaN or Infinity; no "-0"), at most 3 decimal places
 * (refused, never rounded), whole units for non-loose products, more than 0,
 * at most 999,999,999.999.
 */
export function checkQuantity(text: string, unit: Unit, opts: QuantityOptions = {}): QuantityCheck {
  const trimmed = (text ?? "").trim();
  const match = QTY_TEXT.exec(trimmed);
  if (!match) return { error: NUMBER_MESSAGE };
  const negative = match[1] === "-";
  if (negative && !opts.allowNegative) return { error: NUMBER_MESSAGE };
  const body = match[2];
  // Only digits and one point reach here, so Number() can't misread the text;
  // a very long digit string becomes Infinity and fails the maximum below.
  const value = Number(trimmed);
  if (negative && value === 0) return { error: NUMBER_MESSAGE };

  const fraction = body.includes(".") ? body.slice(body.indexOf(".") + 1).replace(/0+$/, "") : "";
  if (fraction.length > 3) return { error: DECIMAL_PLACES_MESSAGE };
  if (fraction.length > 0 && !isLooseUnit(unit)) return { error: WHOLE_UNITS_MESSAGE };
  if (value === 0 && !opts.allowZero) return { error: MORE_THAN_ZERO_MESSAGE };
  if (!(Math.abs(value) <= QTY_MAX)) return { error: MAX_MESSAGE };
  return { value: value === 0 ? 0 : value };
}

/** A quantity as a whole number of thousandths (12.125 -> 12125), rounded half away from 0. */
export function toThousandths(value: number): number {
  const n = Math.sign(value) * Math.round(Math.abs(value) * 1000);
  return n === 0 ? 0 : n;
}

/** Back from thousandths (12125 -> 12.125). */
export const fromThousandths = (n: number): number => (n === 0 ? 0 : n / 1000);

/** a + b worked out exactly in thousandths (0.1 + 0.2 is 0.3). */
export const addQuantities = (a: number, b: number): number =>
  fromThousandths(toThousandths(a) + toThousandths(b));

/**
 * "5" for whole numbers, "12.5" / "0.125" otherwise (rounded to thousandths
 * first, so 0.30000000000000004 is "0.3"), plus the short unit for loose
 * products ("12.5 m", "2 L").
 */
export function formatQuantity(value: number, unit?: Unit): string {
  const text = String(fromThousandths(toThousandths(Number(value) || 0)));
  const short = shortUnit(unit);
  return short ? `${text} ${short}` : text;
}

/** A saved quantity as form text, without the unit: null / undefined become "",
 *  a server float like 0.30000000000000004 becomes "0.3". */
export const quantityField = (value?: number | null): string =>
  value === null || value === undefined ? "" : formatQuantity(value);

/** A stock change with its sign: "+2.5 m", "−2.5 m" (a real minus sign), "0". */
export function signedQuantity(value: number, unit?: Unit): string {
  const n = toThousandths(Number(value) || 0);
  const text = formatQuantity(Math.abs(fromThousandths(n)), unit);
  if (n > 0) return `+${text}`;
  if (n < 0) return `\u2212${text}`;
  return text;
}
