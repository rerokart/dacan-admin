"use client";

import React from "react";
import { OVERRIDE_PERMISSION_MESSAGE, overrideReasonProblem } from "./returnMath";

interface OverridePanelProps {
  /** "Return window ended on 30 Dec 2026" or "Returns are switched off in Settings → Returns" */
  closedMessage: string;
  /** The admin has settings.edit */
  canOverride: boolean;
  allowed: boolean;
  onAllowedChange: (allowed: boolean) => void;
  reason: string;
  onReasonChange: (reason: string) => void;
  disabled?: boolean;
}

/**
 * Shown when the return window is closed. Someone with settings.edit may "Allow anyway" with a reason
 * (saved on the return and in the audit log, printed nowhere); it opens the window only, never a
 * non-returnable line.
 */
export default function OverridePanel({
  closedMessage,
  canOverride,
  allowed,
  onAllowedChange,
  reason,
  onReasonChange,
  disabled = false,
}: OverridePanelProps) {
  const problem = allowed ? overrideReasonProblem(reason) : null;
  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <p className="font-medium">{closedMessage}</p>
      {canOverride ? (
        <div className="mt-2 space-y-2">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              checked={allowed}
              disabled={disabled}
              onChange={(e) => onAllowedChange(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300"
            />
            Allow anyway
          </label>
          {allowed && (
            <div>
              <label htmlFor="override-reason" className="mb-1 block text-xs font-medium">
                Why is this late return allowed?
              </label>
              <textarea
                id="override-reason"
                rows={2}
                value={reason}
                disabled={disabled}
                onChange={(e) => onReasonChange(e.target.value)}
                placeholder="Customer was travelling"
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm text-gray-800 dark:border-amber-500/40 dark:bg-gray-900 dark:text-white/90"
              />
              {problem && <p className="mt-1 text-xs text-error-600">{problem}</p>}
            </div>
          )}
        </div>
      ) : (
        <p className="mt-1 text-xs">{OVERRIDE_PERMISSION_MESSAGE}</p>
      )}
    </div>
  );
}
