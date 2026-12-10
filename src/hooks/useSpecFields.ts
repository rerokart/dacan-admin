"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { specFieldsService } from "@/services/specFields.service";
import { productKeys, specFieldKeys } from "./queryKeys";
import { useToast } from "@/components/ui/toast";

/** Hardware fields with their pick lists. Settings passes includeHidden. */
export const useSpecFields = (includeHidden = false, enabled = true) =>
  useQuery({
    queryKey: specFieldKeys.list(includeHidden),
    queryFn: () => specFieldsService.list(includeHidden),
    staleTime: 60_000,
    enabled,
  });

/** "+ Add new..." on the product form and "Add value" in Settings. */
export const useAddSpecValue = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ fieldKey, value }: { fieldKey: string; value: string }) =>
      specFieldsService.addValue(fieldKey, value),
    onSuccess: ({ value, created }) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      toast.success(created ? `${value.value} added to the list` : `${value.value} is already in the list`);
    },
    onError: (error: Error) => toast.error(error?.message || "Failed to add the value"),
  });
};

export const useUpdateSpecValue = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: { value?: string; is_active?: boolean } }) =>
      specFieldsService.updateValue(id, data),
    onSuccess: ({ renamed }) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      if (renamed) {
        // Products and their variant names changed on the server.
        queryClient.invalidateQueries({ queryKey: productKeys.all });
        const products = renamed.specifications + renamed.option_values;
        toast.success(
          products ? `Renamed. Updated on ${products} product field${products === 1 ? "" : "s"}` : "Renamed"
        );
      } else {
        toast.success("Value updated");
      }
    },
    onError: (error: Error) => toast.error(error?.message || "Failed to update the value"),
  });
};

export const useReorderSpecValues = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ fieldKey, ids }: { fieldKey: string; ids: string[] }) =>
      specFieldsService.reorder(fieldKey, ids),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: specFieldKeys.all }),
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      toast.error(error?.message || "Failed to save the order");
    },
  });
};
