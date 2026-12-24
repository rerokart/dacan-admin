"use client";

import React, { useState } from "react";
import Link from "next/link";
import PageBreadcrumb from "@/components/common/PageBreadCrumb";
import PermissionGuard from "@/components/auth/PermissionGuard";
import Can from "@/components/auth/Can";
import Input from "@/components/form/input/InputField";
import Label from "@/components/form/Label";
import Pager from "@/components/inventory/Pager";
import ReturnsTable from "@/components/pos/returns/ReturnsTable";
import { rollTodayFilters, searchFilters } from "@/components/pos/sales/billActions";
import { isNoAnswer } from "@/components/pos/saleKey";
import { useIndiaToday } from "@/hooks/useIndiaToday";
import { usePosReturnsList } from "@/hooks/usePosReturns";
import type { ReturnListParams } from "@/services/posReturns.service";
import { ROUTES } from "@/utils/constants/NavigationRoutes";
import { indiaToday } from "@/utils/indiaTime";

const PAGE_SIZE = 20;

interface Filters {
  q: string;
  date_from: string;
  date_to: string;
}

const noAnswerText = "No answer from the server. Check the connection.";

function ReturnsPageContent() {
  const [searchText, setSearchText] = useState("");
  // Today in India by default; a search looks on every day, as the Sales list.
  const [filters, setFilters] = useState<Filters>(() => searchFilters("", indiaToday()));
  // A list left on today moves to the new India day after midnight (not a search or picked dates).
  const today = useIndiaToday((previous, next) => setFilters((prev) => rollTodayFilters(prev, previous, next)));
  const filterKey = JSON.stringify(filters);
  // The page belongs to one set of filters; any change starts at page 1.
  const [pageState, setPageState] = useState({ key: filterKey, page: 1 });
  const page = pageState.key === filterKey ? pageState.page : 1;

  const params: ReturnListParams = {
    q: filters.q || undefined,
    date_from: filters.date_from || undefined,
    date_to: filters.date_to || undefined,
    page,
    limit: PAGE_SIZE,
  };
  // After a request with no answer the list asks again every 5 s, so it fills in when the server is back.
  const { data, isLoading, error } = usePosReturnsList(params, (query) => {
    const { error: failure, errorUpdatedAt, dataUpdatedAt } = query.state;
    return failure && isNoAnswer(failure) && errorUpdatedAt > dataUpdatedAt ? 5000 : false;
  });

  const returns = data?.returns ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const setFilter = <K extends keyof Filters>(key: K, value: Filters[K]) =>
    setFilters((prev) => ({ ...prev, [key]: value }));

  const runSearch = (text: string) => {
    setSearchText(text);
    setFilters(searchFilters(text, today));
  };

  const allDays = !filters.date_from && !filters.date_to;
  const errorText = (failure: Error) =>
    isNoAnswer(failure) ? noAnswerText : failure.message || "Failed to load returns. Please try again.";

  return (
    <div>
      <PageBreadcrumb pageTitle="POS returns" />

      <div className="mb-4 flex justify-end">
        <Can permission="pos.return">
          <Link
            href={ROUTES.POS_RETURNS_NEW}
            className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600"
          >
            New return
          </Link>
        </Can>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="xl:col-span-2">
          <Label htmlFor="returns-search">Search</Label>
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
                id="returns-search"
                placeholder="Credit note, invoice, phone or name"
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
          <Label htmlFor="returns-from">From</Label>
          <Input
            id="returns-from"
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilter("date_from", e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="returns-to">To</Label>
          <Input
            id="returns-to"
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilter("date_to", e.target.value)}
          />
        </div>
      </div>
      {allDays && (
        <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
          {filters.q ? "Searching returns of every day." : "No dates chosen: showing today's returns."}
        </p>
      )}

      <div className="rounded-2xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-white/[0.03]">
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
            </div>
          ) : error && !data ? (
            <div className="py-12 text-center text-red-500">{errorText(error)}</div>
          ) : returns.length === 0 ? (
            <div className="py-12 text-center text-gray-500">No returns match these filters</div>
          ) : (
            <ReturnsTable returns={returns} />
          )}
        </div>
        {error && data && (
          <p className="border-t border-gray-200 px-6 py-3 text-sm text-red-600 dark:border-gray-800">
            {errorText(error)}
          </p>
        )}
        <Pager page={page} totalPages={totalPages} onPage={(p) => setPageState({ key: filterKey, page: p })} />
      </div>
    </div>
  );
}

export default function PosReturnsPage() {
  return (
    <PermissionGuard permission="pos.view">
      <ReturnsPageContent />
    </PermissionGuard>
  );
}
