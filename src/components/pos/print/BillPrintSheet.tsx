"use client";

import React from "react";
import type { Bill } from "@/services/posBills.service";
import type { PrintSize } from "./receiptCss";
import BillView80 from "./BillView80";
import BillViewA4 from "./BillViewA4";
import { PrintSheetShell } from "./ReceiptParts";

interface BillPrintSheetProps {
  bill: Bill;
  size: PrintSize;
  /** Called once the browser's print window has closed */
  onDone: () => void;
}

/**
 * A print-only copy of a bill at real size (80 mm roll or A4), portaled to <body>; opens the
 * print window once mounted, like the label sheet. Everything printed comes from the bill's own
 * copies (header, buyer), never from live settings.
 */
export default function BillPrintSheet({ bill, size, onDone }: BillPrintSheetProps) {
  return (
    <PrintSheetShell size={size} onDone={onDone}>
      {size === "a4" ? <BillViewA4 bill={bill} /> : <BillView80 bill={bill} />}
    </PrintSheetShell>
  );
}
