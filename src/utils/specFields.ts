/**
 * Specification field helpers (Phase 16; custom fields Phase 19). The server
 * re-checks everything; these mirror its rules in app/services/spec_fields.py.
 * Fields, groups and their order always come from GET spec-fields: nothing
 * here knows the built-in field list.
 */
import type { SpecField, SpecGroup, UnitFamily } from "@/services/specFields.service";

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

// ---------------------------------------------------------------------------
// Custom fields and groups (Phase 19)
// ---------------------------------------------------------------------------

/** A field can become an option; option names are at most 30 characters. */
export const LABEL_MAX = 30;
/** Specification group names are at most 40 characters. */
export const GROUP_MAX = 40;
/** Hidden fields count too; the server refuses the 51st. */
export const MAX_CUSTOM_FIELDS = 50;

/** Spaces collapsed and trimmed, as the server stores labels and groups. */
export const oneLine = (raw: string): string => raw.split(/\s+/).filter(Boolean).join(" ");

/** 1 to max characters (not UTF-16 units) after collapsing spaces, no line breaks. */
const notOneLine = (raw: string, max: number): boolean => {
  if (/[\r\n]/.test(raw)) return true;
  const length = Array.from(oneLine(raw)).length;
  return length < 1 || length > max;
};

/**
 * Problem with a custom field's label, or null: the length rule, then a label
 * already used by another field (built-in or custom, hidden too) ignoring case.
 * `exceptKey`: the field being renamed, which may keep its label or change its capitals.
 */
export const labelProblem = (
  raw: string,
  fields: readonly Pick<SpecField, "key" | "label">[],
  exceptKey?: string
): string | null => {
  if (notOneLine(raw, LABEL_MAX)) return `Label must be 1 to ${LABEL_MAX} characters on one line`;
  const wanted = oneLine(raw).toLowerCase();
  const taken = fields.find((f) => f.key !== exceptKey && f.label.toLowerCase() === wanted);
  return taken ? `${taken.label} is already a field` : null;
};

/** Problem with a group name, or null. */
export const groupProblem = (raw: string): string | null =>
  notOneLine(raw, GROUP_MAX) ? `Group must be 1 to ${GROUP_MAX} characters on one line` : null;

/** The typed group in the spelling of an existing group that matches it ignoring
 *  case ("dimensions" -> "Dimensions"); else as typed, spaces collapsed. */
export const matchGroup = (raw: string, groups: readonly Pick<SpecGroup, "name">[]): string => {
  const group = oneLine(raw);
  return groups.find((g) => g.name.toLowerCase() === group.toLowerCase())?.name ?? group;
};

export interface FieldGroup {
  group: SpecGroup;
  fields: SpecField[];
}

/**
 * Fields under their groups, in the server's group order; the field order is kept.
 * Groups without a field are left out. A field whose group is not in the list
 * (should not happen) goes into a group of its own at the end, so it still shows.
 */
export const groupFields = (fields: readonly SpecField[], groups: readonly SpecGroup[]): FieldGroup[] => {
  const result: FieldGroup[] = groups.map((group) => ({
    group,
    fields: fields.filter((f) => f.group === group.name),
  }));
  for (const f of fields) {
    if (result.some((g) => g.group.name === f.group)) continue;
    result.push({ group: { name: f.group, builtin: false }, fields: fields.filter((x) => x.group === f.group) });
  }
  return result.filter((g) => g.fields.length > 0);
};

/** Fields offered on a product: the active ones, plus hidden fields the product
 *  already has (so staff can still change or clear them). Order is kept. */
export const fieldsForProduct = (fields: readonly SpecField[], productKeys: Iterable<string>): SpecField[] => {
  const has = new Set(productKeys);
  return fields.filter((f) => f.is_active || has.has(f.key));
};

/** Keys in catalogue order (`order`: field keys as GET spec-fields lists them);
 *  keys not in the catalogue follow, A to Z, so the result never depends on typing order. */
export const orderByCatalogue = (keys: Iterable<string>, order: readonly string[]): string[] => {
  const position = new Map(order.map((key, i) => [key, i]));
  return Array.from(new Set(keys)).sort((a, b) => {
    const pa = position.get(a);
    const pb = position.get(b);
    if (pa !== undefined && pb !== undefined) return pa - pb;
    if (pa !== undefined) return -1;
    if (pb !== undefined) return 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
};

/** The ticked units that belong to the family, in the family's order, each once
 *  (the server stores them so; the first is the default unit). */
export const familyUnits = (family: UnitFamily, ticked: Iterable<string>): string[] => {
  const picked = new Set(ticked);
  return family.units.filter((u) => picked.has(u));
};

/**
 * Fields an option may use, under their groups (the options editor's select):
 * list and measure fields (a count can't be an option), active ones plus the
 * option's own field even when hidden, and none another option already uses.
 * `usedKeys`: the field keys of every option of the product; `ownKey`: this option's.
 */
export const optionFieldGroups = (
  fields: readonly SpecField[],
  groups: readonly SpecGroup[],
  usedKeys: Iterable<string | null>,
  ownKey: string | null
): FieldGroup[] => {
  const used = new Set(usedKeys);
  const offered = fields.filter(
    (f) => f.kind !== "count" && (f.key === ownKey || (f.is_active && !used.has(f.key)))
  );
  return groupFields(offered, groups);
};
