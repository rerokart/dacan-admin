"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useUploadProductImage } from "@/hooks/useProducts";
import { MAX_IMAGES } from "@/utils/productRules";
import {
  type DraftImage,
  createBlocker,
  draftSlotsLeft,
  moveDraft,
  removeDraft,
  setDraftAlt,
  starDraft,
  toCreateImages,
} from "./draftImages";
import { useCropper } from "./useCropper";
import { fileProblem, splitUpload, toFormData } from "./useImageUpload";

/**
 * Photos picked on Add Product. Each file goes through the square crop window and is uploaded
 * straight away (the next crop opens meanwhile); the uploaded ones go with the create request.
 * Lives in the product form, so the list and running uploads survive tab switches.
 */
export function useDraftImages() {
  const { crop, cropModal } = useCropper({ aspect: 1, kind: "gallery" });
  const { mutateAsync: uploadImage } = useUploadProductImage({ silentError: true });
  const [drafts, setDrafts] = useState<DraftImage[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [picking, setPicking] = useState(false);
  const [dragKey, setDragKey] = useState<string | null>(null);
  const nextKey = useRef(0);
  // Every preview URL made, revoked on remove and when the form goes away.
  const previews = useRef(new Set<string>());
  useEffect(() => {
    const urls = previews.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const patch = (key: string, data: Partial<DraftImage>) =>
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...data } : d)));

  const upload = async (key: string, file: File) => {
    patch(key, { status: "uploading", error: undefined });
    try {
      const { image, savings } = splitUpload(await uploadImage(toFormData(file, "gallery")));
      patch(key, { status: "done", uploaded: image, savings });
    } catch (error) {
      patch(key, { status: "failed", error: (error as Error).message || "Upload failed" });
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // the same file can be picked again
    if (!files.length) return;

    setPicking(true);
    const found: string[] = [];
    const checks = await Promise.all(files.map(fileProblem));
    const valid = files.filter((file, i) => {
      if (checks[i]) found.push(checks[i] as string);
      return !checks[i];
    });
    const remaining = draftSlotsLeft(drafts);
    if (valid.length > remaining) {
      found.push(`A product can have at most ${MAX_IMAGES} images. ${valid.length - remaining} image(s) were not added.`);
    }
    setProblems(found);
    const toAdd = valid.slice(0, remaining);
    for (const [i, file] of toAdd.entries()) {
      const cropped = await crop(file, toAdd.length > 1 ? `Picture ${i + 1} of ${toAdd.length}` : undefined);
      if (!cropped) continue;
      nextKey.current += 1;
      const key = `new-${nextKey.current}`;
      const previewUrl = URL.createObjectURL(cropped);
      previews.current.add(previewUrl);
      setDrafts((prev) => [
        ...prev,
        { key, fileName: file.name, previewUrl, status: "uploading", file: cropped, altText: "", starred: false },
      ]);
      void upload(key, cropped); // not awaited: the next crop window opens meanwhile
    }
    setPicking(false);
  };

  const retry = (key: string) => {
    const file = drafts.find((d) => d.key === key)?.file;
    if (file) void upload(key, file);
  };

  const remove = (key: string) => {
    const url = drafts.find((d) => d.key === key)?.previewUrl;
    if (url) {
      URL.revokeObjectURL(url);
      previews.current.delete(url);
    }
    setDrafts((prev) => removeDraft(prev, key));
  };

  const moveBy = (index: number, delta: number) => setDrafts((prev) => moveDraft(prev, index, index + delta));

  const handleDrop = (targetKey: string) => {
    if (!dragKey || dragKey === targetKey) return;
    setDrafts((prev) =>
      moveDraft(
        prev,
        prev.findIndex((d) => d.key === dragKey),
        prev.findIndex((d) => d.key === targetKey)
      )
    );
    setDragKey(null);
  };

  return {
    drafts,
    problems,
    picking,
    dragKey,
    setDragKey,
    handleUpload,
    retry,
    remove,
    moveBy,
    handleDrop,
    star: (key: string) => setDrafts((prev) => starDraft(prev, key)),
    setAlt: (key: string, text: string) => setDrafts((prev) => setDraftAlt(prev, key, text)),
    cropModal,
    blocker: createBlocker(drafts),
    createImages: () => toCreateImages(drafts),
  };
}

export type DraftImagesState = ReturnType<typeof useDraftImages>;
