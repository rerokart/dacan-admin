"use client";

import React, { useState } from "react";
import { usePermissions } from "@/context/AuthContext";
import { useAddSpecValue } from "@/hooks/useSpecFields";
import type { SpecField } from "@/services/specFields.service";
import { LIST_VALUE_MAX } from "@/utils/specFields";
import { inputClass, smallButton } from "../product-form/fields/styles";

const ADD_NEW = "__add_new__";
/** Who may add a value from the product form (the server checks the same). */
const ADD_PERMISSIONS = ["products.create", "products.edit", "settings.edit"];

interface SpecValuePickerProps {
  field: SpecField;
  /** The chosen value ("" = none) */
  value: string;
  onChange: (value: string) => void;
  id?: string;
  disabled?: boolean;
  /** Values to leave out (already chosen elsewhere, e.g. an option's values) */
  exclude?: string[];
  /** Text of the empty choice; null hides it (an option's "add a value" picker) */
  placeholder?: string | null;
}

/**
 * A field's pick list as a select, with "+ Add new..." at the end for
 * roles that may add values. A hidden value the product already uses stays
 * selectable, marked "(hidden)".
 */
export default function SpecValuePicker({
  field,
  value,
  onChange,
  id,
  disabled = false,
  exclude = [],
  placeholder = "Not set",
}: SpecValuePickerProps) {
  const { can } = usePermissions();
  const canAdd = can(ADD_PERMISSIONS);
  const { mutate: addValue, isPending } = useAddSpecValue();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  const skip = new Set(exclude.map((e) => e.toLowerCase()));
  const values = (field.values ?? []).filter((v) => !skip.has(v.value.toLowerCase()));
  const known = values.some((v) => v.value.toLowerCase() === value.toLowerCase());

  const save = () => {
    const text = draft.trim().replace(/\s+/g, " ");
    if (!text) return;
    addValue(
      { fieldKey: field.key, value: text },
      {
        onSuccess: ({ value: row }) => {
          onChange(row.value);
          setAdding(false);
          setDraft("");
        },
      }
    );
  };

  if (adding) {
    return (
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          autoFocus
          value={draft}
          maxLength={LIST_VALUE_MAX}
          placeholder={`New ${field.label.toLowerCase()}`}
          aria-label={`New ${field.label} value`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              save();
            }
            if (e.key === "Escape") setAdding(false);
          }}
          className={inputClass}
        />
        <button type="button" className={smallButton} onClick={save} disabled={isPending || !draft.trim()}>
          {isPending ? "Saving..." : "Save"}
        </button>
        <button type="button" className={smallButton} onClick={() => setAdding(false)} disabled={isPending}>
          Cancel
        </button>
      </div>
    );
  }

  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        if (e.target.value === ADD_NEW) {
          setDraft("");
          setAdding(true);
          return;
        }
        onChange(e.target.value);
      }}
      className={inputClass}
    >
      {placeholder !== null && <option value="">{placeholder}</option>}
      {placeholder === null && <option value="">Choose a value</option>}
      {values.map((v) => (
        <option key={v.id} value={v.value}>
          {v.value}
        </option>
      ))}
      {value && !known && (
        <option value={value}>
          {value} (hidden)
        </option>
      )}
      {canAdd && <option value={ADD_NEW}>+ Add new…</option>}
    </select>
  );
}
