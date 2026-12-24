"use client";

import React, { useState } from "react";
import { usePermissions } from "@/context/AuthContext";
import { useReorderSpecFields, useSpecFields, useUpdateSpecField } from "@/hooks/useSpecFields";
import type { SpecCatalogue } from "@/services/specFields.service";
import { MAX_CUSTOM_FIELDS } from "@/utils/specFields";
import AddFieldDialog from "./AddFieldDialog";
import DeleteFieldDialog from "./DeleteFieldDialog";
import EditFieldDialog, { type EditFocus } from "./EditFieldDialog";
import FieldList from "./FieldList";
import FieldPanel from "./FieldPanel";
import GroupRenameDialog from "./GroupRenameDialog";
import { primaryButton } from "./dialogParts";

type Dialog =
  | { type: "add" }
  | { type: "edit"; key: string; focus: EditFocus }
  | { type: "delete"; key: string }
  | { type: "group"; name: string }
  | null;

/**
 * Settings -> Product specifications: every specification field under its group
 * (built-in and custom), the custom fields' actions (add, rename, move, units,
 * hide / show, reorder, delete, rename group) and the pick list of a list field.
 */
export default function ProductSpecsSettings() {
  const { can } = usePermissions();
  const canEdit = can("settings.edit");
  const canAdd = can(["products.create", "products.edit", "settings.edit"]);
  const { data, isLoading, isError } = useSpecFields(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const { mutate: reorder, isPending: reordering } = useReorderSpecFields();
  const { mutate: updateField, isPending: updating } = useUpdateSpecField();
  const busy = reordering || updating;

  if (isLoading) return <p className="text-sm text-gray-500">Loading...</p>;
  if (isError || !data || data.fields.length === 0) {
    return <p className="text-sm text-error-500">Couldn&apos;t load the fields. Reload the page.</p>;
  }

  const catalogue: SpecCatalogue = data;
  const field = catalogue.fields.find((f) => f.key === selected) ?? catalogue.fields[0];
  const fieldOf = (key: string) => catalogue.fields.find((f) => f.key === key);
  const customCount = catalogue.fields.filter((f) => !f.builtin).length;
  const atCap = customCount >= MAX_CUSTOM_FIELDS;
  const editing = dialog?.type === "edit" ? fieldOf(dialog.key) : undefined;
  const deleting = dialog?.type === "delete" ? fieldOf(dialog.key) : undefined;
  const close = () => setDialog(null);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[20rem_1fr]">
      <nav aria-label="Specification fields" className="space-y-3">
        {canEdit && (
          <div className="px-3">
            <button
              type="button"
              className={`${primaryButton} w-full`}
              disabled={atCap}
              onClick={() => setDialog({ type: "add" })}
            >
              + Add field
            </button>
            <p className="mt-1 text-xs text-gray-500">
              {atCap
                ? `You have ${MAX_CUSTOM_FIELDS} custom fields; delete one you don't use to add another.`
                : `${customCount} of ${MAX_CUSTOM_FIELDS} custom fields used.`}
            </p>
          </div>
        )}
        <FieldList
          fields={catalogue.fields}
          groups={catalogue.groups}
          selectedKey={field.key}
          canEdit={canEdit}
          busy={busy}
          onSelect={setSelected}
          onReorder={(keys) => reorder(keys)}
          onRenameGroup={(name) => setDialog({ type: "group", name })}
        />
      </nav>

      <FieldPanel
        field={field}
        canEdit={canEdit}
        canAdd={canAdd}
        busy={busy}
        onEdit={(focus) => setDialog({ type: "edit", key: field.key, focus })}
        onToggleHidden={() => updateField({ fieldKey: field.key, data: { is_active: !field.is_active } })}
        onDelete={() => setDialog({ type: "delete", key: field.key })}
      />

      {dialog?.type === "add" && (
        <AddFieldDialog catalogue={catalogue} onClose={close} onAdded={(added) => setSelected(added.key)} />
      )}
      {editing && dialog?.type === "edit" && (
        <EditFieldDialog field={editing} catalogue={catalogue} focus={dialog.focus} onClose={close} />
      )}
      {deleting && (
        <DeleteFieldDialog field={deleting} onClose={close} onDeleted={() => setSelected(null)} />
      )}
      {dialog?.type === "group" && (
        <GroupRenameDialog from={dialog.name} groups={catalogue.groups} onClose={close} />
      )}
    </div>
  );
}
