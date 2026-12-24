"use client";

import React from "react";

/** The message the banner and the blocked buttons show. */
export const NO_INTERNET_MESSAGE = "No internet. Sales are paused until the connection is back.";

/** Red banner over the POS while sales are paused (useSalesOnline). */
export default function NoInternetBanner({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div
      role="alert"
      className="mb-4 rounded-xl border border-red-300 bg-red-600 px-4 py-3 text-sm font-semibold text-white"
    >
      {NO_INTERNET_MESSAGE}
    </div>
  );
}
