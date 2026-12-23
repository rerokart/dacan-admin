import type { ReactNode } from "react";

/** An input with the short unit after the box ("m", "kg") for loose units; just the input otherwise. */
export default function UnitSuffix({ unit, children }: { unit: string; children: ReactNode }) {
  if (!unit) return <>{children}</>;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1">{children}</div>
      <span className="text-sm text-gray-500 dark:text-gray-400">{unit}</span>
    </div>
  );
}
