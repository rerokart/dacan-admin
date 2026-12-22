"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { labelsService, type LabelSettingsUpdate } from "@/services/labels.service";
import { withLabelDefaults } from "@/components/products/labels/labelLayout";
import { useToast } from "@/components/ui/toast";

export const labelKeys = {
  all: ["labels"] as const,
  settings: () => [...labelKeys.all, "settings"] as const,
};

/** Label settings with every key filled (defaults for anything the server left out). */
export const useLabelSettings = (options?: { enabled?: boolean }) =>
  useQuery({
    queryKey: labelKeys.settings(),
    queryFn: async () => withLabelDefaults(await labelsService.getSettings()),
    enabled: options?.enabled ?? true,
  });

export const useUpdateLabelSettings = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: (data: LabelSettingsUpdate) => labelsService.updateSettings(data),
    onSuccess: (saved) => {
      queryClient.setQueryData(labelKeys.settings(), withLabelDefaults(saved));
      queryClient.invalidateQueries({ queryKey: labelKeys.settings() });
      toast.success("Label settings saved");
    },
    onError: (error: Error) => {
      toast.error(error?.message || "Failed to save label settings");
    },
  });
};
