// Pure label helpers. Only type imports (erased), so `node --test` can load this file directly.
import type { LabelFields, LabelSettings, LabelSize } from "@/services/labels.service";

export interface LabelSizeInfo {
  name: string;
  /** One label */
  widthMm: number;
  heightMm: number;
  /** Bar height passed to bwip-js; the picture is then scaled to fit the label */
  barHeightMm: number;
  /** Set for a sheet of labels; rolls print one label per page */
  sheet: { columns: number; rows: number; pageWidthMm: number; pageHeightMm: number } | null;
}

export const LABEL_SIZES: Record<LabelSize, LabelSizeInfo> = {
  "50x25": { name: "50 × 25 mm roll", widthMm: 50, heightMm: 25, barHeightMm: 8, sheet: null },
  "38x25": { name: "38 × 25 mm roll", widthMm: 38, heightMm: 25, barHeightMm: 8, sheet: null },
  a4_24: {
    name: "A4 sheet, 24 labels (70 × 37 mm)",
    widthMm: 70,
    heightMm: 37,
    barHeightMm: 10,
    sheet: { columns: 3, rows: 8, pageWidthMm: 210, pageHeightMm: 297 },
  },
};

export const LABEL_SIZE_KEYS = Object.keys(LABEL_SIZES) as LabelSize[];

export const DEFAULT_LABEL_SETTINGS: LabelSettings = {
  label_size: "50x25",
  label_fields: { store_name: false, product_name: true, options: true, price: false, mrp: true, sku: false },
  label_store_name: null,
};

export const LABEL_FIELD_NAMES: { key: keyof LabelFields; name: string }[] = [
  { key: "store_name", name: "Store name" },
  { key: "product_name", name: "Product name (short name when set)" },
  { key: "options", name: "Option values" },
  { key: "price", name: "Price with GST" },
  { key: "mrp", name: "MRP (\"MRP ₹X incl. of all taxes\")" },
  { key: "sku", name: "SKU" },
];

/** Who may read GET settings/labels: the server also accepts products.view, so the Print labels window works for stock staff. */
export const LABEL_READ_PERMISSIONS = ["settings.view", "products.view"];

export const STORE_NAME_MAX = 40;

/** Fills anything the server left out with the defaults. */
export function withLabelDefaults(settings?: Partial<LabelSettings> | null): LabelSettings {
  const size = settings?.label_size;
  return {
    label_size: size && size in LABEL_SIZES ? size : DEFAULT_LABEL_SETTINGS.label_size,
    label_fields: { ...DEFAULT_LABEL_SETTINGS.label_fields, ...(settings?.label_fields ?? {}) },
    label_store_name: settings?.label_store_name ?? null,
  };
}

export interface LabelInput {
  name: string;
  shortName?: string | null;
  /** e.g. "Brass / 50 mm"; blank for a product without options */
  optionText?: string | null;
  sku?: string | null;
  /** Price and MRP the customer pays (with GST); null when not set */
  price: number | null;
  mrp: number | null;
}

/** The text lines of one label; null = not printed. The barcode is always printed. */
export interface LabelLines {
  storeName: string | null;
  name: string | null;
  options: string | null;
  price: string | null;
  mrp: string | null;
  sku: string | null;
}

const text = (value?: string | null) => {
  const t = (value ?? "").trim();
  return t || null;
};

export function labelLines(
  input: LabelInput,
  fields: LabelFields,
  storeName: string | null,
  money: (amount: number) => string
): LabelLines {
  const hasAmount = (n: number | null) => n !== null && Number.isFinite(n);
  return {
    storeName: fields.store_name ? text(storeName) : null,
    name: fields.product_name ? text(input.shortName) ?? text(input.name) : null,
    options: fields.options ? text(input.optionText) : null,
    price: fields.price && hasAmount(input.price) ? money(input.price as number) : null,
    mrp: fields.mrp && hasAmount(input.mrp) ? `MRP ${money(input.mrp as number)} incl. of all taxes` : null,
    sku: fields.sku ? text(input.sku) : null,
  };
}

/** Most labels of one variant in one print. */
export const MAX_COPIES = 500;

/** Copies as typed → a whole number from 0 to MAX_COPIES. */
export function clampCopies(value: string): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, MAX_COPIES);
}

export function expandLabels<T>(rows: { item: T; copies: number }[]): T[] {
  const out: T[] = [];
  for (const row of rows) for (let i = 0; i < row.copies; i++) out.push(row.item);
  return out;
}

export function chunk<T>(items: T[], size: number): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}

/** The @page rule for a print: the label itself for rolls, A4 for the sheet. */
export function pageCss(size: LabelSize): string {
  const info = LABEL_SIZES[size];
  return info.sheet
    ? "@page { size: A4; margin: 0; }"
    : `@page { size: ${info.widthMm}mm ${info.heightMm}mm; margin: 0; }`;
}
