"use client";

import React, { useMemo, useState } from "react";
import { downloadBlob } from "@/utils/helpers/helperfn";
import { barcodeFileName } from "./barcodeText";
import { barcodePngBlob, renderBarcodeSvg } from "./renderBarcode";

export interface BarcodeViewProps {
  /** The barcode value (internal EAN-13 or a typed code) */
  value: string;
  /** Show a "Download PNG" link (only for Active products) */
  showDownload?: boolean;
  /** Download file name without extension, e.g. the SKU; default "barcode-<value>" */
  fileName?: string;
}

/**
 * Read-only picture of a variant's barcode: EAN-13 when the value is a valid
 * EAN-13, else Code 128. Drawn in the browser with bwip-js; nothing is uploaded.
 */
export default function BarcodeView({ value, showDownload = false, fileName }: BarcodeViewProps) {
  const drawn = useMemo(() => renderBarcodeSvg(value), [value]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!value.trim()) return null;
  if (!drawn) {
    return <p className="text-xs text-gray-500 dark:text-gray-400">This barcode can&apos;t be drawn as a picture.</p>;
  }

  const handleDownload = async () => {
    setError(null);
    setBusy(true);
    try {
      const blob = await barcodePngBlob(drawn);
      downloadBlob(blob, barcodeFileName(value, fileName));
    } catch {
      setError("Couldn't make the picture. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <div
        role="img"
        aria-label={`Barcode ${value.trim()}`}
        className="rounded-md border border-gray-200 bg-white p-2 dark:border-gray-700 [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        style={{ width: Math.min(drawn.width, 220) + 16 }}
        // bwip-js output: paths only, from a value checked to be printable ASCII.
        dangerouslySetInnerHTML={{ __html: drawn.svg }}
      />
      {showDownload && (
        <button
          type="button"
          onClick={handleDownload}
          disabled={busy}
          className="text-xs font-medium text-brand-600 hover:underline disabled:opacity-50 dark:text-brand-400"
        >
          {busy ? "Preparing..." : "Download PNG"}
        </button>
      )}
      {error && <p className="text-xs text-error-500">{error}</p>}
    </div>
  );
}
