"use client";

import { useCallback, useEffect, useRef } from "react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { CLEAR_TITLE, LEAVE_DETAIL } from "./leaveRules";

/**
 * `askClear()` for the bill's Clear bill button (and F2 later): with lines it asks "Clear this bill? Its
 * lines will be lost." first, then runs `onClear` on a yes; an empty bill is cleared at once.
 */
export function useClearBill(hasLines: boolean, onClear: () => void) {
  const { confirm } = useConfirm();
  // Read in the handler only: a press always sees the bill as it is now.
  const hasLinesRef = useRef(hasLines);
  useEffect(() => {
    hasLinesRef.current = hasLines;
  }, [hasLines]);

  const askClear = useCallback(() => {
    if (!hasLinesRef.current) {
      onClear();
      return;
    }
    void confirm({
      title: CLEAR_TITLE,
      message: LEAVE_DETAIL,
      variant: "danger",
      confirmText: "Clear",
      cancelText: "Keep",
    }).then((ok) => {
      if (ok) onClear();
    });
  }, [confirm, onClear]);

  return { askClear };
}
