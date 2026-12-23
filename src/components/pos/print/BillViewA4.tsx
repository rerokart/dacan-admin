import React from "react";
import type { Bill } from "@/services/posBills.service";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import InvoiceBarcode from "./InvoiceBarcode";
import { invoiceTitle } from "./billText";
import { A4LineTable, BuyerBlock, CancelledMark, PaymentsBlock, StoreHeader, TotalsBlock } from "./ReceiptParts";

/** The bill on A4: header, buyer block, a table with CGST and SGST per line, totals and payments. */
export default function BillViewA4({ bill }: { bill: Bill }) {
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
      <BuyerBlock buyer={bill.buyer} customer={bill.customer} place={bill.place_of_supply} />
      <A4LineTable lines={bill.lines} note={(line) => (line.is_returnable ? null : "No return")} />
      <div style={{ display: "flex", justifyContent: "space-between", gap: "10mm", marginTop: "3mm" }}>
        <div style={{ flex: 1 }}>
          <PaymentsBlock payments={bill.payments} cashReceived={bill.cash_received} changeGiven={bill.change_given} />
        </div>
        <div style={{ width: "75mm" }}>
          <TotalsBlock totals={bill.totals} />
        </div>
      </div>
      {bill.header.invoice_footer && <div style={{ textAlign: "center", marginTop: "5mm" }}>{bill.header.invoice_footer}</div>}
      <InvoiceBarcode value={bill.invoice_number} maxWidth="80mm" />
    </div>
  );
}
