"use client";

import React, { useState } from "react";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { usePermissions } from "@/context/AuthContext";
import { useReturnSettings, useUpdateReturnSettings } from "@/hooks/usePosSettings";
import type { ReturnSettings } from "@/services/posSettings.service";
import { checkReturnWindow } from "../invoice/invoiceRules";
import { primaryBtn } from "../tax/styles";

export default function ReturnSettingsForm() {
  const { data: settings, isLoading, error } = useReturnSettings();
  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }
  if (error || !settings) {
    return <div className="py-12 text-center text-red-500">Failed to load return settings. Please try again.</div>;
  }
  // Remount after each save so the form resets to the saved value without effects.
  return <Form key={settings.return_window_days} settings={settings} />;
}

function Form({ settings }: { settings: ReturnSettings }) {
  const { can } = usePermissions();
  const canEdit = can("settings.edit");
  const { mutate: save, isPending } = useUpdateReturnSettings();

  const [days, setDays] = useState(String(settings.return_window_days));
  const [serverError, setServerError] = useState<string | null>(null);

  const checked = checkReturnWindow(days);
  const daysError = "error" in checked ? checked.error : undefined;
  const value = "value" in checked ? checked.value : null;
  const dirty = value !== null && value !== settings.return_window_days;
  // The note follows what is saved, or what is typed when it is valid.
  const shown = value ?? settings.return_window_days;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!dirty || value === null) return;
    setServerError(null);
    save(
      { return_window_days: value },
      { onError: (err: Error) => setServerError(err?.message || "Failed to save return settings") },
    );
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl space-y-6">
      <fieldset disabled={!canEdit} className="space-y-6">
        <div>
          <Label htmlFor="ret-window-days">Returns allowed within (days)</Label>
          <div className="flex items-center gap-3">
            <Input
              id="ret-window-days"
              type="text"
              inputMode="numeric"
              value={days}
              onChange={(e) => {
                setServerError(null);
                setDays(e.target.value);
              }}
              error={!!daysError}
              className="max-w-[10rem]"
            />
            <span className="text-sm text-gray-500 dark:text-gray-400">days</span>
          </div>
          {daysError ? (
            <p className="mt-1 text-xs text-error-500">{daysError}</p>
          ) : (
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {shown === 0
                ? "Returns are switched off in Settings → Returns: every return needs Allow anyway"
                : `Returns allowed within ${shown} ${shown === 1 ? "day" : "days"} of the bill date (India time).`}
            </p>
          )}
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            Past the window, someone who can change store settings can still take a return with Allow anyway and a reason.
          </p>
        </div>
      </fieldset>

      {serverError && (
        <p role="alert" className="text-sm text-error-500">
          {serverError}
        </p>
      )}

      {canEdit ? (
        <button type="submit" disabled={!dirty || isPending || !!daysError} className={primaryBtn}>
          {isPending ? "Saving..." : "Save settings"}
        </button>
      ) : (
        <p className="text-xs text-gray-500 dark:text-gray-400">You can view these settings but not change them.</p>
      )}
    </form>
  );
}
