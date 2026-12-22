"use client";

import { useMemo, useState } from "react";
import { useReorderStoryImages } from "@/hooks/useProductStory";
import type { StoryImage } from "@/services/product.service";
import { moveId } from "./storyRules";

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** Story picture order with an optimistic reorder (arrows or drag and drop). */
export function useStoryOrder(productId: string, serverImages: StoryImage[]) {
  const { mutate: reorder } = useReorderStoryImages();
  // Order shown while a reorder is saved; ignored once the picture set changes.
  const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const images = useMemo(() => {
    const ids = serverImages.map((i) => i.id);
    if (!pendingOrder || !sameIds(pendingOrder, ids)) return serverImages;
    const byId = new Map(serverImages.map((i) => [i.id, i]));
    return pendingOrder.map((id) => byId.get(id) as StoryImage);
  }, [serverImages, pendingOrder]);

  const save = (ids: string[]) => {
    if (ids.every((id, i) => id === images[i]?.id)) return;
    setPendingOrder(ids);
    reorder(
      { productId, imageIds: ids },
      { onSuccess: () => setPendingOrder(null), onError: () => setPendingOrder(null) }
    );
  };

  const moveBy = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= images.length) return;
    save(moveId(images.map((i) => i.id), index, target));
  };

  const handleDrop = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const ids = images.map((i) => i.id);
    save(moveId(ids, ids.indexOf(dragId), ids.indexOf(targetId)));
    setDragId(null);
  };

  return { images, dragId, setDragId, moveBy, handleDrop };
}
