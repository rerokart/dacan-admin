"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import { Modal } from "@/components/ui/modal";
import { usePermissions } from "@/context/AuthContext";
import { useTaxSettings } from "@/hooks/useTaxSettings";
import { useLabelSettings } from "@/hooks/useLabelSettings";
import { TAX_READ_PERMISSIONS } from "@/components/products/product-form/tabs/PricingTab";
import { formatCurrency } from "@/utils/helpers/helperfn";
import { priceWithGst } from "@/utils/margin";
import type { Product, ProductVariant } from "@/services/product.service";
import { primaryBtn, secondaryBtn } from "@/components/settings/tax/styles";
import LabelView, { labelBarcodeSrc } from "./LabelView";
import LabelPrintSheet, { type PrintLabel } from "./LabelPrintSheet";
import {
  DEFAULT_LABEL_SETTINGS,
  LABEL_READ_PERMISSIONS,
  LABEL_SIZES,
  MAX_COPIES,
  clampCopies,
  expandLabels,
  labelLines,
} from "./labelLayout";

interface PrintLabelsModalProps {
  product: Product;
  onClose: () => void;
}

/** The variants a label can be printed for: the default one of a simple product, else the option variants. */
export function labelVariants(product: Product): ProductVariant[] {
  const all = product.variants ?? [];
  return product.default_variant_id
    ? all.filter((v) => v.id === product.default_variant_id)
    : all.filter((v) => !v.is_default);
}

/** "Brass / 50 mm", in the product's option order. */
function optionText(product: Product, variant: ProductVariant): string {
  const values = variant.option_values ?? [];
  const order = new Map((product.options ?? []).map((o) => [o.id, o.position]));
  return [...values]
    .sort((a, b) => (order.get(a.option_id) ?? 0) - (order.get(b.option_id) ?? 0))
    .map((ov) => ov.value)
    .join(" / ");
}

const cell = "px-3 py-2 text-sm text-gray-700 dark:text-gray-300";

export default function PrintLabelsModal({ product, onClose }: PrintLabelsModalProps) {
  const { can } = usePermissions();
  const canReadLabels = can(LABEL_READ_PERMISSIONS);
  const { data: savedSettings, isLoading: loadingSettings } = useLabelSettings({ enabled: canReadLabels });
  const { data: tax } = useTaxSettings({ enabled: can(TAX_READ_PERMISSIONS) });
  const settings = canReadLabels ? savedSettings : DEFAULT_LABEL_SETTINGS;
  const size = settings?.label_size ?? DEFAULT_LABEL_SETTINGS.label_size;

  const variants = useMemo(() => labelVariants(product), [product]);
  // Copies as typed, per variant id: active variants with a barcode start at 1.
  const [copies, setCopies] = useState<Record<string, string>>(() =>
    Object.fromEntries(variants.map((v) => [v.id, v.is_active && v.barcode ? "1" : "0"]))
  );
  const [printing, setPrinting] = useState<PrintLabel[] | null>(null);

  // Prices on labels are what the customer pays (with GST); unknown until the tax settings load.
  const includeGst = tax?.prices_include_gst;
  const priceKnown = includeGst !== undefined && includeGst !== null;
  const withGst = useCallback(
    (amount?: number | null) =>
      amount === null || amount === undefined || !priceKnown
        ? null
        : priceWithGst(amount, product.gst_rate ?? 0, !!includeGst),
    [priceKnown, includeGst, product.gst_rate]
  );

  const labels = useMemo(() => {
    if (!settings) return new Map<string, PrintLabel>();
    return new Map(
      variants.map((v) => [
        v.id,
        {
          lines: labelLines(
            {
              name: product.name,
              shortName: product.short_name,
              optionText: product.default_variant_id ? "" : optionText(product, v),
              sku: v.sku,
              price: withGst(v.price),
              mrp: withGst(v.original_price),
            },
            settings.label_fields,
            settings.label_store_name,
            formatCurrency
          ),
          barcodeSrc: labelBarcodeSrc(v.barcode, size),
        },
      ])
    );
  }, [settings, variants, product, withGst, size]);

  const rows = variants.map((v) => ({ variant: v, count: v.barcode ? clampCopies(copies[v.id] ?? "0") : 0 }));
  const total = rows.reduce((n, r) => n + r.count, 0);
  const firstChosen = rows.find((r) => r.count > 0)?.variant ?? variants.find((v) => v.barcode);
  const preview = firstChosen ? labels.get(firstChosen.id) : undefined;
  const fieldsWithPrice = settings && (settings.label_fields.price || settings.label_fields.mrp);

  const handlePrint = () => {
    if (total === 0) return;
    setPrinting(
      expandLabels(
        rows.filter((r) => r.count > 0).map((r) => ({ item: labels.get(r.variant.id) as PrintLabel, copies: r.count }))
      )
    );
  };
  const handlePrinted = useCallback(() => setPrinting(null), []);

  return (
    <Modal isOpen onClose={onClose} className="max-w-[760px] p-6 lg:p-8">
      <h4 className="mb-1 text-lg font-semibold text-gray-800 dark:text-white/90">Print labels</h4>
      <p className="mb-5 text-sm text-gray-500 dark:text-gray-400">
        {LABEL_SIZES[size].name}.{" "}
        {can("settings.view") ? (
          <Link href={ROUTES.SETTINGS_LABELS} className="text-brand-600 hover:underline dark:text-brand-400">
            Change the label size and fields
          </Link>
        ) : (
          canReadLabels ? "Label size and fields are set in Settings → Labels." : "Using the default label layout."
        )}
      </p>

      {canReadLabels && loadingSettings ? (
        <div className="flex justify-center py-10">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-[1fr_auto]">
          <div className="max-h-[50vh] overflow-y-auto rounded-xl border border-gray-200 dark:border-gray-800">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 text-left text-xs font-medium uppercase tracking-wide text-gray-500 dark:border-gray-700 dark:text-gray-400">
                  <th className="px-3 py-2">{product.default_variant_id ? "Product" : "Variant"}</th>
                  <th className="px-3 py-2">Barcode</th>
                  <th className="px-3 py-2 text-right">Labels</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ variant }) => (
                  <tr key={variant.id} className="border-b border-gray-100 last:border-0 dark:border-gray-800">
                    <td className={cell}>
                      <span className="font-medium text-gray-800 dark:text-white/90">
                        {product.default_variant_id ? product.name : optionText(product, variant) || variant.sku}
                      </span>
                      <span className="block font-mono text-xs text-gray-500">
                        {variant.sku}
                        {!variant.is_active && " · inactive"}
                      </span>
                    </td>
                    <td className={`${cell} font-mono text-xs`}>{variant.barcode || "No barcode"}</td>
                    <td className={`${cell} text-right`}>
                      <input
                        type="number"
                        min={0}
                        max={MAX_COPIES}
                        step={1}
                        inputMode="numeric"
                        aria-label={`Labels for ${variant.sku}`}
                        disabled={!variant.barcode}
                        value={copies[variant.id] ?? "0"}
                        onChange={(e) => setCopies((prev) => ({ ...prev, [variant.id]: e.target.value }))}
                        className="w-20 rounded-lg border border-gray-300 px-2 py-1.5 text-right text-sm disabled:opacity-50 dark:border-gray-700 dark:bg-gray-900 dark:text-white"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Preview</p>
            {preview ? (
              <div className="inline-block border border-dashed border-gray-300 dark:border-gray-600" style={{ zoom: 1.6 }}>
                <LabelView lines={preview.lines} barcodeSrc={preview.barcodeSrc} size={size} />
              </div>
            ) : (
              <p className="text-sm text-gray-500">No variant has a barcode yet.</p>
            )}
            {fieldsWithPrice && !priceKnown && (
              <p className="mt-2 max-w-[16rem] text-xs text-warning-600">
                Prices are left out: the store&apos;s tax settings could not be read.
              </p>
            )}
          </div>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
        <span className="mr-auto text-sm text-gray-500 dark:text-gray-400">
          {total} label{total === 1 ? "" : "s"}
        </span>
        <button type="button" onClick={onClose} className={secondaryBtn}>
          Close
        </button>
        <button type="button" onClick={handlePrint} disabled={total === 0 || !settings} className={primaryBtn}>
          Print
        </button>
      </div>

      {printing && <LabelPrintSheet labels={printing} size={size} onDone={handlePrinted} />}
    </Modal>
  );
}
