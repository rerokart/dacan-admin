"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/toast";
import { useAddProductImage, useUpdateProductImage, useUploadProductImage } from "@/hooks/useProducts";
import { MAX_IMAGES } from "@/utils/productRules";
import type { Product, ProductImage, UploadKind, UploadResult, UploadedImage } from "@/services/product.service";
import { sourceImageProblem } from "./cropExport";
import { savingsText } from "./imageMath";
import { useCropper } from "./useCropper";

/** How long "2.1 MB → 148 KB" stays on a new picture. */
const SAVINGS_MS = 6000;

/** Client check before the crop window (type, pixel size); the server re-checks the real content. */
export const fileProblem = async (file: File): Promise<string | null> => {
  const problem = await sourceImageProblem(file);
  return problem ? `${file.name}: ${problem}` : null;
};

export const toFormData = (file: File, kind: UploadKind = "gallery") => {
  const data = new FormData();
  data.append("image", file);
  data.append("kind", kind);
  return data;
};

/** The upload answer without the byte counts (the image rows don't take them). */
export const splitUpload = ({ original_bytes, stored_bytes, ...image }: UploadResult) => ({
  image: image as UploadedImage,
  savings: savingsText(original_bytes, stored_bytes),
});

/** Saving readouts ("2.1 MB → 148 KB") per picture id, each shown for a few seconds. */
export function useSavings() {
  const [savings, setSavings] = useState<Record<string, string>>({});
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  const show = (id: string, text: string | null) => {
    if (!text) return;
    setSavings((prev) => ({ ...prev, [id]: text }));
    timers.current.push(
      window.setTimeout(
        () =>
          setSavings((prev) => {
            const rest = { ...prev };
            delete rest[id];
            return rest;
          }),
        SAVINGS_MS
      )
    );
  };
  return { savings, show };
}

/**
 * Adding new images and replacing one in place, each through the square crop window.
 * `remaining` is how many more images fit.
 */
export function useImageUpload(product: Product, remaining: number) {
  const { toast } = useToast();
  const { crop, cropModal } = useCropper({ aspect: 1, kind: "gallery" });
  const { savings, show: showSavings } = useSavings();
  const { mutateAsync: uploadImage } = useUploadProductImage({ silentError: true });
  const { mutateAsync: addImage } = useAddProductImage({ silentError: true });
  const { mutateAsync: updateImageAsync } = useUpdateProductImage({ silentError: true });

  const [uploading, setUploading] = useState(false);
  const [replacingId, setReplacingId] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const replaceInput = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<string | null>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = ""; // the same file can be picked again
    if (!files.length) return;

    setUploading(true);
    const found: string[] = [];
    const checks = await Promise.all(files.map(fileProblem));
    const valid = files.filter((file, i) => {
      if (checks[i]) found.push(checks[i] as string);
      return !checks[i];
    });
    if (valid.length > remaining) {
      found.push(
        `A product can have at most ${MAX_IMAGES} images. ${valid.length - remaining} image(s) were not added.`
      );
    }
    const toUpload = valid.slice(0, Math.max(remaining, 0));

    // Only a product's very first image is typed "main"; later ones have no type until the admin picks one.
    const hadImages = (product.images?.length ?? 0) > 0;
    let added = 0;
    for (const [i, file] of toUpload.entries()) {
      const cropped = await crop(file, toUpload.length > 1 ? `Picture ${i + 1} of ${toUpload.length}` : undefined);
      if (!cropped) continue;
      try {
        const { image: uploaded, savings: saved } = splitUpload(await uploadImage(toFormData(cropped)));
        const data = !hadImages && added === 0 ? { ...uploaded, image_type: "main" } : uploaded;
        const image = await addImage({ productId: product.id, data });
        showSavings(image.id, saved);
        added += 1;
      } catch (error) {
        found.push(`${file.name}: ${(error as Error).message}`);
      }
    }
    setUploading(false);
    setProblems(found);
    if (added) toast.success(`${added} image(s) added`);
  };

  const startReplace = (image: ProductImage) => {
    replaceTarget.current = image.id;
    replaceInput.current?.click();
  };

  const handleReplace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const imageId = replaceTarget.current;
    if (!file || !imageId) return;
    const problem = await fileProblem(file);
    if (problem) {
      setProblems([problem]);
      return;
    }
    setProblems([]);
    const cropped = await crop(file);
    if (!cropped) return;
    setReplacingId(imageId);
    try {
      const { image: uploaded, savings: saved } = splitUpload(await uploadImage(toFormData(cropped)));
      // Replace keeps the image's position, primary flag, alt text and links.
      await updateImageAsync({ productId: product.id, imageId, data: uploaded });
      showSavings(imageId, saved);
      toast.success("Image replaced");
    } catch (error) {
      setProblems([`${file.name}: ${(error as Error).message}`]);
    } finally {
      setReplacingId(null);
    }
  };

  return { uploading, replacingId, problems, replaceInput, handleUpload, startReplace, handleReplace, cropModal, savings };
}
