import { costWithGst, marginFields, netCost } from "@/utils/margin";
import { percent, rupees } from "@/utils/productFormat";
import { discountProblem } from "@/utils/productRules";

interface MarginReadoutProps {
  price: string;
  cost: string;
  /** The product's GST rate (selling side) */
  gstRate: string | number | null;
  /** Purchase GST rate; blank or null = the product's rate */
  costGstRate?: string | number | null;
  pricesIncludeGst: boolean;
  /** Supplier discounts in percent (company, CD, quarterly); blank = none */
  discounts?: [string, string, string];
}

/**
 * Live "Cost with GST ₹X · Profit ₹Y · Margin Z%" for a selling price against its cost; empty
 * without both. With a supplier discount typed, the cost is the net purchase price and the line
 * reads "Net cost with GST" (D-776).
 */
export default function MarginReadout({
  price,
  cost,
  gstRate,
  costGstRate,
  pricesIncludeGst,
  discounts = ["", "", ""],
}: MarginReadoutProps) {
  if (price.trim() === "" || cost.trim() === "") return null;
  // A discount outside 0-100 would give a negative cost: show nothing until it is fixed.
  if (discounts.some((d) => discountProblem(d) !== null)) return null;
  const net = netCost(cost, ...discounts);
  if (net === null) return null;
  const m = marginFields(price, net, gstRate, pricesIncludeGst);
  if (m.margin_amount === null) return null;
  const purchaseRate = costGstRate === null || costGstRate === undefined || costGstRate === "" ? gstRate : costGstRate;
  const withGst = costWithGst(net, purchaseRate);
  const discounted = discounts.some((d) => d.trim() !== "" && Number(d) > 0);
  const loss = m.margin_amount < 0;
  const parts: string[] = [];
  if (withGst !== null) parts.push(`${discounted ? "Net cost" : "Cost"} with GST ${rupees(withGst)}`);
  parts.push(`Profit ${rupees(m.margin_amount)}`);
  if (m.margin_percent !== null) parts.push(`Margin ${percent(m.margin_percent)}`);
  return (
    <p className={`mt-1 text-xs tabular-nums ${loss ? "text-error-500" : "text-gray-500 dark:text-gray-400"}`} aria-live="polite">
      {parts.join(" · ")}
      {loss && <span className="block font-medium">This price sells at a loss</span>}
    </p>
  );
}
