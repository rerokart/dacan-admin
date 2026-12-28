"use client";

import React, { useState } from "react";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import Select from "@/components/form/Select";
import TextArea from "@/components/form/input/TextArea";
import { useCorrectStock } from "@/hooks/useInventory";
import type { CorrectionReason } from "@/services/inventory.service";
import { addQuantities, checkQuantity, formatQuantity, isLooseUnit } from "@/utils/quantity";
import { CORRECTION_REASONS } from "./inventoryTabs";

export interface CorrectionTarget {
  product_id: string;
  variant_id: string | null;
  name: string;
  current_stock: number;
  /** The product's unit: loose units take up to 3 decimals. */
  unit_of_measure?: string | null;
}

interface Props {
  target: CorrectionTarget | null;
  onClose: () => void;
}

export default function CorrectionModal({ target, onClose }: Props) {
  // Remount the body per open so state resets without effects.
  if (!target) return null;
  return (
    <Modal isOpen onClose={onClose} className="max-w-md p-4 sm:p-4 m-4">
      <Body key={`${target.product_id}-${target.variant_id}`} target={target} onClose={onClose} />
    </Modal>
  );
}

function Body({ target, onClose }: { target: CorrectionTarget; onClose: () => void }) {
  const [reason, setReason] = useState<CorrectionReason | "">("");
  const [change, setChange] = useState("");
  const [note, setNote] = useState("");
  const { mutate, isPending } = useCorrectStock();

  const unit = target.unit_of_measure ?? null;
  const trimmedChange = change.trim();
  // Negative takes stock out; 0 gets its own message below.
  const check = trimmedChange === "" ? null : checkQuantity(trimmedChange, unit, { allowNegative: true, allowZero: true });
  const num = check && "value" in check ? check.value : null;
  // Exact thousandths maths, so 12.5 - 2.5 is 10 (never 9.999999).
  const after = num === null ? null : addQuantities(target.current_stock, num);
  const changeError =
    check === null
      ? undefined
      : "error" in check
      ? check.error
      : num === 0
      ? "The change can't be 0"
      : after !== null && after < 0
      ? `Stock can't go below 0 (current stock is ${formatQuantity(target.current_stock, unit)})`
      : undefined;

  const trimmedNote = note.trim();
  const noteRequired = reason === "other";
  const noteError =
    (noteRequired && trimmedNote.length < 3) || (trimmedNote && (trimmedNote.length < 3 || trimmedNote.length > 300))
      ? "Note must be 3 to 300 characters" + (noteRequired ? " (required for Other)" : "")
      : undefined;

  const invalid = !reason || num === null || !!changeError || !!noteError;
  const result = num !== null && !changeError ? after : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (invalid || !reason || num === null) return;
    mutate(
      {
        product_id: target.product_id,
        variant_id: target.variant_id,
        quantity_change: num,
        reason,
        ...(trimmedNote ? { note: trimmedNote } : {}),
      },
      { onSuccess: onClose }
    );
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Correct stock</h3>
        <p className="mt-1 text-sm text-gray-500">{target.name}</p>
      </div>

      <div className="flex items-center gap-4">
        <div>
          <p className="text-sm text-gray-500">Current stock</p>
          <p className="text-2xl font-semibold text-gray-900 dark:text-white">{formatQuantity(target.current_stock, unit)}</p>
        </div>
        <div>
          <p className="text-sm text-gray-500">After the change</p>
          <p className="text-2xl font-semibold text-gray-900 dark:text-white">{result === null ? "-" : formatQuantity(result, unit)}</p>
        </div>
      </div>

      <div>
        <Label htmlFor="corr-reason">Reason *</Label>
        <Select
          id="corr-reason"
          options={CORRECTION_REASONS.map((r) => ({ value: r.value, label: r.label }))}
          value={reason}
          onChange={(v) => setReason(v as CorrectionReason)}
          placeholder="Select reason"
        />
      </div>

      <div>
        <Label htmlFor="corr-change">Quantity change *</Label>
        <Input
          id="corr-change"
          type="text"
          inputMode={isLooseUnit(unit) ? "decimal" : "numeric"}
          value={change}
          onChange={(e) => setChange(e.target.value)}
          error={!!changeError}
          placeholder={isLooseUnit(unit) ? "e.g. -2.5 to remove 2.5, 5 to add 5" : "e.g. -3 to remove 3, 5 to add 5"}
        />
        {changeError ? (
          <p className="mt-1 text-xs text-error-500">{changeError}</p>
        ) : (
          <p className="mt-1 text-xs text-gray-500">
            Use a minus sign to take stock out. For goods that arrived, use Arrivals instead.
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="corr-note">Note{noteRequired ? " *" : ""}</Label>
        <TextArea id="corr-note" rows={3} value={note} onChange={(v) => setNote(v)} placeholder="What happened?" />
        {noteError && <p className="mt-1 text-xs text-error-500">{noteError}</p>}
      </div>

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 min-h-8 px-3 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || invalid}
          className="rounded-lg bg-brand-500 min-h-8 px-3 py-1 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {isPending ? "Saving..." : "Correct stock"}
        </button>
      </div>
    </form>
  );
}
