import { useMemo } from "react";
import Link from "next/link";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Select from "@/components/form/Select";
import Can from "@/components/auth/Can";
import { usePermissions } from "@/context/AuthContext";
import { useGstRates, useTaxSettings } from "@/hooks/useTaxSettings";
import { gstOnPrice, priceWithGst } from "@/utils/margin";
import { priceLabels } from "@/utils/priceLabels";
import { DISCOUNT_KEYS } from "@/utils/productRules";
import { buildCostRateOptions, percent, rupees } from "@/utils/productFormat";
import type { Product, ProductVariant } from "@/services/product.service";
import BarcodeView from "../../barcode/BarcodeView";
import { formatQuantity, isLooseUnit, shortUnit } from "@/utils/quantity";
import FieldError from "../fields/FieldError";
import UnitSuffix from "../fields/UnitSuffix";
import MarginReadout from "../fields/MarginReadout";
import WithGstLine, { NetPurchaseLine, OffMrpLine } from "../fields/WithGstLine";
import type { TabProps } from "./types";

/** Settings, rates and HSN codes are readable with settings.view or products.edit (P7). */
export const TAX_READ_PERMISSIONS = ["settings.view", "products.edit"];

export default function PricingTab({
  form,
  set,
  errors,
  hasPricing,
  isCreate,
  baseline,
  defaultVariant,
  rateHint,
}: TabProps & {
  hasPricing: boolean;
  isCreate: boolean;
  baseline?: Product;
  defaultVariant?: ProductVariant;
  /** "Rate filled from HSN 7214" after an HSN autofill */
  rateHint?: string | null;
}) {
  const { can } = usePermissions();
  // Loose units (metre, kg, ...) take up to 3 decimals in stock and reorder level.
  const loose = isLooseUnit(form.unit_of_measure);
  const unitShort = shortUnit(form.unit_of_measure);
  const canReadTax = can(TAX_READ_PERMISSIONS);
  const { data: settings } = useTaxSettings({ enabled: canReadTax });
  const { data: rates } = useGstRates({ enabled: canReadTax });

  // Active rates, plus the chosen rate when it is no longer active (an older product).
  const rateOptions = useMemo(() => {
    const options = (rates ?? [])
      .filter((r) => r.is_active)
      .sort((a, b) => Number(a.rate) - Number(b.rate))
      .map((r) => ({ value: String(Number(r.rate)), label: r.label || percent(r.rate) }));
    if (form.gst_rate && !options.some((o) => o.value === form.gst_rate)) {
      const rate = percent(Number(form.gst_rate));
      // Until the list loads (or without access to it) the rate can't be called inactive.
      options.push({ value: form.gst_rate, label: rates ? `${rate} (inactive)` : rate });
    }
    if (isCreate) options.unshift({ value: "", label: "From the HSN code, else the store default" });
    return options;
  }, [rates, form.gst_rate, isCreate]);

  // Blank on create: the server will use the HSN rate or the default; show the default meanwhile.
  const effectiveRate = form.gst_rate || (settings ? String(settings.default_gst_rate) : "");
  const includeGst = settings?.prices_include_gst ?? false;
  const labels = priceLabels(includeGst);

  // Purchase GST rate: "Same as product" plus the active rates (and a saved inactive one).
  const costRateOptions = useMemo(
    () => buildCostRateOptions(rates, form.cost_gst_rate, effectiveRate),
    [rates, form.cost_gst_rate, effectiveRate]
  );
  // The purchase side uses the purchase GST rate, else the product's.
  const purchaseRate = form.cost_gst_rate || effectiveRate;
  const discounts = DISCOUNT_KEYS.map((key) => form[key]) as [string, string, string];
  const discountLabels = { company_discount: labels.company, cd_discount: labels.cd, quarterly_discount: labels.quarterly };
  // The picture always shows the saved barcode, so a download matches what is stored.
  const savedBarcode = defaultVariant?.barcode?.trim() ?? "";
  const gst = settings && form.price.trim() !== "" && !errors.price ? gstOnPrice(form.price, effectiveRate, includeGst) : null;

  return (
    <>
      {!hasPricing && (
        <p className="mb-6 rounded-lg bg-blue-50 p-3 text-sm text-blue-700 dark:bg-blue-900/20 dark:text-blue-300">
          This product has options. Price, stock, barcode and GTIN are set on each variant below.
        </p>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {hasPricing && (
          <>
            <div>
              <Label htmlFor="price">{labels.price}</Label>
              <Input
                id="price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                error={!!errors.price}
                onChange={(e) => set("price", e.target.value)}
                placeholder="0.00"
              />
              <FieldError error={errors.price} />
              {gst !== null && (
                <p className="mt-1 text-xs tabular-nums text-gray-500 dark:text-gray-400">
                  {includeGst
                    ? `Customer pays ${rupees(Number(form.price))}, including GST ${rupees(gst)}`
                    : `Customer pays ${rupees(priceWithGst(form.price, effectiveRate, false) ?? 0)} (${rupees(
                        Number(form.price)
                      )} plus GST ${rupees(gst)})`}
                </p>
              )}
              <OffMrpLine price={form.price} mrp={form.original_price} hidden={!!errors.price || !!errors.original_price} />
            </div>
            <div>
              <Label htmlFor="original_price">{labels.mrp}</Label>
              <Input
                id="original_price"
                type="number"
                min="0"
                step="0.01"
                value={form.original_price}
                error={!!errors.original_price}
                onChange={(e) => set("original_price", e.target.value)}
                placeholder="Leave empty if there is no MRP"
              />
              <FieldError error={errors.original_price} />
              {settings && (
                <WithGstLine amount={form.original_price} rate={effectiveRate} typedIncludingGst={includeGst} hidden={!!errors.original_price} />
              )}
            </div>
            <div>
              <Label htmlFor="min_selling_price">{labels.min}</Label>
              <Input
                id="min_selling_price"
                type="number"
                min="0"
                step="0.01"
                value={form.min_selling_price}
                error={!!errors.min_selling_price}
                onChange={(e) => set("min_selling_price", e.target.value)}
                placeholder="Optional"
              />
              <FieldError error={errors.min_selling_price} />
              {settings && (
                <WithGstLine amount={form.min_selling_price} rate={effectiveRate} typedIncludingGst={includeGst} hidden={!!errors.min_selling_price} />
              )}
            </div>
            <div>
              <Label htmlFor="b2b_price">{labels.b2b}</Label>
              <Input
                id="b2b_price"
                type="number"
                min="0"
                step="0.01"
                value={form.b2b_price}
                error={!!errors.b2b_price}
                onChange={(e) => set("b2b_price", e.target.value)}
                placeholder="Optional"
              />
              <FieldError error={errors.b2b_price} />
              {settings && (
                <WithGstLine amount={form.b2b_price} rate={effectiveRate} typedIncludingGst={includeGst} hidden={!!errors.b2b_price} />
              )}
              <OffMrpLine price={form.b2b_price} mrp={form.original_price} hidden={!!errors.b2b_price || !!errors.original_price} />
            </div>
            <div>
              <Label htmlFor="stock_quantity">{isCreate ? "Initial Stock" : "Current Stock"}</Label>
              {isCreate ? (
                <>
                  <UnitSuffix unit={unitShort}>
                    <Input
                      id="stock_quantity"
                      type={loose ? "text" : "number"}
                      inputMode={loose ? "decimal" : undefined}
                      min={loose ? undefined : "0"}
                      value={form.stock_quantity}
                      error={!!errors.stock_quantity}
                      onChange={(e) => set("stock_quantity", e.target.value)}
                      placeholder="0"
                    />
                  </UnitSuffix>
                  <FieldError error={errors.stock_quantity} />
                  <p className="mt-1 text-xs text-gray-500">Recorded in stock history as &quot;Initial stock&quot;.</p>
                </>
              ) : (
                <>
                  <Input
                    id="stock_quantity"
                    value={formatQuantity(defaultVariant?.stock_quantity ?? baseline?.stock_quantity ?? 0, baseline?.unit_of_measure)}
                    disabled
                  />
                  <Link href="/inventory" className="mt-1 inline-block text-xs text-brand-500 hover:underline">
                    Change in Inventory
                  </Link>
                </>
              )}
            </div>
          </>
        )}
        <div>
          <Label htmlFor="gst_rate">Selling GST rate</Label>
          <Select
            id="gst_rate"
            options={rateOptions}
            value={form.gst_rate}
            onChange={(val) => set("gst_rate", val)}
            placeholder={canReadTax ? "Choose a rate" : "Not available"}
          />
          <FieldError error={errors.gst_rate} />
          {rateHint && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{rateHint}</p>}
          {!hasPricing && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Every variant uses this rate.</p>}
        </div>
        {hasPricing && (
          <Can permission="products.view_cost">
            <div>
              <Label htmlFor="cost_price">{labels.cost}</Label>
              <Input
                id="cost_price"
                type="number"
                min="0"
                step="0.01"
                value={form.cost_price}
                error={!!errors.cost_price}
                onChange={(e) => set("cost_price", e.target.value)}
                placeholder="Optional"
              />
              <FieldError error={errors.cost_price} />
              {settings && (
                <WithGstLine amount={form.cost_price} rate={purchaseRate} typedIncludingGst={false} hidden={!!errors.cost_price} />
              )}
              {settings && !errors.price && !errors.cost_price && DISCOUNT_KEYS.every((key) => !errors[key]) && (
                <MarginReadout
                  price={form.price}
                  cost={form.cost_price}
                  gstRate={effectiveRate}
                  costGstRate={form.cost_gst_rate}
                  pricesIncludeGst={includeGst}
                  discounts={discounts}
                />
              )}
            </div>
            <div>
              <Label htmlFor="cost_gst_rate">Purchase GST rate</Label>
              <Select
                id="cost_gst_rate"
                options={costRateOptions}
                value={form.cost_gst_rate}
                onChange={(val) => set("cost_gst_rate", val)}
                placeholder="Same as product"
              />
            </div>
            {DISCOUNT_KEYS.map((key) => (
              <div key={key}>
                <Label htmlFor={key}>{discountLabels[key]}</Label>
                <Input
                  id={key}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form[key]}
                  error={!!errors[key]}
                  onChange={(e) => set(key, e.target.value)}
                  placeholder="0"
                />
                <FieldError error={errors[key]} />
              </div>
            ))}
            <div className="flex items-end">
              {settings && (
                <NetPurchaseLine cost={form.cost_price} discounts={discounts} rate={purchaseRate} hidden={!!errors.cost_price} />
              )}
            </div>
          </Can>
        )}
        <div>
          <Label htmlFor="low_stock_threshold">Low stock level (reorder level)</Label>
          <UnitSuffix unit={unitShort}>
            <Input
              id="low_stock_threshold"
              type={loose ? "text" : "number"}
              inputMode={loose ? "decimal" : undefined}
              min={loose ? undefined : "0"}
              value={form.low_stock_threshold}
              error={!!errors.low_stock_threshold}
              onChange={(e) => set("low_stock_threshold", e.target.value)}
              placeholder="10"
            />
          </UnitSuffix>
          <FieldError error={errors.low_stock_threshold} />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            Customers see &quot;Only N left&quot; when stock is at or below this number.
          </p>
        </div>
        {hasPricing && (
          <>
            <div>
              <Label htmlFor="barcode">Barcode</Label>
              <Input
                id="barcode"
                value={form.barcode}
                error={!!errors.barcode}
                onChange={(e) => set("barcode", e.target.value.toUpperCase())}
                placeholder={isCreate ? "Leave empty to get one" : "Store barcode"}
              />
              <FieldError error={errors.barcode} />
              {isCreate ? (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Leave empty and a barcode is made when you save.
                </p>
              ) : (
                savedBarcode && (
                  <div className="mt-2">
                    <BarcodeView
                      value={savedBarcode}
                      showDownload={baseline?.status === "active"}
                      fileName={defaultVariant?.sku}
                    />
                    {form.barcode.trim().toUpperCase() !== savedBarcode.toUpperCase() && (
                      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                        The picture shows the saved barcode until you save.
                      </p>
                    )}
                  </div>
                )
              )}
            </div>
            <div>
              <Label htmlFor="gtin">GTIN / EAN / UPC</Label>
              <Input
                id="gtin"
                inputMode="numeric"
                value={form.gtin}
                error={!!errors.gtin}
                onChange={(e) => set("gtin", e.target.value.replace(/\s/g, ""))}
                placeholder="8, 12, 13 or 14 digits"
              />
              <FieldError error={errors.gtin} />
            </div>
          </>
        )}
      </div>
    </>
  );
}
