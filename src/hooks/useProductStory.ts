"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { productService, type AddStoryImageRequest } from "@/services/product.service";
import { useToast } from "@/components/ui/toast";
import { productKeys } from "./queryKeys";

/** Under productKeys.all, so a catalogue refresh reloads the story pictures too. */
export const storyImageKeys = {
  product: (productId: string) => [...productKeys.all, "story-images", productId] as const,
};

export const useStoryImages = (productId: string, { enabled = true }: { enabled?: boolean } = {}) =>
  useQuery({
    queryKey: storyImageKeys.product(productId),
    queryFn: () => productService.getStoryImages(productId),
    enabled: enabled && !!productId,
  });

/**
 * Every story write refreshes the pictures and the product (its story_image_count decides
 * the publish check). Returned from onSuccess, so the caller's onSuccess runs once the new
 * list is loaded (no flicker back to the old order).
 */
const useRefreshStory = () => {
  const queryClient = useQueryClient();
  return (productId: string) =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: storyImageKeys.product(productId) }),
      queryClient.invalidateQueries({ queryKey: productKeys.detail(productId) }),
    ]);
};

/** No toast: the story section shows add errors inline with the file name. */
export const useAddStoryImage = () => {
  const refresh = useRefreshStory();
  return useMutation({
    mutationFn: ({ productId, data }: { productId: string; data: AddStoryImageRequest }) =>
      productService.addStoryImage(productId, data),
    onSuccess: (_, { productId }) => refresh(productId),
  });
};

export const useUpdateStoryImage = () => {
  const refresh = useRefreshStory();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ productId, imageId, altText }: { productId: string; imageId: string; altText: string | null }) =>
      productService.updateStoryImage(productId, imageId, altText),
    onSuccess: (_, { productId }) => refresh(productId),
    onError: (error: Error) => toast.error(error?.message || "Failed to save the alt text"),
  });
};

export const useDeleteStoryImage = () => {
  const refresh = useRefreshStory();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ productId, imageId }: { productId: string; imageId: string }) =>
      productService.deleteStoryImage(productId, imageId),
    onSuccess: (_, { productId }) => refresh(productId),
    onError: (error: Error) => toast.error(error?.message || "Failed to delete the picture"),
  });
};

export const useReorderStoryImages = () => {
  const refresh = useRefreshStory();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ productId, imageIds }: { productId: string; imageIds: string[] }) =>
      productService.reorderStoryImages(productId, imageIds),
    onSuccess: (_, { productId }) => refresh(productId),
    onError: (error: Error) => toast.error(error?.message || "Failed to reorder the pictures"),
  });
};
