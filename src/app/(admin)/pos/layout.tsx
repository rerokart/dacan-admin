import { numeral } from "@/app/fonts/numeral";

/**
 * POS pages that keep the admin sidebar (Sales, Returns, the Return screen): the numeral font variable and
 * the POS colour tokens only. `contents` keeps the wrapper out of the layout.
 */
export default function PosSectionLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${numeral.variable} pos-surface contents`}>{children}</div>;
}
