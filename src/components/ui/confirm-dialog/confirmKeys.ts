// Pure: the confirm dialog's keys and first focus. No imports, so `node --test` loads it directly.

export type ConfirmKeyAction = "confirm" | "cancel" | null;

/**
 * Esc anywhere in the dialog cancels. Enter confirms only when the dialog itself has the focus: Enter
 * on one of its buttons is that button's own click (so Enter on Cancel cancels).
 */
export function confirmKeyAction(key: string, onDialog: boolean, isLoading: boolean): ConfirmKeyAction {
  if (key === "Escape") return "cancel";
  if (key === "Enter" && onDialog && !isLoading) return "confirm";
  return null;
}

/** Where the focus goes when the dialog opens: a danger confirm on its Cancel button, so Enter is the safe answer. */
export function confirmInitialFocus(variant: string | undefined): "cancel" | "dialog" {
  return variant === "danger" ? "cancel" : "dialog";
}
