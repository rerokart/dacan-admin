"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import {
  posReturnsService,
  type CreateReturnRequest,
  type ReturnListParams,
  type ReturnListResponse,
  type ReturnQuoteRequest,
} from "@/services/posReturns.service";
import { useToast } from "@/components/ui/toast";
import { invalidateCatalog } from "./catalogInvalidation";
import { posBillKeys, posReturnKeys } from "./queryKeys";
import { orderKeys } from "./useOrders";

const QUOTE_DEBOUNCE_MS = 300;

const returnListKey = (params: ReturnListParams) => [...posReturnKeys.lists(), params] as const;

type ReturnListQuery = Query<ReturnListResponse, Error, ReturnListResponse, ReturnType<typeof returnListKey>>;

/**
 * The Returns list for one set of filters; the previous page stays on screen while the next loads.
 * `refetchInterval` lets the page ask again while it waits for the server to answer.
 */
export const usePosReturnsList = (
  params: ReturnListParams,
  refetchInterval?: number | false | ((query: ReturnListQuery) => number | false)
) =>
  useQuery({
    queryKey: returnListKey(params),
    queryFn: () => posReturnsService.listReturns(params),
    placeholderData: (previous) => previous,
    refetchInterval,
  });

/** One credit note (print shape) for a reprint; off while `id` is null. */
export const usePosReturn = (id: string | null) =>
  useQuery({
    queryKey: posReturnKeys.detail(id ?? ""),
    queryFn: () => posReturnsService.getReturn(id as string),
    enabled: !!id,
  });

/** Download PDF of a credit note. A failure shows the server's message as a toast. */
export const useDownloadReturnPdf = () => {
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, number }: { id: string; number: string }) => posReturnsService.downloadReturnPdf(id, number),
    onError: (error: Error) => {
      toast.error(error?.message || "Couldn't download the PDF. Try again.");
    },
  });
};

/**
 * The return quote for the screen's current lines (and exchange items), asked 300 ms after the last
 * change. `body` null (nothing picked, or a quantity box with a problem) asks nothing. `isStale` is
 * true while the quote on screen belongs to an older body.
 */
export const useReturnQuote = (body: ReturnQuoteRequest | null) => {
  const liveKey = JSON.stringify(body);
  const [debounced, setDebounced] = useState<{ key: string; body: ReturnQuoteRequest | null }>({ key: liveKey, body });
  useEffect(() => {
    if (debounced.key === liveKey) return;
    const timer = setTimeout(() => setDebounced({ key: liveKey, body }), QUOTE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [liveKey, body, debounced.key]);

  const query = useQuery({
    queryKey: posReturnKeys.quote(debounced.body),
    queryFn: () => posReturnsService.quoteReturn(debounced.body as ReturnQuoteRequest),
    enabled: !!debounced.body,
    retry: false,
  });
  return { ...query, isStale: !!body && debounced.key !== liveKey };
};

/**
 * Save a return. No error toast: the screen shows the server's message and keeps the return key.
 * A saved return refreshes the bill, the Sales list, the returns list, the order pages and stock.
 */
export const useCreateReturn = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (body: CreateReturnRequest) => posReturnsService.createReturn(body),
    onSuccess: ({ credit_note, exchange_bill, replay }, body) => {
      queryClient.invalidateQueries({ queryKey: posBillKeys.detail(body.order_id) });
      queryClient.invalidateQueries({ queryKey: posBillKeys.lists() });
      queryClient.invalidateQueries({ queryKey: posReturnKeys.all });
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(body.order_id) });
      if (exchange_bill) queryClient.invalidateQueries({ queryKey: posBillKeys.detail(exchange_bill.id) });
      invalidateCatalog(queryClient);
      const number = credit_note.credit_note_number;
      toast.success(replay ? `Credit note ${number} was already saved` : `Credit note ${number} saved`);
    },
  });
};
