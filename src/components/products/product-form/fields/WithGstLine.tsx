import { costWithGst, discountOnMrp, gstOnPrice, netCost, priceWithGst } from "@/utils/margin";
import { discountProblem } from "@/utils/productRules";
import { percent, rupees } from "@/utils/productFormat";

const lineClass = "mt-1 text-xs tabular-nums text-gray-500 dark:text-gray-400";

const isAmount = (value: string) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;

interface WithGstLineProps {
  /** The amount as typed */
  amount: string;
  /** GST rate in percent; blank counts as 0 */
  rate: string | number | null;
  /** True when the amount already includes GST (the store's "Prices are typed including GST") */
  typedIncludingGst: boolean;
  /** Hide the line, e.g. while the field shows an error */
  hidden?: boolean;
}

/** "With GST ₹X" under an amount typed without GST, or "Includes GST ₹X" when it already includes it. */
export default function WithGstLine({ amount, rate, typedIncludingGst, hidden }: WithGstLineProps) {
  if (hidden || !isAmount(amount)) return null;
  const text = typedIncludingGst
    ? `Includes GST ${rupees(gstOnPrice(amount, rate, true) ?? 0)}`
    : `With GST ${rupees(priceWithGst(amount, rate, false) ?? 0)}`;
  return <p className={lineClass}>{text}</p>;
}

/** "22.5% off MRP" under a selling price; nothing without an MRP, above the MRP or at 0%. */
export function OffMrpLine({ price, mrp, hidden }: { price: string; mrp: string; hidden?: boolean }) {
  if (hidden || !isAmount(price) || !isAmount(mrp)) return null;
  const off = discountOnMrp(price, mrp);
  if (off === null || off <= 0) return null;
  return <p className={lineClass}>{percent(off)} off MRP</p>;
}

/** "Net purchase price ₹X · with GST ₹Y": the purchase price after the three supplier discounts. */
export function NetPurchaseLine({
  cost,
  discounts,
  rate,
  hidden,
}: {
  cost: string;
  discounts: [string, string, string];
  /** Purchase GST rate in percent */
  rate: string | number | null;
  hidden?: boolean;
}) {
  if (hidden || !isAmount(cost) || discounts.some((d) => discountProblem(d) !== null)) return null;
  const net = netCost(cost, ...discounts);
  if (net === null) return null;
  return (
    <p className={`${lineClass} font-medium text-gray-700 dark:text-gray-300`} aria-live="polite">
      Net purchase price {rupees(net)} · with GST {rupees(costWithGst(net, rate) ?? 0)}
    </p>
  );
}
