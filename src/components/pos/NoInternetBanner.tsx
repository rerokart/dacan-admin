"use client";

import React from "react";
import { NO_INTERNET_MESSAGE } from "./noInternet";

/** The message the banner and the blocked buttons show (kept here too, so existing imports work). */
export { NO_INTERNET_MESSAGE };

type NoInternetBannerProps = {
  show: boolean;
  /** "card" (default): the rounded banner on admin pages. "strip": the counter's 32 px full-width strip. */
  variant?: "card" | "strip";
};

/** Red banner over the POS while sales are paused (useSalesOnline). */
export default function NoInternetBanner({ show, variant = "card" }: NoInternetBannerProps) {
  if (!show) return null;
  if (variant === "strip") {
    return (
      <div
        role="alert"
        className="flex h-8 shrink-0 items-center gap-2 bg-pos-error px-4 text-[13px] font-semibold text-white dark:text-pos-ink"
      >
        <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
        {NO_INTERNET_MESSAGE}
      </div>
    );
  }
  return (
    <div
      role="alert"
      className="mb-4 rounded-xl border border-red-300 bg-red-600 px-4 py-3 text-sm font-semibold text-white"
    >
      {NO_INTERNET_MESSAGE}
    </div>
  );
}
