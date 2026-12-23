import {
  B2B_PRICE_MESSAGE,
  BARCODE_PATTERN,
  DISCOUNT_KEYS,
  SKU_PATTERN,
  b2bPriceProblem,
  discountProblem,
  isValidGtin,
  priceProblems,
} from "@/utils/productRules";
import { num, numText } from "@/utils/productFormat";
import { checkQuantity, quantityField } from "@/utils/quantity";
import type { CreateVariantRequest, ProductOption, ProductVariant } from "@/services/product.service";

// Form model for the variant modal: initial state, client checks and the request body.

export interface FormState {
  values: Record<string, string>; // option id -> value id
  sku: string;
  barcode: string;
  gtin: string;
  price: string;
  /** MRP */
  original_price: string;
  min_selling_price: string;
  /** Only sent for admins with products.view_cost */
  cost_price: string;
  /** Purchase GST rate; "" = same as the product. Only sent for admins with products.view_cost */
  cost_gst_rate: string;
  b2b_price: string;
  /** Supplier discounts in percent; only sent for admins with products.view_cost */
  company_discount: string;
  cd_discount: string;
  quarterly_discount: string;
  /** Blank = use the product's level */
  reorder_level: string;
  stock_quantity: string;
  is_active: boolean;
}

// Unlike productFormat.toText, this also upper-cases (barcodes).
const text = (s: string): string | null => (s.trim() === "" ? null : s.trim().toUpperCase());
/** Reorder level and add-time stock: blank or 0 are fine; up to 3 decimals for a loose unit, whole otherwise. */
const quantityProblem = (s: string, unit: string): string | undefined => {
  if (s.trim() === "") return undefined;
  const checked = checkQuantity(s, unit, { allowZero: true });
  return "error" in checked ? checked.error : undefined;
};

export const combinationKey = (valueIds: string[]) => [...valueIds].sort().join(",");

export const toFormState = (variant: ProductVariant | null): FormState => ({
  values: Object.fromEntries((variant?.option_values ?? []).map((v) => [v.option_id, v.value_id])),
  sku: variant?.sku ?? "",
  barcode: variant?.barcode ?? "",
  gtin: variant?.gtin ?? "",
  price: numText(variant?.price),
  original_price: numText(variant?.original_price),
  min_selling_price: numText(variant?.min_selling_price),
  cost_price: numText(variant?.cost_price),
  cost_gst_rate: variant?.cost_gst_rate == null ? "" : String(Number(variant.cost_gst_rate)),
  b2b_price: numText(variant?.b2b_price),
  company_discount: numText(variant?.company_discount),
  cd_discount: numText(variant?.cd_discount),
  quarterly_discount: numText(variant?.quarterly_discount),
  reorder_level: quantityField(variant?.reorder_level),
  stock_quantity: "",
  is_active: variant?.is_active ?? true,
});

export type Errors = Partial<Record<string, string>>;

export const validate = (
  state: FormState,
  options: ProductOption[],
  isEdit: boolean,
  taken: Set<string>,
  baselineSku = "",
  /** The saved variant's form state (edit) */
  saved?: FormState,
  /** The product's unit of measure: loose units (metre, kg, ...) take up to 3 decimals */
  unit = "piece"
): Errors => {
  const errors: Errors = {};
  if (!isEdit) {
    const chosen = options.map((o) => state.values[o.id]).filter(Boolean);
    if (chosen.length !== options.length) errors.values = "Choose one value for each option";
    else if (taken.has(combinationKey(chosen))) errors.values = "This combination already exists";
  }
  const sku = state.sku.trim().toUpperCase();
  // Format is only checked when the SKU changed, so a legacy SKU never blocks other edits.
  const skuBefore = baselineSku.trim().toUpperCase();
  if (isEdit && !sku && skuBefore) errors.sku = "SKU can't be empty";
  else if (sku && sku !== skuBefore && !SKU_PATTERN.test(sku)) errors.sku = "3-50 characters: A-Z, 0-9 and hyphens";
  // Like the server: a saved barcode can be changed but not cleared.
  if (isEdit && !state.barcode.trim() && saved?.barcode.trim()) {
    errors.barcode = "Every variant needs a barcode";
  } else if (state.barcode.trim() && !BARCODE_PATTERN.test(state.barcode.trim().toUpperCase())) {
    errors.barcode = "4-48 characters: A-Z, 0-9 and hyphens";
  }
  if (state.gtin.trim() && !isValidGtin(state.gtin.trim())) {
    errors.gtin = "8, 12, 13 or 14 digits with a valid check digit";
  }
  if (state.price.trim() === "" || Number.isNaN(Number(state.price)) || Number(state.price) < 0) {
    errors.price = "Enter a price of 0 or more";
  }
  for (const key of ["original_price", "min_selling_price", "b2b_price", "cost_price"] as const) {
    const bad = Number.isNaN(Number(state[key])) || Number(state[key]) < 0 || (key === "b2b_price" && Number(state[key]) === 0);
    if (state[key].trim() !== "" && bad) {
      errors[key] = key === "b2b_price" ? B2B_PRICE_MESSAGE : "Enter a price of 0 or more";
    }
  }
  // Price rules (as on the server): on edit only when one of the three changed,
  // so an older variant that breaks them can still get other edits.
  const pricesChanged =
    !isEdit ||
    !saved ||
    (["price", "original_price", "min_selling_price"] as const).some((k) => num(state[k]) !== num(saved[k]));
  if (!errors.price && !errors.original_price && !errors.min_selling_price && pricesChanged) {
    for (const p of priceProblems(num(state.price), num(state.original_price), num(state.min_selling_price))) {
      if (!errors[p.field]) errors[p.field] = p.message;
    }
  }
  // B2B rules, like the server: only when the B2B price or the MRP changed.
  if (!errors.b2b_price && !errors.original_price) {
    const b2b = num(state.b2b_price);
    const mrp = num(state.original_price);
    const b2bChanged = !isEdit || !saved || b2b !== num(saved.b2b_price) || mrp !== num(saved.original_price);
    const problem = b2bChanged ? b2bPriceProblem(b2b, mrp) : null;
    if (problem) errors.b2b_price = problem;
  }
  for (const key of DISCOUNT_KEYS) {
    const problem = discountProblem(state[key]);
    if (problem) errors[key] = problem;
  }
  const reorder = quantityProblem(state.reorder_level, unit);
  if (reorder) errors.reorder_level = reorder;
  const stock = isEdit ? undefined : quantityProblem(state.stock_quantity, unit);
  if (stock) errors.stock_quantity = stock;
  return errors;
};

export const toRequest = (
  state: FormState,
  options: ProductOption[],
  isEdit: boolean,
  baselineSku = "",
  /** Without products.view_cost the cost_price, cost_gst_rate and discount keys must never be sent (403). */
  withCost = false
): CreateVariantRequest => {
  const data: CreateVariantRequest = {
    price: Number(state.price),
    original_price: num(state.original_price),
    min_selling_price: num(state.min_selling_price),
    barcode: text(state.barcode),
    gtin: state.gtin.trim() || null,
    is_active: state.is_active,
  };
  if (withCost) {
    data.cost_price = num(state.cost_price);
    data.cost_gst_rate = num(state.cost_gst_rate);
    for (const key of DISCOUNT_KEYS) data[key] = num(state[key]);
  }
  // On add a blank reorder level is left out; on edit a blank one goes back to the product's level.
  if (isEdit || num(state.reorder_level) !== null) data.reorder_level = num(state.reorder_level);
  // On add a blank B2B price is simply left out; on edit a blank one clears it.
  if (isEdit || num(state.b2b_price) !== null) data.b2b_price = num(state.b2b_price);
  // Pack size, weight and package sizes are no longer on the form: never sent, saved values stay.
  const sku = state.sku.trim().toUpperCase();
  if (sku && !(isEdit && sku === (baselineSku ?? "").trim().toUpperCase())) data.sku = sku;
  if (!isEdit) {
    data.option_value_ids = options.map((o) => state.values[o.id]);
    data.stock_quantity = num(state.stock_quantity) ?? 0;
  }
  return data;
};
