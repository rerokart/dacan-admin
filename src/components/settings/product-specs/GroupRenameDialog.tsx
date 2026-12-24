"use client";

import React, { useState } from "react";
import Label from "@/components/form/Label";
import { useRenameSpecGroup } from "@/hooks/useSpecFields";
import type { SpecGroup } from "@/services/specFields.service";
import { GROUP_MAX } from "@/utils/specFields";
import { DialogButtons, DialogFrame, Problem, inputClass } from "./dialogParts";
import { groupRenameRequest } from "./fieldForm";

interface GroupRenameDialogProps {
  /** A custom group's name */
  from: string;
  groups: readonly SpecGroup[];
  onClose: () => void;
}

/** Settings -> Product specifications: "Rename group" on a custom group. Mount only while open. */
export default function GroupRenameDialog({ from, groups, onClose }: GroupRenameDialogProps) {
  const [name, setName] = useState(from);
  const [tried, setTried] = useState(false);
  const { mutate, isPending } = useRenameSpecGroup();
  const result = groupRenameRequest(from, name, groups);
  const mergesInto = result.ok && result.value && groups.some((g) => g.name === result.value) ? result.value : null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (!result.ok || isPending) return;
    if (result.value === null) {
      onClose();
      return;
    }
    mutate({ from, to: result.value }, { onSuccess: onClose });
  };

  return (
    <DialogFrame title={`Rename group ${from}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div>
          <Label htmlFor="spec-group-name">New name *</Label>
          <input
            id="spec-group-name"
            type="text"
            value={name}
            autoFocus
            maxLength={GROUP_MAX + 10}
            onChange={(e) => setName(e.target.value)}
            className={inputClass}
          />
          <Problem text={tried && !result.ok ? result.problem : null} />
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
            {mergesInto
              ? `${mergesInto} already exists: the fields of ${from} move into it.`
              : "Every product's specifications follow the new name. The name of another group moves the fields into it."}
          </p>
        </div>
        <DialogButtons onClose={onClose} busy={isPending} submitText="Rename" busyText="Renaming..." />
      </form>
    </DialogFrame>
  );
}
