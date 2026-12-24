"use client";

import React, { useState } from "react";
import Label from "@/components/form/Label";
import { useCreateSpecField } from "@/hooks/useSpecFields";
import type { SpecCatalogue, SpecField, SpecFieldKind, UnitFamilyKey } from "@/services/specFields.service";
import { LABEL_MAX, labelProblem } from "@/utils/specFields";
import { DialogButtons, DialogFrame, GroupSelect, Problem, UnitChecks, inputClass } from "./dialogParts";
import { createRequest, emptyFieldForm, type FieldFormState } from "./fieldForm";

const KINDS: { value: SpecFieldKind; text: string; hint: string }[] = [
  { value: "list", text: "Pick list", hint: "Staff pick one value from a list you keep here, e.g. Thread type: M4, M5." },
  { value: "measure", text: "Number with unit", hint: "A number and a unit, e.g. Thread pitch: 1.25 mm." },
  { value: "count", text: "Whole number", hint: "A whole number, e.g. Pieces per pack: 50." },
];

interface AddFieldDialogProps {
  catalogue: SpecCatalogue;
  onClose: () => void;
  /** The new field, once the server saved it */
  onAdded: (field: SpecField) => void;
}

/** Settings -> Product specifications: "+ Add field". Mount only while open. */
export default function AddFieldDialog({ catalogue, onClose, onAdded }: AddFieldDialogProps) {
  const [form, setForm] = useState<FieldFormState>(emptyFieldForm);
  const [tried, setTried] = useState(false);
  const { mutate, isPending } = useCreateSpecField();

  const set = (next: Partial<FieldFormState>) => setForm((f) => ({ ...f, ...next }));
  const result = createRequest(form, catalogue);
  // The label is checked live once typed; the rest after the first Add.
  const liveLabel = form.label.trim() ? labelProblem(form.label, catalogue.fields) : null;
  const family = catalogue.unitFamilies.find((f) => f.key === form.family);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!result.ok || isPending) return;
    mutate(result.value, {
      onSuccess: (field) => {
        onAdded(field);
        onClose();
      },
    });
  };

  return (
    <DialogFrame title="Add a specification field" onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <Label htmlFor="spec-field-label">Label *</Label>
          <input
            id="spec-field-label"
            type="text"
            value={form.label}
            autoFocus
            maxLength={LABEL_MAX + 10}
            placeholder="e.g. Thread pitch"
            onChange={(e) => set({ label: e.target.value })}
            className={inputClass}
          />
          <Problem text={liveLabel} />
        </div>

        <GroupSelect
          id="spec-field-group"
          groups={catalogue.groups}
          group={form.group}
          newGroup={form.newGroup}
          onChange={set}
        />

        <div>
          <Label htmlFor="spec-field-kind">Type *</Label>
          <select
            id="spec-field-kind"
            value={form.kind}
            onChange={(e) => set({ kind: e.target.value as SpecFieldKind })}
            className={inputClass}
          >
            <option value="" disabled>
              Choose a type
            </option>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.text}
              </option>
            ))}
          </select>
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {KINDS.find((k) => k.value === form.kind)?.hint ?? "The type can't be changed later."}
          </p>
        </div>

        {form.kind === "measure" && (
          <div>
            <Label htmlFor="spec-field-family">Unit family *</Label>
            <select
              id="spec-field-family"
              value={form.family}
              onChange={(e) => {
                const key = e.target.value as UnitFamilyKey;
                const picked = catalogue.unitFamilies.find((f) => f.key === key);
                // Start with the family's first unit ticked.
                set({ family: key, units: picked ? picked.units.slice(0, 1) : [] });
              }}
              className={inputClass}
            >
              <option value="" disabled>
                Choose a unit family
              </option>
              {catalogue.unitFamilies.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label} ({f.units.join(", ")})
                </option>
              ))}
            </select>
          </div>
        )}

        {form.kind === "measure" && family && (
          <UnitChecks family={family} ticked={form.units} onChange={(units) => set({ units })} />
        )}

        {tried && !result.ok && result.problem !== liveLabel && (
          <p role="alert" className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
            {result.problem}
          </p>
        )}
        <DialogButtons onClose={onClose} busy={isPending} submitText="Add field" busyText="Adding..." />
      </form>
    </DialogFrame>
  );
}
