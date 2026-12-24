"use client";

import React from "react";
import Label from "@/components/form/Label";
import { useSpecFields } from "@/hooks/useSpecFields";
import type { SpecField } from "@/services/specFields.service";
import { fieldsForProduct, groupFields } from "@/utils/specFields";
import type { HardwareEntry } from "../product-form/formState";
import type { FieldErrors } from "../product-form/validate";
import FieldError from "../product-form/fields/FieldError";
import { inputClass } from "../product-form/fields/styles";
import SpecValuePicker from "./SpecValuePicker";

interface HardwareSpecsProps {
  hardware: Record<string, HardwareEntry>;
  onChange: (hardware: Record<string, HardwareEntry>) => void;
  errors: FieldErrors;
  /** Fields the product's options use: shown as "Varies by option" */
  optionFields?: Set<string>;
  /** Fields the saved product has: a hidden one stays while its box is cleared */
  savedKeys?: readonly string[];
}

/**
 * Specification fields at the top of the Specifications tab, built-in and custom,
 * under the server's groups: pick lists (Material, Coating...), measurements
 * (number + one of the field's units) and counts. A field hidden in Settings shows
 * only on a product that has it, marked "Hidden in Settings". Empty fields are not saved.
 */
export default function HardwareSpecs({ hardware, onChange, errors, optionFields, savedKeys }: HardwareSpecsProps) {
  const { data, isLoading, isError } = useSpecFields();

  const entry = (key: string): HardwareEntry => hardware[key] ?? { value: "", unit: "" };
  const update = (key: string, next: HardwareEntry) => {
    const copy = { ...hardware };
    if (next.value.trim() === "") delete copy[key];
    else copy[key] = next;
    onChange(copy);
  };

  if (isLoading) return <p className="text-sm text-gray-500">Loading hardware fields...</p>;
  if (isError || !data) {
    return <p className="text-sm text-error-500">Couldn&apos;t load the hardware fields. Reload the page to try again.</p>;
  }

  const renderInput = (field: SpecField) => {
    const id = `hw-${field.key}`;
    if (optionFields?.has(field.key)) {
      return (
        <p className="flex h-11 items-center rounded-lg bg-gray-50 px-4 text-sm text-gray-500 dark:bg-white/[0.03] dark:text-gray-400">
          Varies by option
        </p>
      );
    }
    const current = entry(field.key);
    if (field.kind === "list") {
      return (
        <SpecValuePicker
          id={id}
          field={field}
          value={current.value}
          onChange={(value) => update(field.key, { value, unit: "" })}
        />
      );
    }
    if (field.kind === "count") {
      return (
        <input
          id={id}
          type="text"
          inputMode="numeric"
          value={current.value}
          placeholder="0"
          onChange={(e) => update(field.key, { value: e.target.value, unit: "" })}
          className={inputClass}
        />
      );
    }
    return (
      <div className="flex gap-2">
        <div className="min-w-0 flex-1">
          <input
            id={id}
            type="text"
            inputMode="decimal"
            value={current.value}
            placeholder="Amount"
            onChange={(e) =>
              update(field.key, { value: e.target.value, unit: current.unit || field.units[0] })
            }
            className={inputClass}
          />
        </div>
        <div className="w-24 shrink-0">
          <select
            aria-label={`${field.label} unit`}
            value={current.unit || field.units[0]}
            onChange={(e) => update(field.key, { value: current.value, unit: e.target.value })}
            className={inputClass}
          >
            {field.units.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
      </div>
    );
  };

  // Groups and fields in the server's order; a hidden field only when this product has it.
  const shown = fieldsForProduct(data.fields, [
    ...Object.keys(hardware),
    ...(savedKeys ?? []),
    ...(optionFields ?? []),
  ]);

  return (
    <div className="space-y-6">
      {groupFields(shown, data.groups).map(({ group, fields: inGroup }) => (
        <section key={group.name}>
          <h4 className="mb-3 text-sm font-semibold text-gray-800 dark:text-white/90">{group.name}</h4>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {inGroup.map((field) => (
              <div key={field.key}>
                <Label htmlFor={`hw-${field.key}`}>
                  {field.label}
                  {!field.is_active && (
                    <span className="ml-2 text-xs font-normal text-gray-500 dark:text-gray-400">Hidden in Settings</span>
                  )}
                </Label>
                {renderInput(field)}
                <FieldError error={errors[`hw-${field.key}`]} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
