"use client";

import React, { Suspense, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Select from "@/components/form/Select";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Pager from "@/components/inventory/Pager";
import BillsTable from "@/components/pos/sales/BillsTable";
import BillWindow from "@/components/pos/sales/BillWindow";
import { PAYMENT_FILTERS, rollTodayFilters, searchFilters } from "@/components/pos/sales/billActions";
import NoInternetBanner from "@/components/pos/NoInternetBanner";
import { isNoAnswer } from "@/components/pos/saleKey";
import { useSalesOnline } from "@/components/pos/useSalesOnline";
import { useIndiaToday } from "@/hooks/useIndiaToday";
import { usePosBills } from "@/hooks/usePosBills";
import type { BillListParams, BillPaymentLabel, BillStatusFilter } from "@/services/posBills.service";
import { indiaToday } from "@/utils/indiaTime";

const PAGE_SIZE = 20;

const STATUS_FILTERS: { value: BillStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

interface Filters {
  q: string;
  date_from: string;
  date_to: string;
  status: BillStatusFilter;
  payment_method: "" | BillPaymentLabel;
}

function SalesPageContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openBillId = searchParams.get("bill");

  const [searchText, setSearchText] = useState("");
  const [filters, setFilters] = useState<Filters>(() => ({
    ...searchFilters("", indiaToday()),
    status: "all",
    payment_method: "",
  }));
  // A list left on today moves to the new India day after midnight (not a search or picked dates).
  const today = useIndiaToday((previous, next) => setFilters((prev) => rollTodayFilters(prev, previous, next)));
  const filterKey = JSON.stringify(filters);
  // The page belongs to one set of filters; any change starts at page 1.
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;

  // Actions that need the server (email, cancel, make return) pause like the POS: when the browser
  // is offline, or after a request with no answer until the list answers again.
  const { browserOnline } = useSalesOnline();
  const [noAnswerAt, setNoAnswerAt] = useState(0);

  const params: BillListParams = {
    q: filters.q || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
    status: filters.status,
    payment_method: filters.payment_method || undefined,
    page,
    limit: PAGE_SIZE,
  };
  // While paused, the list asks again every 5 s, so the page notices when the server is back.
  const { data, isLoading, error, dataUpdatedAt, errorUpdatedAt } = usePosBills(params, (query) => {
    const { error: failure, errorUpdatedAt: failedAt, dataUpdatedAt: answeredAt } = query.state;
    const waitingSince = Math.max(noAnswerAt, failure && isNoAnswer(failure) ? failedAt : 0);
    return waitingSince > answeredAt ? 5000 : false;
  });
  const lastNoAnswer = Math.max(noAnswerAt, error && isNoAnswer(error) ? errorUpdatedAt : 0);
  const online = browserOnline && dataUpdatedAt >= lastNoAnswer;
  const markNoAnswer = () => setNoAnswerAt(Date.now());

  const bills = data?.bills ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const runSearch = (text: string) => {
    setSearchText(text);
    setFilters((prev) => ({ ...prev, ...searchFilters(text, today) }));
  };

  const openBill = (id: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("bill", id);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };
  const closeBill = () => {
    const next = new URLSearchParams(searchParams.toString());
    next.delete("bill");
    const query = next.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const allDays = !filters.date_from && !filters.date_to;

  return (
    <div>
      <PageBreadcrumb pageTitle="POS sales" />
      <NoInternetBanner show={!online} />

      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
        <div className="xl:col-span-2">
          <Label htmlFor="sales-search">Search (scan an invoice barcode or type)</Label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              runSearch(searchText);
            }}
            className="flex gap-2"
          >
            {/* The box takes the row's free width, so the hint is not cut off (QA 2026-12-24 ISSUE-015) */}
            <div className="min-w-0 flex-1">
              <Input
                id="sales-search"
                placeholder="Invoice, order No., phone or name"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-brand-500 px-4 text-sm font-medium text-white hover:bg-brand-600"
            >
              Search
            </button>
            {filters.q && (
              <button
                type="button"
                onClick={() => runSearch("")}
                className="rounded-lg border border-gray-300 px-3 text-sm text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300"
              >
                Clear
              </button>
            )}
          </form>
        </div>
        <div>
          <Label htmlFor="sales-from">From</Label>
          <Input
            id="sales-from"
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilter("date_from", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="sales-to">To</Label>
          <Input id="sales-to" type="date" value={filters.date_to} onChange={(e) => setFilter("date_to", e.target.value)} />
        </div>
        <div>
          <Label htmlFor="sales-status">Status</Label>
          <Select
            id="sales-status"
            options={STATUS_FILTERS}
            value={filters.status}
            onChange={(v) => setFilter("status", v as BillStatusFilter)}
          />
        </div>
        <div>
          <Label htmlFor="sales-payment">Payment</Label>
          <Select
            id="sales-payment"
            options={PAYMENT_FILTERS}
            value={filters.payment_method}
            onChange={(v) => setFilter("payment_method", v as Filters["payment_method"])}
          />
        </div>
      </div>
      {allDays && (
        <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
          {filters.q ? "Searching bills of every day." : "No dates chosen: showing today's bills."}
        </p>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
            </div>
          ) : error && !data ? (
            <div className="py-12 text-center text-red-500">
              {isNoAnswer(error) ? "No answer from the server. Check the connection." : error.message || "Failed to load bills. Please try again."}
            </div>
          ) : bills.length === 0 ? (
            <div className="py-12 text-center text-gray-500">No bills match these filters</div>
          ) : (
            <BillsTable bills={bills} onOpen={openBill} />
          )}
        </div>
        {error && data && (
          <p className="border-t border-gray-200 px-6 py-3 text-sm text-red-600 dark:border-gray-800">
            {isNoAnswer(error) ? "No answer from the server. Check the connection." : error.message}
          </p>
        )}
        <Pager page={page} totalPages={totalPages} onPage={(p) => setPageState({ key: filterKey, page: p })} />
      </div>

      <BillWindow billId={openBillId} onClose={closeBill} online={online} onNoAnswer={markNoAnswer} />
    </div>
  );
}

export default function PosSalesPage() {
  return (
    <PermissionGuard permission="pos.view">
      <Suspense fallback={null}>
        <SalesPageContent />
      </Suspense>
    </PermissionGuard>
  );
}
