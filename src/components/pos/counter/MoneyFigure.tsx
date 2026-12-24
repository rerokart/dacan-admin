import { formatCurrency } from "@/utils/helpers/helperfn";
import { formatRupeesShort } from "@/components/pos/payment/paymentMath";
import { splitMoney } from "./splitMoney";

type MoneyFigureProps = {
  /** Rupees; null while the server has no figure yet ("…", read as "Updating"). */
  amount: number | null;
  /** The formatter the old screen used: `formatCurrency` (default) or `formatRupeesShort`. */
  format?: "currency" | "short";
  /** Size and weight, e.g. "text-[52px] leading-[52px] font-bold". */
  className?: string;
  /** Drawn in pos-muted (a last-known figure while a new quote is on its way). */
  muted?: boolean;
  /** Text already formatted elsewhere (e.g. the bill's `priceText`, "₹120.00 + GST"); used instead of `amount`. */
  text?: string | null;
};

/**
 * A money figure in the numeral font, tabular. The ₹ is drawn in Outfit at 0.62 em on the baseline, so it
 * looks the same whichever font would have supplied it. Screen readers get the formatter's whole text.
 */
export default function MoneyFigure({
  amount,
  format = "currency",
  className = "",
  muted = false,
  text: given,
}: MoneyFigureProps) {
  const text =
    given !== undefined
      ? given
      : amount == null
        ? null
        : format === "short"
          ? formatRupeesShort(amount)
          : formatCurrency(amount);
  // "…" is the placeholder priceText gives before the store setting is known: read as "Updating" too.
  const parts = text === "…" ? null : splitMoney(text);
  const tone = muted ? "text-pos-muted" : "";
  const base = `font-numeral tabular-nums whitespace-nowrap ${tone} ${className}`.trim();

  if (!parts) {
    return (
      <span className={base}>
        <span aria-hidden="true">…</span>
        <span className="sr-only">Updating</span>
      </span>
    );
  }

  return (
    <span className={base}>
      <span aria-hidden="true">
        {parts.sign}
        {parts.symbol && <span className="mr-[0.04em] align-baseline font-outfit text-[0.62em] font-medium">{parts.symbol}</span>}
        {parts.digits}
      </span>
      <span className="sr-only">{parts.text}</span>
    </span>
  );
}
