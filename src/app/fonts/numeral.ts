import { Barlow_Condensed } from "next/font/google";

/**
 * Barlow Condensed: the POS numeral font (big total, Rate / Amount / Qty, totals, Payment and done-screen
 * figures, shortcut key caps). Signage-born, open apertures, condensed and tabular.
 *
 * Only the POS screens apply `numeral.variable` (the (counter) layout and (admin)/pos/layout.tsx), so the
 * rest of the admin never downloads it. Use it through the `font-numeral` utility (globals.css).
 */
export const numeral = Barlow_Condensed({
  weight: ["500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-numeral-src",
});
