import React from "react";
import type { LabelSize } from "@/services/labels.service";
import { LABEL_SIZES, type LabelLines } from "./labelLayout";
import { renderBarcodeSvg } from "../barcode/renderBarcode";

/** The barcode of a label as an <img> source (SVG data URL), or null when it can't be drawn. */
export function labelBarcodeSrc(value: string | null | undefined, size: LabelSize): string | null {
  const drawn = renderBarcodeSvg(value, LABEL_SIZES[size].barHeightMm);
  return drawn ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn.svg)}` : null;
}

interface LabelViewProps {
  lines: LabelLines;
  /** From labelBarcodeSrc; null shows "No barcode" */
  barcodeSrc: string | null;
  size: LabelSize;
}

/**
 * One label at its real size in millimetres, used for the preview and for printing.
 * Plain black on white; text lines first, the barcode fills the rest.
 */
export default function LabelView({ lines, barcodeSrc, size }: LabelViewProps) {
  const info = LABEL_SIZES[size];
  const small = !info.sheet;
  const nameSize = small ? "7pt" : "9pt";
  const lineSize = small ? "6pt" : "7.5pt";
  const oneLine: React.CSSProperties = {
    fontSize: lineSize,
    lineHeight: 1.15,
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
  };

  return (
    <div
      className="rk-label"
      style={{
        width: `${info.widthMm}mm`,
        height: `${info.heightMm}mm`,
        padding: small ? "1.2mm 1.5mm" : "2mm 2.5mm",
        boxSizing: "border-box",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        background: "#fff",
        color: "#000",
        fontFamily: "Arial, Helvetica, sans-serif",
      }}
    >
      {lines.storeName && <div style={{ ...oneLine, fontWeight: 700 }}>{lines.storeName}</div>}
      {lines.name && (
        <div
          style={{
            fontSize: nameSize,
            fontWeight: 700,
            lineHeight: 1.15,
            overflow: "hidden",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
          }}
        >
          {lines.name}
        </div>
      )}
      {lines.options && <div style={oneLine}>{lines.options}</div>}
      {(lines.price || lines.sku) && (
        <div style={{ ...oneLine, display: "flex", justifyContent: "space-between", gap: "1mm" }}>
          <span style={{ fontWeight: 700 }}>{lines.price ?? ""}</span>
          <span>{lines.sku ?? ""}</span>
        </div>
      )}
      {lines.mrp && <div style={oneLine}>{lines.mrp}</div>}
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", marginTop: "0.5mm" }}>
        {barcodeSrc ? (
          // A data URL drawn by bwip-js: next/image adds nothing here.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={barcodeSrc} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />
        ) : (
          <span style={{ fontSize: lineSize }}>No barcode</span>
        )}
      </div>
    </div>
  );
}
