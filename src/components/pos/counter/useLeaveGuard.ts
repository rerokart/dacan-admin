"use client";

import { useCallback, useEffect, useRef } from "react";
import type { MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { LEAVE_TITLE, billLossDetail, shouldGuardClick } from "./leaveRules";

/**
 * While the bill has lines: the browser asks before a reload or a close (`beforeunload`), and
 * `confirmLeave(href, event?)` asks with the confirm dialog before the page navigates.
 *
 * - With a click event: a click that opens a new tab or window, or any click on an empty bill, is
 *   left to the link. Otherwise the click is stopped, the question asked, and the router goes on a yes.
 * - Without an event: asks when the bill has lines, then navigates.
 *
 * The browser Back button is not caught (App Router limit).
 */
export function useLeaveGuard(hasLines: boolean, salePending = false) {
  const router = useRouter();
  const { confirm } = useConfirm();
  // Read in handlers only: a click always sees the bill as it is now.
  const hasLinesRef = useRef(hasLines);
  useEffect(() => {
    hasLinesRef.current = hasLines;
  }, [hasLines]);

  useEffect(() => {
    if (!hasLines) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Older Chrome and Safari still need returnValue set to show the prompt.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasLines]);

  const confirmLeave = useCallback(
    (href: string, event?: MouseEvent<HTMLElement>) => {
      const lines = hasLinesRef.current;
      if (event) {
        if (!shouldGuardClick(lines, event)) return;
        event.preventDefault();
      } else if (!lines) {
        router.push(href);
        return;
      }
      void confirm({
        title: LEAVE_TITLE,
        message: billLossDetail(salePending),
        variant: "danger",
        confirmText: "Leave",
        cancelText: "Stay",
      }).then((ok) => {
        if (ok) router.push(href);
      });
    },
    [confirm, router, salePending]
  );

  return { confirmLeave };
}
