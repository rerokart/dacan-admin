"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import type { LabelSize } from "@/services/labels.service";
import LabelView from "./LabelView";
import { LABEL_SIZES, chunk, pageCss, type LabelLines } from "./labelLayout";

export interface PrintLabel {
  lines: LabelLines;
  barcodeSrc: string | null;
}

interface LabelPrintSheetProps {
  labels: PrintLabel[];
  size: LabelSize;
  /** Called once the browser's print window has closed */
  onDone: () => void;
}

const CONTAINER_ID = "rk-label-print";

/**
 * A print-only copy of the labels, put straight under <body>. On screen it is hidden;
 * when printing, everything else on the page is hidden and the @page size matches
 * the label (rolls: one label per page) or A4 (sheet of 24). Opens the print window
 * as soon as it is mounted.
 */
export default function LabelPrintSheet({ labels, size, onDone }: LabelPrintSheetProps) {
  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();
    };
    window.addEventListener("afterprint", finish);
    // Let the barcode pictures load before the print window takes its snapshot.
    const timer = window.setTimeout(() => {
      window.print();
      // Most browsers block on print(); the afterprint event covers the rest.
      finish();
    }, 300);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finish);
    };
  }, [onDone]);

  const info = LABEL_SIZES[size];
  const css = `
    #${CONTAINER_ID} { display: none; }
    @media print {
      ${pageCss(size)}
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; overflow: visible !important; height: auto !important; }
      body > *:not(#${CONTAINER_ID}) { display: none !important; }
      #${CONTAINER_ID} { display: block !important; }
      #${CONTAINER_ID} * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      #${CONTAINER_ID} .rk-page { overflow: hidden; break-after: page; page-break-after: always; }
      #${CONTAINER_ID} .rk-page:last-child { break-after: auto; page-break-after: auto; }
    }
  `;

  const pages = info.sheet
    ? chunk(labels, info.sheet.columns * info.sheet.rows)
    : labels.map((label) => [label]);

  const pageStyle: React.CSSProperties = info.sheet
    ? {
        // 3 × 70 mm = 210 mm wide; 8 × 37 mm = 296 mm, with the spare millimetre at the top.
        width: `${info.sheet.pageWidthMm}mm`,
        height: `${info.sheet.pageHeightMm - 1}mm`,
        paddingTop: "0.5mm",
        display: "grid",
        gridTemplateColumns: `repeat(${info.sheet.columns}, ${info.widthMm}mm)`,
        gridAutoRows: `${info.heightMm}mm`,
        boxSizing: "border-box",
      }
    : { width: `${info.widthMm}mm`, height: `${info.heightMm}mm` };

  return createPortal(
    <div id={CONTAINER_ID} aria-hidden="true">
      <style>{css}</style>
      {pages.map((page, p) => (
        <div key={p} className="rk-page" style={pageStyle}>
          {page.map((label, i) => (
            <LabelView key={i} lines={label.lines} barcodeSrc={label.barcodeSrc} size={size} />
          ))}
        </div>
      ))}
    </div>,
    document.body
  );
}
