/**
 * Hardware specification helpers (Phase 16). The server re-checks
 * everything; these mirror its rules in app/services/spec_fields.py.
 */

/** Field keys in the server's catalogue order (spec_fields.py SPEC_FIELDS). */
export const SPEC_FIELD_ORDER = [
  "material",
  "coating",
  "profile_colour",
  "head_type",
  "driver_type",
  "compatible_with",
  "length",
  "width",
  "height",
  "depth",
  "thickness",
  "diameter",
  "inner_diameter",
  "outer_diameter",
  "hole_diameter",
  "centre_distance",
  "weight",
  "load_capacity",
  "volume",
  "hole_count",
] as const;

export const SPEC_GROUPS = ["Material and finish", "Type", "Dimensions"] as const;

export const AMOUNT_MAX = 100000;
export const COUNT_MAX = 10000;
export const LIST_VALUE_MAX = 50; // option values are at most 50 characters

const AMOUNT_RE = /^\d+(\.\d+)?$/;

/** "12.50" -> "12.5", "1000.0" -> "1000" (as the server stores it). */
export const formatAmount = (raw: string): string => {
  const text = raw.trim();
  if (!AMOUNT_RE.test(text)) return text;
  const [whole, fraction = ""] = text.split(".");
  const intPart = whole.replace(/^0+(?=\d)/, "");
  const frac = fraction.replace(/0+$/, "");
  return frac ? `${intPart}.${frac}` : intPart;
};

/** Problem with a measurement amount, or null. */
export const amountProblem = (raw: string, label: string): string | null => {
  const text = raw.trim();
  if (!AMOUNT_RE.test(text) || Number(text) <= 0 || Number(text) > AMOUNT_MAX) {
    return `${label}: enter a number above 0 and up to ${AMOUNT_MAX}, such as 12.5`;
  }
  const decimals = formatAmount(text).split(".")[1] ?? "";
  if (decimals.length > 2) return `${label}: at most 2 decimals`;
  return null;
};

/** Problem with a count (Number of holes), or null. */
export const countProblem = (raw: string, label: string): string | null => {
  const text = raw.trim();
  if (!/^\d+$/.test(text) || Number(text) > COUNT_MAX) return `${label}: a whole number from 0 to ${COUNT_MAX}`;
  return null;
};

export const formatMeasure = (amount: string, unit: string) => `${formatAmount(amount)} ${unit}`;

/** {amount, unit} from "25 mm" / "25mm", or null. */
export const parseMeasure = (text: string): { amount: string; unit: string } | null => {
  const match = /^\s*(\d+(?:\.\d+)?)\s*([A-Za-z]+)\s*$/.exec(text);
  return match ? { amount: match[1], unit: match[2].toLowerCase() } : null;
};
