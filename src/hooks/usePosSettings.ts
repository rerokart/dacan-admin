"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  posSettingsService,
  type InvoiceSettingsUpdate,
  type ReturnSettings,
} from "@/services/posSettings.service";
import { usePermissions } from "@/context/AuthContext";
import { posSettingsKeys } from "./queryKeys";
import { useToast } from "@/components/ui/toast";

// The server lets settings.view or pos.view read these (the POS and the Return screen use them too).
const READ_PERMISSIONS = ["settings.view", "pos.view"];

// The counter tab stays open all day: the store GSTIN (the "Add the store GSTIN" strip, the bill
// title) may be saved in another tab, so read it again on focus and every minute (ISSUE-07).
export const INVOICE_SETTINGS_REFRESH_MS = 60_000;

export const useInvoiceSettings = () => {
  const { can } = usePermissions();
  return useQuery({
    queryKey: posSettingsKeys.invoice(),
    queryFn: () => posSettingsService.getInvoiceSettings(),
    enabled: can(READ_PERMISSIONS),
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: INVOICE_SETTINGS_REFRESH_MS,
  });
};

export const useReturnSettings = () => {
  const { can } = usePermissions();
  return useQuery({
    queryKey: posSettingsKeys.returns(),
    queryFn: () => posSettingsService.getReturnSettings(),
    enabled: can(READ_PERMISSIONS),
  });
};

// Errors are not toasted here: the forms show the server's message inline (e.g. the 409 prefix lock).
export const useUpdateInvoiceSettings = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (changes: InvoiceSettingsUpdate) => posSettingsService.updateInvoiceSettings(changes),
    onSuccess: (saved) => {
      queryClient.setQueryData(posSettingsKeys.invoice(), saved);
      queryClient.invalidateQueries({ queryKey: posSettingsKeys.invoice() });
      toast.success("Invoice settings saved");
    },
  });
};

export const useUpdateReturnSettings = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (changes: Partial<ReturnSettings>) => posSettingsService.updateReturnSettings(changes),
    onSuccess: (saved) => {
      queryClient.setQueryData(posSettingsKeys.returns(), saved);
      queryClient.invalidateQueries({ queryKey: posSettingsKeys.returns() });
      toast.success("Return settings saved");
    },
  });
};
