import { numeral } from "@/app/fonts/numeral";

/**
 * The full-screen counter (/pos): no sidebar. One viewport tall and never scrolls on a counter-sized
 * screen (1024 px and wider); below that the page may scroll. The root layout already supplies the
 * query, auth, theme, toast and confirm providers.
 */
export default function CounterLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${numeral.variable} pos-surface flex min-h-dvh flex-col bg-pos-desk text-pos-text lg:h-dvh lg:overflow-hidden`}
    >
      {children}
    </div>
  );
}
