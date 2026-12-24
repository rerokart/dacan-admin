// Shared classes for the Payment window's rows (POS surface tokens).

export const rowClass = "rounded-md border border-pos-rule bg-pos-paper p-3 text-pos-text";

export const labelClass = "mb-1 block text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-pos-muted";

const boxBase =
  "pos-focus-ring h-11 w-full rounded-md border border-pos-rule bg-pos-paper px-3 text-pos-text transition-colors placeholder:font-outfit placeholder:text-sm placeholder:font-normal placeholder:text-pos-muted hover:border-pos-muted/50 focus:border-pos-focus focus:outline-none";

/** Amount and Received: figures in the numeral font, tabular. */
export const moneyBoxClass = `${boxBase} font-numeral text-[18px] font-semibold tabular-nums`;

/** The reference box: plain text. */
export const textBoxClass = `${boxBase} text-sm`;

export const removeClass =
  "pos-focus-ring -mr-1 rounded px-2 py-1 text-xs font-medium text-pos-error hover:underline";
