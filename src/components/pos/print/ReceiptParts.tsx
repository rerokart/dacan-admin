"use client";

// Shared pieces of the printed bill and credit note: the print-only sheet, the store header,
// the buyer block, money rows and the CANCELLED mark. Plain black on white, real size.
import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import type { Buyer, BillCustomer, BillPayment, BillTotals, InvoiceHeader, PlaceOfSupply } from "@/services/posBills.service";
import { formatQuantity } from "@/utils/quantity";
import { RECEIPT_CLASS, receiptPageCss, type PrintSize } from "./receiptCss";
import { buyerLines, paymentText, placeOfSupplyText, rupees, taxByRate } from "./billText";

const CONTAINER_ID = "rk-receipt-print";

interface PrintSheetShellProps {
  size: PrintSize;
  /** Called once the browser's print window has closed */
  onDone: () => void;
  children: React.ReactNode;
}

/**
 * A print-only copy put straight under <body>, like the label sheet: hidden on screen; when
 * printing, everything else is hidden and the page follows `receiptPageCss`. Opens the print
 * window once, as soon as it is mounted.
 */
export function PrintSheetShell({ size, onDone, children }: PrintSheetShellProps) {
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      doneRef.current();
    };
    window.addEventListener("afterprint", finish);
    // Let the barcode picture load before the print window takes its snapshot.
    const timer = window.setTimeout(() => {
      window.print();
      // Most browsers block on print(); the afterprint event covers the rest.
      finish();
    }, 300);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", finish);
    };
  }, []);

  const css = `
    #${CONTAINER_ID} { display: none; }
    @media print {
      ${receiptPageCss(size)}
      html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; overflow: visible !important; height: auto !important; }
      body > *:not(#${CONTAINER_ID}) { display: none !important; }
      #${CONTAINER_ID} { display: block !important; }
      #${CONTAINER_ID} * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      #${CONTAINER_ID} .rk-keep { break-inside: avoid; page-break-inside: avoid; }
      #${CONTAINER_ID} thead { display: table-header-group; }
    }
  `;

  return createPortal(
    <div id={CONTAINER_ID} aria-hidden="true">
      <style>{css}</style>
      <div
        className={RECEIPT_CLASS}
        style={{
          background: "#fff",
          color: "#000",
          fontFamily: "Arial, Helvetica, sans-serif",
          fontSize: size === "a4" ? "10pt" : "8.5pt",
          lineHeight: 1.3,
        }}
      >
        <div className="rk-content">{children}</div>
      </div>
    </div>,
    document.body
  );
}

const textLines = (value: string | null | undefined) =>
  (value ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

interface StoreHeaderProps {
  header: InvoiceHeader;
  title: string;
  /** "Invoice No." (old bills: "Order No."), or "Credit note No." */
  numberLabel: string;
  number: string;
  dateText: string;
  extra?: string | null;
  align?: "center" | "left";
}

/** Store name, address, phone and GSTIN from the document's own header copy, then title, number and date. */
export function StoreHeader({ header, title, numberLabel, number, dateText, extra, align = "center" }: StoreHeaderProps) {
  return (
    <div style={{ textAlign: align }} className="rk-keep">
      <div style={{ fontSize: "1.35em", fontWeight: 700 }}>{header.store_name}</div>
      {textLines(header.store_address).map((line, i) => (
        <div key={i}>{line}</div>
      ))}
      {header.store_phone && <div>Phone: {header.store_phone}</div>}
      {header.gstin && <div>GSTIN: {header.gstin}</div>}
      <div style={{ fontSize: "1.15em", fontWeight: 700, marginTop: "1.5mm" }}>{title}</div>
      <div>
        {numberLabel} <strong>{number}</strong>
      </div>
      <div>{dateText}</div>
      {extra && <div>{extra}</div>}
    </div>
  );
}

/** The buyer block from the document's copy, then the place of supply. */
export function BuyerBlock({
  buyer,
  customer,
  place,
}: {
  buyer: Buyer | null;
  customer?: BillCustomer | null;
  place: PlaceOfSupply | null;
}) {
  const lines = buyerLines({ buyer, customer });
  const supply = placeOfSupplyText(place);
  return (
    <div className="rk-keep" style={{ marginTop: "2mm", wordBreak: "break-word" }}>
      <div style={{ fontWeight: 700 }}>Bill to</div>
      {lines.map((line, i) => (
        <div key={i}>{line}</div>
      ))}
      {supply && <div style={{ marginTop: "1mm" }}>{supply}</div>}
    </div>
  );
}

export const Rule = () => <div style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />;

/** One label / amount row; `strong` for the total. */
export function MoneyRow({ label, amount, strong, text }: { label: string; amount?: number; strong?: boolean; text?: string }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "2mm", fontWeight: strong ? 700 : 400, fontSize: strong ? "1.15em" : undefined }}>
      <span>{label}</span>
      <span style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{text ?? rupees(amount)}</span>
    </div>
  );
}

/** A large "CANCELLED" mark and the reason, for reprints of a cancelled bill. */
export function CancelledMark({ reason }: { reason: string | null | undefined }) {
  return (
    <div className="rk-keep" style={{ textAlign: "center", margin: "2mm 0" }}>
      <div
        style={{
          display: "inline-block",
          border: "2px solid #000",
          padding: "1mm 4mm",
          fontSize: "2em",
          fontWeight: 700,
          letterSpacing: "0.15em",
        }}
      >
        CANCELLED
      </div>
      {reason && <div style={{ marginTop: "1mm" }}>Reason: {reason}</div>}
    </div>
  );
}

/** "Brass / 50 mm" after the product name, when the line has an option. */
export const itemName = (line: { product_name: string; variant_name?: string | null }) =>
  line.variant_name ? `${line.product_name} (${line.variant_name})` : line.product_name;

export const percent = (rate: number | null | undefined) => `${Number(rate) || 0}%`;

const nonZero = (value: number | null | undefined) => Math.round((Number(value) || 0) * 100) !== 0;

/** Subtotal, coupon discount, taxable value, CGST, SGST, round off (when not 0) and the total. */
export function TotalsBlock({ totals, totalLabel = "Total" }: { totals: Partial<BillTotals> & { total_amount: number }; totalLabel?: string }) {
  return (
    <div className="rk-keep">
      {totals.subtotal != null && <MoneyRow label="Subtotal" amount={totals.subtotal} />}
      {nonZero(totals.discount_amount) && (
        <MoneyRow
          label={totals.coupon_code ? `Coupon discount (${totals.coupon_code})` : "Coupon discount"}
          text={`\u2212${rupees(totals.discount_amount)}`}
        />
      )}
      {totals.taxable_amount != null && <MoneyRow label="Taxable value" amount={totals.taxable_amount} />}
      {totals.cgst_amount != null && <MoneyRow label="CGST" amount={totals.cgst_amount} />}
      {totals.sgst_amount != null && <MoneyRow label="SGST" amount={totals.sgst_amount} />}
      {nonZero(totals.round_off) && <MoneyRow label="Round off" amount={totals.round_off} />}
      <MoneyRow label={totalLabel} amount={totals.total_amount} strong />
    </div>
  );
}

/** Each payment with its reference, then "Cash received" and "Change" when cash was taken. */
export function PaymentsBlock({
  payments,
  cashReceived,
  changeGiven,
}: {
  payments: BillPayment[];
  cashReceived: number | null;
  changeGiven: number | null;
}) {
  if (payments.length === 0 && cashReceived == null) return null;
  return (
    <div className="rk-keep">
      <div style={{ fontWeight: 700 }}>Payments</div>
      {payments.map((payment, i) => (
        <div key={i}>{paymentText(payment)}</div>
      ))}
      {cashReceived != null && <MoneyRow label="Cash received" amount={cashReceived} />}
      {cashReceived != null && <MoneyRow label="Change" amount={changeGiven ?? 0} />}
    </div>
  );
}

type TaxLine = { gst_rate: number | null; taxable_value: number; cgst_amount: number; sgst_amount: number };

/** The tax summary of the 80 mm layout: taxable value, CGST and SGST per GST rate. */
export function TaxSummary({ lines }: { lines: TaxLine[] }) {
  const rows = taxByRate(lines);
  if (rows.length === 0) return null;
  const cell: React.CSSProperties = { textAlign: "right", padding: "0 0 0 1mm", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
  return (
    <table className="rk-keep" style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9em" }}>
      <thead>
        <tr>
          <th style={{ textAlign: "left", fontWeight: 700 }}>GST</th>
          <th style={{ ...cell, fontWeight: 700 }}>Taxable</th>
          <th style={{ ...cell, fontWeight: 700 }}>CGST</th>
          <th style={{ ...cell, fontWeight: 700 }}>SGST</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.rate}>
            <td>{percent(row.rate)}</td>
            <td style={cell}>{rupees(row.taxable)}</td>
            <td style={cell}>{rupees(row.cgst)}</td>
            <td style={cell}>{rupees(row.sgst)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The A4 table: HSN, quantity, rate, GST %, taxable value, CGST, SGST and total per line. */
export function A4LineTable<
  L extends TaxLine & {
    product_name: string;
    variant_name?: string | null;
    hsn_code: string | null;
    quantity: number;
    unit_of_measure?: string | null;
    unit_price: number;
    line_total: number;
  },
>({ lines, note }: { lines: L[]; note?: (line: L) => string | null }) {
  const th: React.CSSProperties = { border: "1px solid #000", padding: "1mm", fontWeight: 700, textAlign: "right", whiteSpace: "nowrap" };
  const td: React.CSSProperties = { border: "1px solid #000", padding: "1mm", textAlign: "right", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" };
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", marginTop: "3mm", fontSize: "0.9em" }}>
      <thead>
        <tr>
          <th style={{ ...th, textAlign: "left" }}>#</th>
          <th style={{ ...th, textAlign: "left" }}>Item</th>
          <th style={th}>HSN</th>
          <th style={th}>Qty</th>
          <th style={th}>Rate</th>
          <th style={th}>GST %</th>
          <th style={th}>Taxable</th>
          <th style={th}>CGST</th>
          <th style={th}>SGST</th>
          <th style={th}>Total</th>
        </tr>
      </thead>
      <tbody>
        {lines.map((line, i) => {
          const extra = note?.(line);
          return (
            <tr key={i} className="rk-keep">
              <td style={{ ...td, textAlign: "left" }}>{i + 1}</td>
              <td style={{ ...td, textAlign: "left", whiteSpace: "normal", wordBreak: "break-word" }}>
                {itemName(line)}
                {extra && <div style={{ fontWeight: 700 }}>{extra}</div>}
              </td>
              <td style={td}>{line.hsn_code ?? ""}</td>
              <td style={td}>{formatQuantity(line.quantity, line.unit_of_measure)}</td>
              <td style={td}>{rupees(line.unit_price)}</td>
              <td style={td}>{percent(line.gst_rate)}</td>
              <td style={td}>{rupees(line.taxable_value)}</td>
              <td style={td}>{rupees(line.cgst_amount)}</td>
              <td style={td}>{rupees(line.sgst_amount)}</td>
              <td style={td}>{rupees(line.line_total)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
