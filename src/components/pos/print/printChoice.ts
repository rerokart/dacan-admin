// The paper size this computer printed with last (80 mm roll or A4). Kept in the browser's storage,
// which logout no longer clears. Pure: no React (node test loads it).
import type { PrintSize } from "./receiptCss";

export const PRINT_CHOICE_KEY = "rk_pos_print_size";

const storage = (): Storage | null => {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
};

/** The last choice; "80mm" when nothing (or something unknown) is stored, storage is blocked or on the server. */
export function getPrintChoice(): PrintSize {
  try {
    const value = storage()?.getItem(PRINT_CHOICE_KEY);
    return value === "a4" ? "a4" : "80mm";
  } catch {
    return "80mm";
  }
}

/** Remembers the choice; does nothing when storage is blocked. */
export function setPrintChoice(size: PrintSize): void {
  try {
    storage()?.setItem(PRINT_CHOICE_KEY, size === "a4" ? "a4" : "80mm");
  } catch {
    // Storage blocked (private mode, quota): the choice just isn't remembered.
  }
}
