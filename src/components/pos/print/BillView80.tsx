import React from "react";
import type { Bill } from "@/services/posBills.service";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import InvoiceBarcode from "./InvoiceBarcode";
import { invoiceTitle, lineQuantityText, rupees } from "./billText";
import {
  BuyerBlock,
  CancelledMark,
  PaymentsBlock,
  Rule,
  StoreHeader,
  TaxSummary,
  TotalsBlock,
  itemName,
  percent,
} from "./ReceiptParts";

/** The bill on an 80 mm roll: one block per item, then a tax summary per GST rate. */
export default function BillView80({ bill }: { bill: Bill }) {
  const number = bill.invoice_number ?? bill.order_number;
  return (
    <div>
      <StoreHeader
        header={bill.header}
        title={invoiceTitle(bill.header)}
        numberLabel={bill.invoice_number ? "Invoice No." : "Order No."}
        number={number}
        dateText={formatIndiaDateTime(bill.created_at)}
        extra={bill.billed_by ? `Billed by ${bill.billed_by}` : null}
      />
      {bill.status === "cancelled" && <CancelledMark reason={bill.cancel?.reason} />}
      <Rule />
      <BuyerBlock buyer={bill.buyer} customer={bill.customer} place={bill.place_of_supply} />
      <Rule />
      {bill.lines.map((line) => (
        <div key={line.order_item_id} className="rk-keep" style={{ marginBottom: "1.5mm" }}>
          <div style={{ fontWeight: 700, wordBreak: "break-word" }}>{itemName(line)}</div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "2mm" }}>
            <span>{lineQuantityText(line)}</span>
            <span style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{rupees(line.line_total)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", gap: "2mm", fontSize: "0.9em" }}>
            <span>
              {line.hsn_code ? `HSN ${line.hsn_code} · ` : ""}GST {percent(line.gst_rate)} · Taxable {rupees(line.taxable_value)}
            </span>
            {!line.is_returnable && <span style={{ fontWeight: 700, whiteSpace: "nowrap" }}>No return</span>}
          </div>
        </div>
      ))}
      <Rule />
      <TaxSummary lines={bill.lines} />
      <Rule />
      <TotalsBlock totals={bill.totals} />
      <Rule />
      <PaymentsBlock payments={bill.payments} cashReceived={bill.cash_received} changeGiven={bill.change_given} />
      {bill.header.invoice_footer && (
        <>
          <Rule />
          <div style={{ textAlign: "center" }}>{bill.header.invoice_footer}</div>
        </>
      )}
      <InvoiceBarcode value={bill.invoice_number} maxWidth="72mm" />
    </div>
  );
}
