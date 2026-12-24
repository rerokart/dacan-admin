"use client";

import React from "react";
import type { SpecField, SpecGroup } from "@/services/specFields.service";
import { groupFields } from "@/utils/specFields";
import { smallButton } from "./dialogParts";
import { moveCustomField } from "./fieldForm";

interface FieldListProps {
  fields: readonly SpecField[];
  groups: readonly SpecGroup[];
  selectedKey: string;
  /** settings.edit: Up / Down and Rename group */
  canEdit: boolean;
  /** A field change is saving: Up / Down wait */
  busy: boolean;
  onSelect: (key: string) => void;
  /** Every custom key in the new order */
  onReorder: (keys: string[]) => void;
  onRenameGroup: (name: string) => void;
}

/** Every field under its group, as on the product form; built-in fields first in each group. */
export default function FieldList({
  fields,
  groups,
  selectedKey,
  canEdit,
  busy,
  onSelect,
  onReorder,
  onRenameGroup,
}: FieldListProps) {
  return (
    <div className="space-y-3">
      {groupFields(fields, groups).map(({ group, fields: inGroup }) => (
        <section key={group.name} aria-label={group.name}>
          <div className="flex items-center justify-between gap-2 px-3 pb-1">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              {group.name}
            </h4>
            {canEdit && !group.builtin && (
              <button type="button" className={smallButton} onClick={() => onRenameGroup(group.name)}>
                Rename group
              </button>
            )}
          </div>
          <ul className="space-y-0.5">
            {inGroup.map((f) => {
              const up = moveCustomField(fields, f.key, -1);
              const down = moveCustomField(fields, f.key, 1);
              const selected = f.key === selectedKey;
              return (
                <li key={f.key} className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onSelect(f.key)}
                    aria-current={selected ? "true" : undefined}
                    className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                      selected
                        ? "bg-brand-50 font-medium text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"
                        : f.is_active
                          ? "text-gray-700 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/[0.03]"
                          : "text-gray-400 hover:bg-gray-50 dark:text-gray-500 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate">{f.label}</span>
                      {f.builtin && (
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-normal text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                          Built-in
                        </span>
                      )}
                      {!f.is_active && (
                        <span className="shrink-0 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-normal text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                          Hidden
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-xs font-normal text-gray-400">
                      {f.kind === "list"
                        ? (f.values ?? []).filter((v) => v.is_active).length
                        : f.kind === "measure"
                          ? f.units.join(", ")
                          : null}
                    </span>
                  </button>
                  {canEdit && !f.builtin && (
                    <span className="flex shrink-0">
                      <button
                        type="button"
                        className={smallButton}
                        disabled={busy || !up}
                        onClick={() => up && onReorder(up)}
                        aria-label={`Move ${f.label} up`}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={smallButton}
                        disabled={busy || !down}
                        onClick={() => down && onReorder(down)}
                        aria-label={`Move ${f.label} down`}
                      >
                        ↓
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
