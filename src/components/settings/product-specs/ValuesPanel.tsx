"use client";

import React, { useState } from "react";
import { useAddSpecValue, useReorderSpecValues, useUpdateSpecValue } from "@/hooks/useSpecFields";
import type { SpecField, SpecValue } from "@/services/specFields.service";
import { LIST_VALUE_MAX } from "@/utils/specFields";
import { inputClass, smallButton } from "./dialogParts";

interface ValuesPanelProps {
  /** A list field (built-in or custom). Key the panel by field.key so its state starts fresh. */
  field: SpecField;
  /** settings.edit: rename, hide / show, reorder */
  canEdit: boolean;
  /** products.create / products.edit / settings.edit: add a value */
  canAdd: boolean;
}

/** The pick list of one list field: values offered on the product form. */
export default function ValuesPanel({ field, canEdit, canAdd }: ValuesPanelProps) {
  const { mutate: addValue, isPending: adding } = useAddSpecValue();
  const { mutate: updateValue, isPending: updating } = useUpdateSpecValue();
  const { mutate: reorder, isPending: reordering } = useReorderSpecValues();
  const [newValue, setNewValue] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const busy = adding || updating || reordering;
  const values = field.values ?? [];

  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= values.length) return;
    const ids = values.map((v) => v.id);
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder({ fieldKey: field.key, ids });
  };

  const saveRename = (value: SpecValue) => {
    if (!editing) return;
    const text = editing.text.trim().replace(/\s+/g, " ");
    if (!text || text === value.value) {
      setEditing(null);
      return;
    }
    updateValue({ id: value.id, data: { value: text } }, { onSuccess: () => setEditing(null) });
  };

  const add = () => {
    const text = newValue.trim();
    if (!text) return;
    addValue({ fieldKey: field.key, value: text }, { onSuccess: () => setNewValue("") });
  };

  return (
    <div>
      <p className="mb-4 text-sm text-gray-500">
        Values offered on the product form. Renaming a value changes it on every product that uses it. A hidden
        value is no longer offered; products that already use it keep it.
      </p>

      <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
        {values.length === 0 && <li className="px-4 py-2.5 text-sm text-gray-500">No values yet.</li>}
        {values.map((value, index) => (
          <li key={value.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
            {canEdit && (
              <span className="flex">
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${value.value} up`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy || index === values.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${value.value} down`}
                >
                  ↓
                </button>
              </span>
            )}
            {editing?.id === value.id ? (
              <span className="flex flex-1 gap-2">
                <input
                  type="text"
                  autoFocus
                  aria-label={`New name for ${value.value}`}
                  value={editing.text}
                  maxLength={LIST_VALUE_MAX}
                  onChange={(e) => setEditing({ id: value.id, text: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveRename(value);
                    if (e.key === "Escape") setEditing(null);
                  }}
                  className={inputClass}
                />
                <button type="button" className={smallButton} disabled={busy} onClick={() => saveRename(value)}>
                  Save
                </button>
                <button type="button" className={smallButton} disabled={busy} onClick={() => setEditing(null)}>
                  Cancel
                </button>
              </span>
            ) : (
              <span
                className={`flex-1 text-sm ${
                  value.is_active ? "text-gray-800 dark:text-white/90" : "text-gray-400 line-through"
                }`}
              >
                {value.value}
                {!value.is_active && (
                  <span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 no-underline dark:bg-gray-800">
                    Hidden
                  </span>
                )}
              </span>
            )}
            {canEdit && editing?.id !== value.id && (
              <span className="flex gap-1">
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy}
                  onClick={() => setEditing({ id: value.id, text: value.value })}
                >
                  Rename
                </button>
                <button
                  type="button"
                  className={smallButton}
                  disabled={busy}
                  onClick={() => updateValue({ id: value.id, data: { is_active: !value.is_active } })}
                >
                  {value.is_active ? "Hide" : "Show"}
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>

      {canAdd && (
        <div className="mt-4 flex max-w-md gap-2">
          <input
            type="text"
            aria-label={`Add a ${field.label} value`}
            value={newValue}
            maxLength={LIST_VALUE_MAX}
            placeholder={`New ${field.label.toLowerCase()}`}
            onChange={(e) => setNewValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") add();
            }}
            className={inputClass}
          />
          <button
            type="button"
            onClick={add}
            disabled={busy || !newValue.trim()}
            className="shrink-0 rounded-lg bg-brand-500 min-h-8 px-3 py-1 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
          >
            + Add value
          </button>
        </div>
      )}
    </div>
  );
}
