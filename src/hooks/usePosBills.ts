"use client";

import { useMutation, useQuery, useQueryClient, type Query } from "@tanstack/react-query";
import { posBillsService, type BillListParams, type BillListResponse } from "@/services/posBills.service";
import { useToast } from "@/components/ui/toast";
import { posBillKeys } from "./queryKeys";
import { orderKeys } from "./useOrders";

// The Sales list, one bill, its PDF and the same-day cancel. Email bill keeps its hook in usePOS.ts
// (the done screen's window uses it) and is re-exported here for the Sales page.
export { useEmailBill } from "./usePOS";

type BillListQuery = Query<BillListResponse, Error, BillListResponse, ReturnType<typeof posBillKeys.list>>;

/**
 * The Sales list for one set of filters; the previous page stays on screen while the next loads.
 * `refetchInterval` lets the page ask again while it waits for the server to answer.
 */
export const usePosBills = (
  params: BillListParams,
  refetchInterval?: number | false | ((query: BillListQuery) => number | false)
) =>
  useQuery({
    queryKey: posBillKeys.list(params),
    queryFn: () => posBillsService.listBills(params),
    placeholderData: (previous) => previous,
    refetchInterval,
  });

/** One bill for the bill window; off while no bill is open. */
export const usePosBill = (id: string | null) =>
  useQuery({
    queryKey: posBillKeys.detail(id ?? ""),
    queryFn: () => posBillsService.getBill(id as string),
    enabled: !!id,
  });

/** Download PDF. A failure shows the server's message as a toast. */
export const useDownloadBillPdf = () => {
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, number }: { id: string; number: string }) => posBillsService.downloadBillPdf(id, number),
    onError: (error: Error) => {
      toast.error(error?.message || "Couldn't download the PDF. Try again.");
    },
  });
};

/**
 * Cancel a bill. No error toast: the cancel window shows the server's message (another day, a return,
 * already cancelled). Refreshes the Sales list, the bill and the order pages.
 */
export const useCancelBill = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => posBillsService.cancelBill(id, reason),
    onSuccess: (bill, { id }) => {
      queryClient.setQueryData(posBillKeys.detail(id), bill);
      queryClient.invalidateQueries({ queryKey: posBillKeys.lists() });
      queryClient.invalidateQueries({ queryKey: posBillKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
      toast.success(`Bill ${bill.invoice_number || bill.order_number} cancelled`);
    },
  });
};
