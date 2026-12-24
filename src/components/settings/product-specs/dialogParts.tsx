"use client";

import React from "react";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import type { SpecGroup, UnitFamily } from "@/services/specFields.service";
import { GROUP_MAX } from "@/utils/specFields";
import { NEW_GROUP } from "./fieldForm";

export const inputClass =
  "h-10 w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 text-sm text-gray-800 shadow-theme-xs placeholder:text-gray-400 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
export const smallButton =
  "rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-gray-800";
export const primaryButton =
  "rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50";
export const secondaryButton =
  "rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 disabled:opacity-50 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03]";

/** A dialog of this screen. Mount it only while open, so it starts fresh each time. */
export function DialogFrame({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal isOpen onClose={onClose} className="m-4 max-w-lg p-6 sm:p-8">
      <h3 className="mb-5 pr-12 text-lg font-semibold text-gray-800 dark:text-white/90">{title}</h3>
      {children}
    </Modal>
  );
}

export function Problem({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="mt-1 text-xs text-error-500">
      {text}
    </p>
  );
}

export function DialogButtons({
  onClose,
  busy,
  submitText,
  busyText,
}: {
  onClose: () => void;
  busy: boolean;
  submitText: string;
  busyText: string;
}) {
  return (
    <div className="flex justify-end gap-3 pt-2">
      <button type="button" onClick={onClose} className={secondaryButton}>
        Cancel
      </button>
      <button type="submit" disabled={busy} className={primaryButton}>
        {busy ? busyText : submitText}
      </button>
    </div>
  );
}

/** Group: an existing group, or "New group…" with a text box. */
export function GroupSelect({
  id,
  groups,
  group,
  newGroup,
  autoFocus,
  onChange,
}: {
  id: string;
  groups: readonly SpecGroup[];
  group: string;
  newGroup: string;
  autoFocus?: boolean;
  onChange: (next: { group: string; newGroup: string }) => void;
}) {
  return (
    <div>
      <Label htmlFor={id}>Group *</Label>
      <select
        id={id}
        value={group}
        autoFocus={autoFocus}
        onChange={(e) => onChange({ group: e.target.value, newGroup })}
        className={inputClass}
      >
        <option value="" disabled>
          Choose a group
        </option>
        {groups.map((g) => (
          <option key={g.name} value={g.name}>
            {g.name}
          </option>
        ))}
        <option value={NEW_GROUP}>New group…</option>
      </select>
      {group === NEW_GROUP && (
        <input
          type="text"
          aria-label="New group name"
          value={newGroup}
          maxLength={GROUP_MAX + 10}
          placeholder="e.g. Fasteners"
          autoFocus
          onChange={(e) => onChange({ group, newGroup: e.target.value })}
          className={`${inputClass} mt-2`}
        />
      )}
    </div>
  );
}

/** Unit checkboxes of one family, in its order. */
export function UnitChecks({
  family,
  ticked,
  autoFocus,
  onChange,
}: {
  family: UnitFamily;
  ticked: readonly string[];
  autoFocus?: boolean;
  onChange: (units: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-400">Units *</legend>
      <div className="flex flex-wrap gap-4">
        {family.units.map((unit, index) => (
          <label key={unit} className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              autoFocus={autoFocus && index === 0}
              checked={ticked.includes(unit)}
              onChange={(e) =>
                onChange(e.target.checked ? [...ticked, unit] : ticked.filter((u) => u !== unit))
              }
              className="h-4 w-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 dark:border-gray-700"
            />
            {unit}
          </label>
        ))}
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        The first ticked unit in this order is the default on the product form.
      </p>
    </fieldset>
  );
}
