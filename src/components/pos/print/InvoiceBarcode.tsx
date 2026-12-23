import React, { useMemo } from "react";
import { renderBarcodeSvg } from "@/components/products/barcode/renderBarcode";

interface InvoiceBarcodeProps {
  /** The invoice or credit note number; nothing is drawn for an old bill without one */
  value: string | null | undefined;
  /** Widest the picture may be, e.g. "72mm" on the roll */
  maxWidth?: string;
}

/**
 * The document number as a Code 128 barcode (it has "/", so never EAN-13), bars about 12 mm high
 * with the number printed under them, so the Return screen can scan the bill.
 */
export default function InvoiceBarcode({ value, maxWidth = "100%" }: InvoiceBarcodeProps) {
  const src = useMemo(() => {
    const drawn = renderBarcodeSvg(value, 12);
    return drawn ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn.svg)}` : null;
  }, [value]);
  if (!src) return null;
  return (
    <div style={{ display: "flex", justifyContent: "center", marginTop: "2mm" }}>
      {/* A data URL drawn by bwip-js: next/image adds nothing here. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={value ?? ""} style={{ height: "16mm", maxWidth, objectFit: "contain", display: "block" }} />
    </div>
  );
}
