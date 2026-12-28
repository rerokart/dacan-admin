"use client";

import React from "react";
import Badge from "@/components/ui/badge/Badge";
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table";
import type { BillListRow } from "@/services/posBills.service";
import { formatIndiaDateTime } from "@/utils/indiaTime";
import { rupees } from "../print/billText";
import { paymentMethodsText } from "./billActions";

const TH = "px-4 py-2.5 text-sm font-medium text-gray-500 dark:text-gray-400";
const TD = "px-4 py-2.5 text-sm text-gray-700 dark:text-gray-300";

interface BillsTableProps {
  bills: BillListRow[];
  onOpen: (id: string) => void;
}

/** The Sales list: one row per counter bill, newest first. A row opens the bill window. */
export default function BillsTable({ bills, onOpen }: BillsTableProps) {
  return (
    <Table>
      <TableHeader className="border-b border-gray-200 dark:border-gray-800">
        <TableRow>
          <TableCell isHeader className={`${TH} text-left`}>Invoice No.</TableCell>
          <TableCell isHeader className={`${TH} text-left`}>Time</TableCell>
          <TableCell isHeader className={`${TH} text-left`}>Customer</TableCell>
          <TableCell isHeader className={`${TH} text-center`}>Items</TableCell>
          <TableCell isHeader className={`${TH} text-right`}>Total</TableCell>
          <TableCell isHeader className={`${TH} text-left`}>Payment</TableCell>
          <TableCell isHeader className={`${TH} text-left`}>Status</TableCell>
          <TableCell isHeader className={`${TH} text-left`}>Returns</TableCell>
        </TableRow>
      </TableHeader>
      <TableBody>
        {bills.map((bill) => {
          const customerName = bill.customer?.full_name?.trim() || null;
          return (
            // The whole row opens the bill; the invoice number is the button for the keyboard.
            <tr
              key={bill.id}
              onClick={() => onOpen(bill.id)}
              className="cursor-pointer border-b border-gray-100 hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-white/[0.03]"
            >
              <TableCell className="px-4 py-2.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpen(bill.id);
                  }}
                  className="text-left text-sm font-medium text-brand-600 hover:underline dark:text-brand-400"
                >
                  {bill.invoice_number ?? bill.order_number}
                </button>
                {!bill.invoice_number && <p className="text-xs text-gray-400">Order No. (older bill)</p>}
              </TableCell>
              <TableCell className={`${TD} whitespace-nowrap`}>
                {formatIndiaDateTime(bill.created_at)}
              </TableCell>
              <TableCell className={TD}>
                {bill.customer ? (
                  <>
                    <p>{customerName ?? "-"}</p>
                    {bill.customer.mobile && <p className="text-xs text-gray-500">{bill.customer.mobile}</p>}
                  </>
                ) : (
                  <span className="text-gray-500">Walk-in</span>
                )}
              </TableCell>
              <TableCell className={`${TD} text-center`}>
                {bill.items}
              </TableCell>
              <TableCell className={`${TD} whitespace-nowrap text-right font-medium text-gray-900 dark:text-white`}>
                {rupees(bill.total)}
              </TableCell>
              <TableCell className={TD}>
                {paymentMethodsText(bill.payment_methods)}
              </TableCell>
              <TableCell className="px-4 py-2.5">
                {bill.status === "cancelled" ? (
                  <Badge size="sm" color="error">Cancelled</Badge>
                ) : (
                  <Badge size="sm" color="success">Completed</Badge>
                )}
              </TableCell>
              <TableCell className={`${TD} whitespace-nowrap`}>
                {bill.credit_notes.length > 0 ? bill.credit_notes.join(", ") : "-"}
              </TableCell>
            </tr>
          );
        })}
      </TableBody>
    </Table>
  );
}
