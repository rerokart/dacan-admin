"use client";

import React, { useState } from "react";
import Label from "@/components/form/Label";
import { useUpdateSpecField } from "@/hooks/useSpecFields";
import type { SpecCatalogue, SpecField } from "@/services/specFields.service";
import { LABEL_MAX, labelProblem } from "@/utils/specFields";
import { DialogButtons, DialogFrame, GroupSelect, Problem, UnitChecks, inputClass } from "./dialogParts";
import { editFormOf, kindText, updateRequest, type FieldFormState } from "./fieldForm";

/** Which box takes the focus: Rename, Move to group or Units opened the dialog. */
export type EditFocus = "label" | "group" | "units";

interface EditFieldDialogProps {
  field: SpecField;
  catalogue: SpecCatalogue;
  focus: EditFocus;
  onClose: () => void;
}

/** Settings -> Product specifications: label, group and units of a custom field. Mount only while open. */
export default function EditFieldDialog({ field, catalogue, focus, onClose }: EditFieldDialogProps) {
  const [form, setForm] = useState<FieldFormState>(() => editFormOf(field));
  const [tried, setTried] = useState(false);
  const { mutate, isPending } = useUpdateSpecField();

  const set = (next: Partial<FieldFormState>) => setForm((f) => ({ ...f, ...next }));
  const result = updateRequest(field, form, catalogue);
  const liveLabel = form.label.trim() ? labelProblem(form.label, catalogue.fields, field.key) : null;
  const family = field.kind === "measure" ? catalogue.unitFamilies.find((f) => f.key === field.family) : undefined;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!result.ok || isPending) return;
    if (result.value === null) {
      onClose();
      return;
    }
    mutate({ fieldKey: field.key, data: result.value }, { onSuccess: onClose });
  };

  return (
    <DialogFrame title={`Edit ${field.label}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <Label htmlFor="spec-edit-label">Label *</Label>
          <input
            id="spec-edit-label"
            type="text"
            value={form.label}
            autoFocus={focus === "label"}
            maxLength={LABEL_MAX + 10}
            onChange={(e) => set({ label: e.target.value })}
            className={inputClass}
          />
          <Problem text={liveLabel} />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            A new label or group changes every product that has this field, and its options and variant names.
          </p>
        </div>

        <GroupSelect
          id="spec-edit-group"
          groups={catalogue.groups}
          group={form.group}
          newGroup={form.newGroup}
          autoFocus={focus === "group"}
          onChange={set}
        />

        <div>
          <p className="mb-1.5 text-sm font-medium text-gray-700 dark:text-gray-400">Type</p>
          <p className="text-sm text-gray-800 dark:text-white/90">
            {kindText({ kind: field.kind, units: [] })}
            {family ? ` (${family.label})` : ""}
          </p>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            The type can&apos;t be changed; add a new field instead.
          </p>
        </div>

        {family && (
          <div>
            <UnitChecks
              family={family}
              ticked={form.units}
              autoFocus={focus === "units"}
              onChange={(units) => set({ units })}
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Adding a unit is always fine. A unit a product already uses can&apos;t be removed.
            </p>
          </div>
        )}

        {tried && !result.ok && result.problem !== liveLabel && (
          <p role="alert" className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
            {result.problem}
          </p>
        )}
        <DialogButtons onClose={onClose} busy={isPending} submitText="Save" busyText="Saving..." />
      </form>
    </DialogFrame>
  );
}
