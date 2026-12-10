"use client";

import React, { useState } from "react";
import { usePermissions } from "@/context/AuthContext";
import {
  useAddSpecValue,
  useReorderSpecValues,
  useSpecFields,
  useUpdateSpecValue,
} from "@/hooks/useSpecFields";
import type { SpecValue } from "@/services/specFields.service";
import { LIST_VALUE_MAX } from "@/utils/specFields";

const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const smallButton =
  "rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-gray-800";

/**
 * Settings -> Product specifications: the pick lists of the hardware list
 * fields. Measurements (length, weight...) are typed on the product, so
 * they have no list here.
 */
export default function ProductSpecsSettings() {
  const { can } = usePermissions();
  const canEdit = can("settings.edit");
  const canAdd = can(["products.create", "products.edit", "settings.edit"]);
  const { data: fields, isLoading, isError } = useSpecFields(true);
  const listFields = (fields ?? []).filter((f) => f.kind === "list");
  const [selected, setSelected] = useState<string>("material");
  const field = listFields.find((f) => f.key === selected) ?? listFields[0];

  const { mutate: addValue, isPending: adding } = useAddSpecValue();
  const { mutate: updateValue, isPending: updating } = useUpdateSpecValue();
  const { mutate: reorder, isPending: reordering } = useReorderSpecValues();
  const [newValue, setNewValue] = useState("");
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const busy = adding || updating || reordering;

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;
  if (isError || !field) return <p className="text-sm text-error-500">Couldn&apos;t load the lists. Reload the page.</p>;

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
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_1fr]">
      <nav aria-label="Lists" className="space-y-1">
        {listFields.map((f) => {
          const shown = (f.values ?? []).filter((v) => v.is_active).length;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => {
                setSelected(f.key);
                setEditing(null);
              }}
              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                f.key === field.key
                  ? "bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                  : "text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/[0.03]"
              }`}
            >
              <span>{f.label}</span>
              <span className="text-xs text-gray-400">{shown}</span>
            </button>
          );
        })}
        <p className="px-3 pt-3 text-xs text-gray-500">
          Measurements (length, diameter, weight...) are typed on each product as a number and a unit, so they
          have no list.
        </p>
      </nav>

      <section>
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{field.label}</h3>
        <p className="mb-4 text-sm text-gray-500">
          Values offered on the product form. Renaming a value changes it on every product that uses it. A hidden
          value is no longer offered; products that already use it keep it.
        </p>

        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
          {values.length === 0 && <li className="px-4 py-3 text-sm text-gray-500">No values yet.</li>}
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
              className="shrink-0 rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
            >
              + Add value
            </button>
          </div>
        )}
        {!canEdit && (
          <p className="mt-3 text-xs text-gray-500">You can view these lists. Renaming and hiding need Settings edit.</p>
        )}
      </section>
    </div>
  );
}
