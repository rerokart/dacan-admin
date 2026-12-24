"use client";

import React, { useState } from "react";
import { useDeleteSpecField, useUpdateSpecField } from "@/hooks/useSpecFields";
import type { SpecField } from "@/services/specFields.service";
import { useToast } from "@/components/ui/toast";
import { DialogFrame, primaryButton, secondaryButton } from "./dialogParts";

interface DeleteFieldDialogProps {
  field: SpecField;
  onClose: () => void;
  /** After the field was deleted */
  onDeleted: () => void;
}

/**
 * Settings -> Product specifications: delete a custom field. A field a product uses
 * can't be deleted: the server's 409 ("used by N products; hide it instead") is shown
 * here with a Hide button. Mount only while open.
 */
export default function DeleteFieldDialog({ field, onClose, onDeleted }: DeleteFieldDialogProps) {
  const { toast } = useToast();
  const { mutate: remove, isPending: deleting } = useDeleteSpecField();
  const { mutate: update, isPending: hiding } = useUpdateSpecField();
  const [inUse, setInUse] = useState<string | null>(null);
  const busy = deleting || hiding;

  const confirmDelete = () =>
    remove(field.key, {
      onSuccess: () => {
        onDeleted();
        onClose();
      },
      onError: (error: Error & { status?: number }) => {
        if (error?.status === 409) setInUse(error.message);
        else toast.error(error?.message || "Failed to delete the field");
      },
    });

  const hide = () => update({ fieldKey: field.key, data: { is_active: false } }, { onSuccess: onClose });

  return (
    <DialogFrame title={`Delete ${field.label}?`} onClose={onClose}>
      {inUse ? (
        <div className="space-y-5">
          <p role="alert" className="rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-400">
            {inUse}
          </p>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {field.is_active
              ? "A hidden field is no longer offered on products that don't have it. Products that have it keep it. To delete it, clear it on those products first."
              : "It is already hidden. To delete it, clear it on those products first."}
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} className={secondaryButton}>
              {field.is_active ? "Cancel" : "Close"}
            </button>
            {field.is_active && (
              <button type="button" onClick={hide} disabled={busy} autoFocus className={primaryButton}>
                {hiding ? "Hiding..." : `Hide ${field.label}`}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            {field.kind === "list"
              ? "The field and its pick list are deleted. This can't be undone."
              : "The field is deleted. This can't be undone."}{" "}
            A field a product uses can&apos;t be deleted; hide it instead.
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={onClose} autoFocus className={secondaryButton}>
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              disabled={busy}
              className="rounded-lg bg-error-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-error-600 disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      )}
    </DialogFrame>
  );
}
