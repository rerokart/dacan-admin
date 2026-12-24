"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posReturnsService, type CreateReturnRequest, type ReturnQuoteRequest } from "@/services/posReturns.service";
import { useToast } from "@/components/ui/toast";
import { invalidateCatalog } from "./catalogInvalidation";
import { posBillKeys, posReturnKeys } from "./queryKeys";
import { orderKeys } from "./useOrders";

const QUOTE_DEBOUNCE_MS = 300;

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
