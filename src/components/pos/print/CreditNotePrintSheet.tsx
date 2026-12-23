"use client";

import React from "react";
import type { CreditNote } from "@/services/posReturns.service";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import type { PrintSize } from "./receiptCss";
import { againstText, lineQuantityText, returnReasonText, rupees } from "./billText";
import {
  A4LineTable,
  BuyerBlock,
  MoneyRow,
  PrintSheetShell,
  Rule,
  StoreHeader,
  TaxSummary,
  TotalsBlock,
  itemName,
  percent,
} from "./ReceiptParts";

const METHOD_NAMES = { cash: "Cash", upi: "UPI", card: "Card" } as const;
const CONDITION_NAMES = { good: "Good", damaged: "Damaged" } as const;

/** Refunds (cash shows "Give back") or the exchange bill, then the reason. */
function Settlement({ note }: { note: CreditNote }) {
  return (
    <div className="rk-keep">
      {note.kind === "exchange" && note.exchange_bill ? (
        <div>Exchange bill {note.exchange_bill.invoice_number}</div>
      ) : (
        (note.refunds ?? []).length > 0 && (
          <>
            <div style={{ fontWeight: 700 }}>Refunds</div>
            {(note.refunds ?? []).map((refund, i) => (
              <MoneyRow
                key={i}
                label={refund.note ? `${METHOD_NAMES[refund.method]} (${refund.note})` : METHOD_NAMES[refund.method]}
                amount={refund.amount}
              />
            ))}
          </>
        )
      )}
      <div style={{ marginTop: "1mm" }}>Reason: {returnReasonText(note.reason, note.reason_note)}</div>
    </div>
  );
}

function CreditNoteView80({ note }: { note: CreditNote }) {
  return (
    <div>
      <StoreHeader
        header={note.header}
        title="Credit note"
        numberLabel="Credit note No."
        number={note.credit_note_number}
        dateText={formatIndiaDateTime(note.created_at)}
        extra={againstText(note.against)}
      />
      <Rule />
      <BuyerBlock buyer={note.buyer} place={note.place_of_supply} />
      <Rule />
      {note.lines.map((line, i) => (
        <div key={i} className="rk-keep" style={{ marginBottom: "1.5mm" }}>
          <div style={{ fontWeight: 700, wordBreak: "break-word" }}>{itemName(line)}</div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "2mm" }}>
            <span>{lineQuantityText(line)}</span>
            <span style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{rupees(line.line_total)}</span>
          </div>
          <div style={{ fontSize: "0.9em" }}>
            {line.hsn_code ? `HSN ${line.hsn_code} · ` : ""}GST {percent(line.gst_rate)} · Taxable {rupees(line.taxable_value)} ·{" "}
            {CONDITION_NAMES[line.condition]}
          </div>
        </div>
      ))}
      <Rule />
      <TaxSummary lines={note.lines} />
      <Rule />
      <TotalsBlock totals={note.totals} totalLabel="Credit total" />
      <Rule />
      <Settlement note={note} />
    </div>
  );
}

function CreditNoteViewA4({ note }: { note: CreditNote }) {
  return (
    <div>
      <StoreHeader
        header={note.header}
        title="Credit note"
        numberLabel="Credit note No."
        number={note.credit_note_number}
        dateText={formatIndiaDateTime(note.created_at)}
        extra={againstText(note.against)}
      />
      <BuyerBlock buyer={note.buyer} place={note.place_of_supply} />
      <A4LineTable lines={note.lines} note={(line) => CONDITION_NAMES[line.condition]} />
      <div style={{ display: "flex", justifyContent: "space-between", gap: "10mm", marginTop: "3mm" }}>
        <div style={{ flex: 1 }}>
          <Settlement note={note} />
        </div>
        <div style={{ width: "75mm" }}>
          <TotalsBlock totals={note.totals} totalLabel="Credit total" />
        </div>
      </div>
    </div>
  );
}

interface CreditNotePrintSheetProps {
  note: CreditNote;
  size: PrintSize;
  /** Called once the browser's print window has closed */
  onDone: () => void;
}

/** A print-only credit note at real size (80 mm roll or A4), portaled to <body>; opens the print window once mounted. */
export default function CreditNotePrintSheet({ note, size, onDone }: CreditNotePrintSheetProps) {
  return (
    <PrintSheetShell size={size} onDone={onDone}>
      {size === "a4" ? <CreditNoteViewA4 note={note} /> : <CreditNoteView80 note={note} />}
    </PrintSheetShell>
  );
}
