"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { posReportsService } from "@/services/posReports.service";
import {
  posRangeProblem,
  posReportFileName,
  type PosDateRange,
  type PosReportKey,
} from "@/components/reports/posReportRules";
import { downloadBlob } from "@/utils/helpers/helperfn";
import { useToast } from "@/components/ui/toast";
import { posReportKeys } from "./queryKeys";

/** Daily sales by payment method for a range; off while the range can't be asked for. */
export const usePosDailySales = (range: PosDateRange) =>
  useQuery({
    queryKey: posReportKeys.dailySales(range),
    queryFn: () => posReportsService.getDailySales(range),
    enabled: posRangeProblem(range.date_from, range.date_to) === null,
    placeholderData: (previous) => previous,
  });

/** Downloads one POS report as "pos-<key>-<from>-to-<to>.xlsx". A failure shows the server's message. */
export const useDownloadPosReport = () => {
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ key, range }: { key: PosReportKey; range: PosDateRange }) =>
      posReportsService.downloadPosReport(key, range),
    onSuccess: (blob, { key, range }) => {
      downloadBlob(blob, posReportFileName(key, range.date_from, range.date_to));
      toast.success("Report downloaded");
    },
    // The axios client already turned the server's JSON error body into the message.
    onError: (error: Error) => {
      toast.error(error?.message || "Failed to download the report");
    },
  });
};
