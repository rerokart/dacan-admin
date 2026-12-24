import type { QueryClient } from "@tanstack/react-query";
import { invalidateCatalog } from "./catalogInvalidation";
import {
  dashboardKeys,
  orderKeys,
  posBillKeys,
  posKeys,
  posReportKeys,
  posReturnKeys,
} from "./queryKeys";

/**
 * After a POS sale, a bill cancel or a return: stock, the POS search, the order and bill
 * lists, the returns list, daily sales and the dashboard all change, so refresh them together.
 * `ids` are the bills (orders) touched; each gets its order and bill detail refreshed.
 * Missing ids (null, undefined, "") are skipped.
 */
export const invalidateAfterPosChange = (
  queryClient: QueryClient,
  ids: ReadonlyArray<string | null | undefined> = []
) => {
  invalidateCatalog(queryClient);
  queryClient.invalidateQueries({ queryKey: posKeys.productSearches() });
  queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
  queryClient.invalidateQueries({ queryKey: posBillKeys.lists() });
  queryClient.invalidateQueries({ queryKey: posReturnKeys.lists() });
  queryClient.invalidateQueries({ queryKey: posReportKeys.all });
  queryClient.invalidateQueries({ queryKey: dashboardKeys.overview() });
  queryClient.invalidateQueries({ queryKey: dashboardKeys.salesChart() });
  for (const id of new Set(ids)) {
    if (!id) continue;
    queryClient.invalidateQueries({ queryKey: orderKeys.detail(id) });
    queryClient.invalidateQueries({ queryKey: posBillKeys.detail(id) });
  }
};
