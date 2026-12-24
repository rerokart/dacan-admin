"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  specFieldsService,
  type CreateSpecFieldRequest,
  type UpdateSpecFieldRequest,
} from "@/services/specFields.service";
import { productKeys, specFieldKeys } from "./queryKeys";
import { useToast } from "@/components/ui/toast";

/** Every specification field (hidden custom fields too) with its pick list, plus
 *  groups and unit families. Settings passes includeHidden (hidden values too). */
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

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Settings: add a custom field. */
export const useCreateSpecField = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (data: CreateSpecFieldRequest) => specFieldsService.createField(data),
    onSuccess: (field) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      toast.success(`${field.label} added`);
    },
    onError: (error: Error) => toast.error(error?.message || "Failed to add the field"),
  });
};

/** Settings: rename, move, units, hide / show a custom field. */
export const useUpdateSpecField = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ fieldKey, data }: { fieldKey: string; data: UpdateSpecFieldRequest }) =>
      specFieldsService.updateField(fieldKey, data),
    onSuccess: ({ field, renamed }, { data }) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      if (renamed) {
        // Specification rows, option names and variant names changed on the server.
        queryClient.invalidateQueries({ queryKey: productKeys.all });
        const rows = renamed.specifications + renamed.options;
        toast.success(rows ? `${field.label} saved. Updated on ${plural(rows, "product field")}` : `${field.label} saved`);
      } else if (data.is_active !== undefined && Object.keys(data).length === 1) {
        toast.success(data.is_active ? `${field.label} is shown again` : `${field.label} is hidden`);
      } else {
        toast.success(`${field.label} saved`);
      }
    },
    onError: (error: Error) => toast.error(error?.message || "Failed to save the field"),
  });
};

/**
 * Settings: delete an unused custom field. No error toast: a 409 ("used by N
 * products; hide it instead") is shown in the delete dialog with a Hide button.
 */
export const useDeleteSpecField = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (fieldKey: string) => specFieldsService.deleteField(fieldKey),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      toast.success("Field deleted");
    },
  });
};

/** Settings: order of the custom fields (every custom key once). */
export const useReorderSpecFields = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (keys: string[]) => specFieldsService.reorderFields(keys),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: specFieldKeys.all }),
    onError: (error: Error) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      toast.error(error?.message || "Failed to save the order");
    },
  });
};

/** Settings: rename a custom group (a name of another group merges into it). */
export const useRenameSpecGroup = () => {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => specFieldsService.renameGroup(from, to),
    onSuccess: (renamed) => {
      queryClient.invalidateQueries({ queryKey: specFieldKeys.all });
      // Group names on specification rows changed on the server.
      if (renamed.specifications) queryClient.invalidateQueries({ queryKey: productKeys.all });
      toast.success(`Group renamed (${plural(renamed.fields, "field")})`);
    },
    onError: (error: Error) => toast.error(error?.message || "Failed to rename the group"),
  });
};
