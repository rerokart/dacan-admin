"use client";

import { useEffect, useRef, useState } from "react";
import { indiaToday } from "@/utils/indiaTime";

const CHECK_EVERY_MS = 60_000;

/**
 * Today's date in India (YYYY-MM-DD), checked again every 60 s, on window focus and when the tab
 * becomes visible again (a computer that slept past midnight). The value changes only when the
 * date changes. `onChange(previous, today)` runs from that check, so a page can move its own
 * "today" filters in the same step (see `rollTodayFilters`).
 */
export function useIndiaToday(onChange?: (previous: string, today: string) => void): string {
  const [today, setToday] = useState(() => indiaToday());
  const todayRef = useRef(today);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    const check = () => {
      const next = indiaToday();
      const previous = todayRef.current;
      if (next === previous) return;
      todayRef.current = next;
      setToday(next);
      onChangeRef.current?.(previous, next);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const timer = window.setInterval(check, CHECK_EVERY_MS);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return today;
}
