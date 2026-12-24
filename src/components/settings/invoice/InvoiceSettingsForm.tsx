"use client";

import React, { useState } from "react";
import Link from "next/link";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import TextArea from "@/components/form/input/TextArea";
import { usePermissions } from "@/context/AuthContext";
import { useInvoiceSettings, useUpdateInvoiceSettings } from "@/hooks/usePosSettings";
import type { InvoiceSettings } from "@/services/posSettings.service";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import { fyDisplay } from "@/utils/indiaTime";
import { primaryBtn } from "../tax/styles";
import {
  checkInvoiceDraft,
  cleanPrefix,
  invoiceChanges,
  type InvoiceDraft,
  type InvoiceField,
} from "./invoiceRules";

const hintClass = "mt-1 text-xs text-gray-500 dark:text-gray-400";
const errorClass = "mt-1 text-xs text-error-500";

export default function InvoiceSettingsForm() {
  const { data: settings, isLoading, error } = useInvoiceSettings();
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }
  if (error || !settings) {
    return <div className="py-12 text-center text-red-500">Failed to load invoice settings. Please try again.</div>;
  }
  // Remount after each save so the form resets to the saved values without effects.
  return <Form key={JSON.stringify(settings)} settings={settings} />;
}

const toDraft = (s: InvoiceSettings): InvoiceDraft => ({
  store_name: s.store_name ?? "",
  store_address: s.store_address ?? "",
  store_phone: s.store_phone ?? "",
  invoice_footer: s.invoice_footer ?? "",
  invoice_prefix: s.invoice_prefix ?? "",
  credit_note_prefix: s.credit_note_prefix ?? "",
});

function Form({ settings }: { settings: InvoiceSettings }) {
  const { can } = usePermissions();
  const canEdit = can("settings.edit");
  const { mutate: save, isPending } = useUpdateInvoiceSettings();

  const [draft, setDraft] = useState<InvoiceDraft>(() => toDraft(settings));
  const [serverError, setServerError] = useState<string | null>(null);

  const problems = checkInvoiceDraft(draft);
  const hasProblems = Object.keys(problems).length > 0;
  const changes = invoiceChanges(
    {
      store_name: settings.store_name,
      store_address: settings.store_address,
      store_phone: settings.store_phone,
      invoice_footer: settings.invoice_footer,
      invoice_prefix: settings.invoice_prefix,
      credit_note_prefix: settings.credit_note_prefix,
    },
    draft,
  );
  // A locked invoice prefix is read-only; never send it.
  if (settings.prefixes_locked) delete changes.invoice_prefix;
  const dirty = Object.keys(changes).length > 0;

  const set = (field: InvoiceField) => (value: string) => {
    setServerError(null);
    const next = field === "invoice_prefix" || field === "credit_note_prefix" ? value.toUpperCase() : value;
    setDraft((prev) => ({ ...prev, [field]: next }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || hasProblems) return;
    setServerError(null);
    save(changes, { onError: (err: Error) => setServerError(err?.message || "Failed to save invoice settings") });
  };

  const lockNote = `The prefix can't change after the first bill of ${fyDisplay(settings.current_fy)}. You can change it from 1 April.`;

  const fieldError = (field: InvoiceField) =>
    problems[field] ? <p className={errorClass}>{problems[field]}</p> : null;

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm dark:border-gray-800 dark:bg-white/[0.02]">
        {settings.gstin ? (
          <div className="space-y-1">
            <p className="text-gray-700 dark:text-gray-300">
              <span className="text-gray-500 dark:text-gray-400">Store GSTIN: </span>
              {settings.gstin}
            </p>
            <p className="text-gray-700 dark:text-gray-300">
              <span className="text-gray-500 dark:text-gray-400">State: </span>
              {settings.store_state || "Not set"}
            </p>
            <p className={hintClass}>
              These come from{" "}
              <Link href={ROUTES.SETTINGS_TAX} className="text-brand-500 hover:underline">
                Settings → Tax
              </Link>
              .
            </p>
          </div>
        ) : (
          <p className="text-gray-700 dark:text-gray-300">
            Add the store GSTIN in{" "}
            <Link href={ROUTES.SETTINGS_TAX} className="text-brand-500 hover:underline">
              Settings → Tax
            </Link>{" "}
            to print tax invoices
          </p>
        )}
      </div>

      <fieldset disabled={!canEdit} className="space-y-6">
        <div>
          <Label htmlFor="inv-store-name">Store name</Label>
          <Input
            id="inv-store-name"
            value={draft.store_name}
            onChange={(e) => set("store_name")(e.target.value)}
            error={!!problems.store_name}
          />
          {fieldError("store_name") ?? <p className={hintClass}>Printed at the top of every bill and used in the bill email.</p>}
        </div>

        <div>
          <Label htmlFor="inv-store-address">Store address</Label>
          <TextArea
            id="inv-store-address"
            rows={3}
            placeholder="Up to 3 lines"
            value={draft.store_address}
            onChange={set("store_address")}
            error={!!problems.store_address}
            disabled={!canEdit}
          />
          {fieldError("store_address")}
        </div>

        <div>
          <Label htmlFor="inv-store-phone">Store phone</Label>
          <Input
            id="inv-store-phone"
            type="tel"
            value={draft.store_phone}
            onChange={(e) => set("store_phone")(e.target.value)}
            error={!!problems.store_phone}
            className="max-w-xs"
          />
          {fieldError("store_phone")}
        </div>

        <div>
          <Label htmlFor="inv-footer">Footer line</Label>
          <Input
            id="inv-footer"
            value={draft.invoice_footer}
            onChange={(e) => set("invoice_footer")(e.target.value)}
            error={!!problems.invoice_footer}
            placeholder="Thank you. Goods once sold are returnable within 7 days with this bill."
          />
          {fieldError("invoice_footer") ?? <p className={hintClass}>Printed at the bottom of every bill.</p>}
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <Label htmlFor="inv-prefix">Invoice prefix</Label>
            <Input
              id="inv-prefix"
              value={draft.invoice_prefix}
              onChange={(e) => set("invoice_prefix")(e.target.value)}
              onBlur={() => setDraft((prev) => ({ ...prev, invoice_prefix: cleanPrefix(prev.invoice_prefix) }))}
              error={!settings.prefixes_locked && !!problems.invoice_prefix}
              disabled={settings.prefixes_locked}
              readOnly={settings.prefixes_locked}
              maxLength={3}
              className="max-w-[8rem] uppercase"
            />
            {settings.prefixes_locked ? (
              <p className={hintClass}>{lockNote}</p>
            ) : (
              fieldError("invoice_prefix") ?? (
                <p className={hintClass}>
                  Bills are numbered {cleanPrefix(draft.invoice_prefix) || "RK"}/{settings.current_fy}/00001.
                </p>
              )
            )}
          </div>

          <div>
            <Label htmlFor="inv-cn-prefix">Credit note prefix</Label>
            <Input
              id="inv-cn-prefix"
              value={draft.credit_note_prefix}
              onChange={(e) => set("credit_note_prefix")(e.target.value)}
              onBlur={() =>
                setDraft((prev) => ({ ...prev, credit_note_prefix: cleanPrefix(prev.credit_note_prefix) }))
              }
              error={!!problems.credit_note_prefix}
              maxLength={3}
              className="max-w-[8rem] uppercase"
            />
            {fieldError("credit_note_prefix") ?? (
              <p className={hintClass}>
                Credit notes are numbered {cleanPrefix(draft.credit_note_prefix) || "CN"}/{settings.current_fy}/00001.
              </p>
            )}
          </div>
        </div>
      </fieldset>

      {serverError && (
        <p role="alert" className="text-sm text-error-500">
          {serverError}
        </p>
      )}

      {canEdit ? (
        <button type="submit" disabled={!dirty || isPending || hasProblems} className={primaryBtn}>
          {isPending ? "Saving..." : "Save settings"}
        </button>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400">You can view these settings but not change them.</p>
      )}
    </form>
  );
}
