"use client";

import React, { useMemo, useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { usePermissions } from "@/context/AuthContext";
import { useLabelSettings, useUpdateLabelSettings } from "@/hooks/useLabelSettings";
import type { LabelFields, LabelSettings, LabelSettingsUpdate, LabelSize } from "@/services/labels.service";
import { formatCurrency } from "@/utils/helpers/helperfn";
import LabelView, { labelBarcodeSrc } from "@/components/products/labels/LabelView";
import {
  LABEL_FIELD_NAMES,
  LABEL_SIZES,
  LABEL_SIZE_KEYS,
  STORE_NAME_MAX,
  labelLines,
} from "@/components/products/labels/labelLayout";
import { primaryBtn } from "../tax/styles";

/** A made-up product for the preview; the barcode is a valid internal EAN-13. */
const SAMPLE = {
  name: "Door Lock 4 Lever, Brass Finish",
  shortName: null,
  optionText: "Brass / 50 mm",
  sku: "RK-00012-1",
  price: 1180,
  mrp: 1416,
  barcode: "2000000000015",
};

export default function LabelSettingsForm() {
  const { data: settings, isLoading, error } = useLabelSettings();
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }
  if (error || !settings) {
    return <div className="py-12 text-center text-red-500">Failed to load label settings. Please try again.</div>;
  }
  // Remount after each save so the form resets to the saved values without effects.
  return <Form key={JSON.stringify(settings)} settings={settings} />;
}

function Form({ settings }: { settings: LabelSettings }) {
  const { can } = usePermissions();
  const canEdit = can("settings.edit");
  const { mutate: save, isPending } = useUpdateLabelSettings();

  const [size, setSize] = useState<LabelSize>(settings.label_size);
  const [fields, setFields] = useState<LabelFields>(settings.label_fields);
  const [storeName, setStoreName] = useState(settings.label_store_name ?? "");

  // Spaces collapsed like the server does, so the length check and "changed" match what it stores.
  const storeTrim = storeName.trim().replace(/\s+/g, " ");
  const storeError =
    storeTrim.length > STORE_NAME_MAX
      ? `At most ${STORE_NAME_MAX} characters`
      : fields.store_name && !storeTrim
      ? "Type the store name to print it"
      : undefined;

  const changes: LabelSettingsUpdate = {};
  if (size !== settings.label_size) changes.label_size = size;
  const changedFields = (Object.keys(fields) as (keyof LabelFields)[]).filter(
    (k) => fields[k] !== settings.label_fields[k]
  );
  if (changedFields.length) changes.label_fields = Object.fromEntries(changedFields.map((k) => [k, fields[k]]));
  if ((storeTrim || null) !== (settings.label_store_name ?? null)) changes.label_store_name = storeTrim || null;
  const dirty = Object.keys(changes).length > 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || storeError) return;
    save(changes);
  };

  const preview = useMemo(
    () => ({
      lines: labelLines(SAMPLE, fields, storeTrim || null, formatCurrency),
      barcodeSrc: labelBarcodeSrc(SAMPLE.barcode, size),
    }),
    [fields, storeTrim, size]
  );

  return (
    <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto]">
      <div className="max-w-2xl space-y-6">
        <fieldset disabled={!canEdit} className="space-y-6">
          <div>
            <p className="mb-2 text-sm font-medium text-gray-700 dark:text-gray-400">Label size</p>
            <div className="space-y-2">
              {LABEL_SIZE_KEYS.map((key) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="radio"
                    name="label-size"
                    value={key}
                    checked={size === key}
                    onChange={() => setSize(key)}
                    className="h-4 w-4 text-brand-500"
                  />
                  {LABEL_SIZES[key].name}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-400">Print on each label</p>
            <p className="mb-2 text-xs text-gray-500 dark:text-gray-400">The barcode is always printed.</p>
            <div className="space-y-2">
              {LABEL_FIELD_NAMES.map(({ key, name }) => (
                <label key={key} className="flex cursor-pointer items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    checked={fields[key]}
                    onChange={(e) => setFields((prev) => ({ ...prev, [key]: e.target.checked }))}
                    className="h-4 w-4 rounded text-brand-500"
                  />
                  {name}
                </label>
              ))}
            </div>
          </div>

          <div>
            <Label htmlFor="label-store-name">Store name</Label>
            <Input
              id="label-store-name"
              type="text"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              error={!!storeError}
              placeholder="Rerokart"
              className="max-w-sm"
            />
            {storeError ? (
              <p className="mt-1 text-xs text-error-500">{storeError}</p>
            ) : (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                Printed at the top of each label when &quot;Store name&quot; is ticked. At most {STORE_NAME_MAX} characters.
              </p>
            )}
          </div>
        </fieldset>

        {canEdit ? (
          <button type="submit" disabled={!dirty || isPending || !!storeError} className={primaryBtn}>
            {isPending ? "Saving..." : "Save settings"}
          </button>
        ) : (
          <p className="text-xs text-gray-500 dark:text-gray-400">You can view these settings but not change them.</p>
        )}
      </div>

      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">Preview</p>
        <div className="inline-block border border-dashed border-gray-300 dark:border-gray-600" style={{ zoom: 1.8 }}>
          <LabelView lines={preview.lines} barcodeSrc={preview.barcodeSrc} size={size} />
        </div>
        <p className="mt-2 max-w-[18rem] text-xs text-gray-500 dark:text-gray-400">
          A sample product. Prices on labels include GST.
        </p>
      </div>
    </form>
  );
}
