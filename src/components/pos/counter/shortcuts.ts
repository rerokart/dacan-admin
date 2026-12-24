// Pure: the counter's keyboard map (plan "Keyboard map"). No imports, so `node --test` loads it directly.

/** What the focused element is, from its data-pos-field tag (any other text field is other-text). */
export type FieldKind =
  | "scan"
  | "qty"
  | "phone"
  | "coupon"
  | "reference"
  | "money"
  | "buyer"
  | "other-text"
  | "row"
  | "none";

/** Which screen has the keys: the bill, the bill with the result list open, Payment, done, or another window on top. */
export type ShortcutMode = "bill" | "dropdown" | "payment" | "done" | "modal";

/** The actions the shortcut bar shows, in its order. */
export type BarAction = "newSale" | "customer" | "scan" | "qty" | "coupon" | "charge" | "remove" | "back";

/** Every action a key can start. */
export type PosAction =
  | BarAction
  | "rowUp"
  | "rowDown"
  | "rowQty"
  | "more"
  | "less"
  | "typeToScan"
  | "payCash"
  | "payUpi"
  | "payCard";

export type KeyInput = {
  /** KeyboardEvent.key */
  key: string;
  ctrl?: boolean;
  alt?: boolean;
  meta?: boolean;
  shift?: boolean;
  /** A held key's repeat */
  repeat?: boolean;
  field: FieldKind;
  /** The focused field has no text (always true for a row or nothing) */
  fieldEmpty: boolean;
  mode: ShortcutMode;
};

const TAGGED: ReadonlySet<string> = new Set(["scan", "qty", "phone", "coupon", "reference", "money", "buyer", "row"]);
/** Input types that take no typed text: a letter there may still go to the scan box. */
const NOT_TEXT: ReadonlySet<string> = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file", "image"]);

/** The bill's function keys; they work from any field because they never type text. */
const BILL_F_KEYS: Readonly<Record<string, BarAction>> = {
  F2: "newSale",
  F3: "customer",
  F4: "scan",
  F6: "qty",
  F8: "coupon",
  F9: "charge",
};

const PAY_KEYS: Readonly<Record<string, PosAction>> = { c: "payCash", u: "payUpi", k: "payCard" };

/** Held keys repeat only these (moving through rows, one more / one less). */
const REPEATABLE: ReadonlySet<PosAction> = new Set(["rowUp", "rowDown", "more", "less"]);

/** A single letter or digit in any script (not space or punctuation). */
const isLetterOrDigit = (key: string) => [...key].length === 1 && /^[\p{L}\p{N}]$/u.test(key);

/** A minimal element shape, so the classification is testable without a DOM. */
type FieldLike = { tagName: string; isContentEditable?: boolean; getAttribute(name: string): string | null };

/**
 * The kind of the focused element: its data-pos-field tag when it names a known kind; otherwise any
 * text input, textarea, select or contenteditable is other-text, and everything else (buttons, the
 * page) is none.
 */
export function fieldKindOf(element: FieldLike | null | undefined): FieldKind {
  if (!element) return "none";
  const tag = element.getAttribute("data-pos-field");
  if (tag && TAGGED.has(tag)) return tag as FieldKind;
  const name = element.tagName.toUpperCase();
  if (name === "TEXTAREA" || name === "SELECT" || element.isContentEditable) return "other-text";
  if (name === "INPUT") return NOT_TEXT.has((element.getAttribute("type") ?? "").toLowerCase()) ? "none" : "other-text";
  return "none";
}

/**
 * The page's own window (Payment or done) counts as one open layer; any more (a confirm, New
 * customer, Email bill) means another window is on top, and then no shortcut fires.
 */
export function shortcutMode(base: Exclude<ShortcutMode, "modal">, openLayers: number): ShortcutMode {
  const own = base === "payment" || base === "done" ? 1 : 0;
  return openLayers > own ? "modal" : base;
}

function billShortcut({ key, field, fieldEmpty, mode }: KeyInput): PosAction | null {
  const fKey = BILL_F_KEYS[key];
  if (fKey) return fKey;
  switch (key) {
    case "Delete":
      // A focused row, or the empty scan box (the last row). Never in a field with text, and not while
      // the list shows a scanned product's chips under the empty box.
      if (field === "row") return "remove";
      return field === "scan" && fieldEmpty && mode === "bill" ? "remove" : null;
    case "Escape":
      // The scan box closes its list and clears itself; the whole-unit typed box reverts itself.
      return field === "scan" ? null : "back";
    case "ArrowUp":
      return field === "row" ? "rowUp" : null;
    case "ArrowDown":
      return field === "row" ? "rowDown" : null;
    case "Enter":
      // The scan box and the quantity boxes keep their own Enter; on a button it stays a click.
      return field === "row" ? "rowQty" : null;
    case "+":
      return field === "row" ? "more" : null;
    case "-":
      return field === "row" ? "less" : null;
  }
  // "Type anywhere to search": a letter or digit with no text field focused.
  if ((field === "none" || field === "row") && isLetterOrDigit(key)) return "typeToScan";
  return null;
}

/**
 * The action for a key press, or null to leave the key alone (no preventDefault). Any key with ctrl,
 * alt or meta gives null, so the browser's own shortcuts (Ctrl+P, Cmd+F...) still work.
 */
export function posShortcut(input: KeyInput): PosAction | null {
  if (input.ctrl || input.alt || input.meta) return null;
  const { key, field, mode } = input;
  let action: PosAction | null = null;
  if (mode === "bill" || mode === "dropdown") {
    action = billShortcut(input);
  } else if (mode === "payment") {
    // C / U / K, unless the focus is in a reference box (or another text field) where they are typed.
    if (field !== "reference" && field !== "other-text") action = PAY_KEYS[key.toLowerCase()] ?? null;
  } else if (mode === "done") {
    if (key === "F2") action = "newSale";
    else if ((key === "n" || key === "N") && (field === "none" || field === "row")) action = "newSale";
  }
  if (action && input.repeat && !REPEATABLE.has(action)) return null;
  return action;
}

/**
 * What "-" on a bill row does to a whole-unit line: one less, or at 1 remove the line, as the − button
 * does. A held key's repeat stops at 1 ("stay"), because a removal moves the focus to the next row and
 * the repeats would run on through the bill.
 */
export function lessStep(quantity: number, repeat: boolean): "step" | "remove" | "stay" {
  if (quantity > 1) return "step";
  return repeat ? "stay" : "remove";
}
