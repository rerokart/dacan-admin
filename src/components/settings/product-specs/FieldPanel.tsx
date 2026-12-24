"use client";

import React from "react";
import type { SpecField } from "@/services/specFields.service";
import { smallButton } from "./dialogParts";
import type { EditFocus } from "./EditFieldDialog";
import { kindText } from "./fieldForm";
import ValuesPanel from "./ValuesPanel";

interface FieldPanelProps {
  field: SpecField;
  /** settings.edit */
  canEdit: boolean;
  /** products.create / products.edit / settings.edit: add a list value */
  canAdd: boolean;
  /** A field change is saving */
  busy: boolean;
  onEdit: (focus: EditFocus) => void;
  onToggleHidden: () => void;
  onDelete: () => void;
}

/** The selected field: its type and group, the actions of a custom field, and the pick list of a list field. */
export default function FieldPanel({ field, canEdit, canAdd, busy, onEdit, onToggleHidden, onDelete }: FieldPanelProps) {
  const actions = canEdit && !field.builtin;
  return (
    <section>
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-gray-800 dark:text-white/90">{field.label}</h3>
        {field.builtin && (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            Built-in
          </span>
        )}
        {!field.is_active && (
          <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            Hidden
          </span>
        )}
      </div>
      <p className="text-sm text-gray-500">
        {kindText(field)} · {field.group}
      </p>

      {actions && (
        <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label={`Change ${field.label}`}>
          <button type="button" className={smallButton} disabled={busy} onClick={() => onEdit("label")}>
            Rename
          </button>
          <button type="button" className={smallButton} disabled={busy} onClick={() => onEdit("group")}>
            Move to group
          </button>
          {field.kind === "measure" && (
            <button type="button" className={smallButton} disabled={busy} onClick={() => onEdit("units")}>
              Units
            </button>
          )}
          <button type="button" className={smallButton} disabled={busy} onClick={onToggleHidden}>
            {field.is_active ? "Hide" : "Show"}
          </button>
          <button
            type="button"
            className={`${smallButton} text-error-500 hover:text-error-600 dark:text-error-400`}
            disabled={busy}
            onClick={onDelete}
          >
            Delete
          </button>
        </div>
      )}

      <div className="mt-4 space-y-2 text-sm text-gray-500">
        {field.builtin && <p>Built-in fields can&apos;t be renamed, moved, hidden or deleted.</p>}
        {!field.is_active && (
          <p>
            Hidden: not offered on products that don&apos;t have it. Products that already have it keep it, and the
            app still shows it.
          </p>
        )}
        {field.kind === "measure" && (
          <p>Typed on each product as a number and a unit. The first unit is the default.</p>
        )}
        {field.kind === "count" && <p>Typed on each product as a whole number.</p>}
      </div>

      {field.kind === "list" && (
        <div className="mt-4">
          <ValuesPanel key={field.key} field={field} canEdit={canEdit} canAdd={canAdd} />
        </div>
      )}

      {!canEdit && (
        <p className="mt-3 text-xs text-gray-500">
          You can view these fields and lists. Adding, renaming and hiding need Settings edit.
        </p>
      )}
    </section>
  );
}
