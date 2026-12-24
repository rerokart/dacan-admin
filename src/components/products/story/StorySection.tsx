"use client";

import type React from "react";
import { useState } from "react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { useUploadProductImage } from "@/hooks/useProducts";
import { useAddStoryImage, useDeleteStoryImage, useStoryImages, useUpdateStoryImage } from "@/hooks/useProductStory";
import { IMAGE_ACCEPT } from "@/utils/productRules";
import type { StoryImage } from "@/services/product.service";
import { useCropper } from "../images/useCropper";
import { fileProblem, splitUpload, toFormData, useSavings } from "../images/useImageUpload";
import StoryCard from "./StoryCard";
import {
  MAX_STORY_IMAGES,
  MIN_STORY_IMAGES_SHOWN,
  STORY_ASPECT,
  storyCountText,
  storyPublishHint,
} from "./storyRules";
import { useStoryOrder } from "./useStoryOrder";

interface StorySectionProps {
  productId: string;
  /** Archived product, or no products.edit: pictures are shown, nothing can be changed */
  readOnly: boolean;
}

/**
 * Product story pictures (0, or 2 to 5, cropped 4:3) on the edit page's Content tab.
 * Each picture is uploaded as kind "story" (shrunk and optimised by the server), then added.
 */
export default function StorySection({ productId, readOnly }: StorySectionProps) {
  const { toast } = useToast();
  const { confirm } = useConfirm();
  const { data, isLoading, isError, refetch } = useStoryImages(productId);
  const { images, dragId, setDragId, moveBy, handleDrop } = useStoryOrder(productId, data ?? []);
  const { mutateAsync: uploadImage } = useUploadProductImage({ silentError: true });
  const { mutateAsync: addStoryImage } = useAddStoryImage();
  const { mutate: updateStoryImage } = useUpdateStoryImage();
  const { mutate: deleteStoryImage } = useDeleteStoryImage();
  const { crop, cropModal } = useCropper({ aspect: STORY_ASPECT, kind: "story" });
  const { savings, show: showSavings } = useSavings();

  const [uploading, setUploading] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>({});

  const remaining = MAX_STORY_IMAGES - images.length;
  const hint = storyPublishHint(images.length);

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
    // The section blocks a 6th picture before upload; the server's 409 is still shown if it comes.
    if (valid.length > remaining) {
      found.push(
        `A product can have at most ${MAX_STORY_IMAGES} story pictures. ${valid.length - remaining} picture(s) were not added.`
      );
    }
    const toUpload = valid.slice(0, Math.max(remaining, 0));
    let added = 0;
    for (const [i, file] of toUpload.entries()) {
      const cropped = await crop(file, toUpload.length > 1 ? `Picture ${i + 1} of ${toUpload.length}` : undefined);
      if (!cropped) continue;
      try {
        const { image, savings: saved } = splitUpload(await uploadImage(toFormData(cropped, "story")));
        const story = await addStoryImage({
          productId,
          data: { url: image.image_url, card_url: image.card_url, width: image.width, height: image.height },
        });
        showSavings(story.id, saved);
        added += 1;
      } catch (error) {
        found.push(`${file.name}: ${(error as Error).message}`);
      }
    }
    setUploading(false);
    setProblems(found);
    if (added) toast.success(`${added} story picture(s) added`);
  };

  const handleDelete = async (image: StoryImage, position: number) => {
    const ok = await confirm({
      title: "Delete story picture",
      message: `Delete story picture ${position}?`,
      variant: "danger",
      confirmText: "Delete",
    });
    if (ok) deleteStoryImage({ productId, imageId: image.id });
  };

  const saveAlt = (image: StoryImage) => {
    const draft = altDrafts[image.id];
    if (draft === undefined) return;
    const next = draft.trim();
    if (next !== (image.alt_text ?? "")) updateStoryImage({ productId, imageId: image.id, altText: next || null });
    setAltDrafts((prev) => {
      const rest = { ...prev };
      delete rest[image.id];
      return rest;
    });
  };

  return (
    <section className="rounded-lg border border-gray-200 p-4 dark:border-gray-800" aria-labelledby="story-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="story-heading" className="text-sm font-medium text-gray-800 dark:text-white/90">
          Product story pictures
        </h3>
        <span className="text-xs text-gray-500 dark:text-gray-400">{storyCountText(images.length)}</span>
      </div>
      <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
        Optional. Shown in the app when there are {MIN_STORY_IMAGES_SHOWN} or more, one under another, under the
        description.
        {!readOnly && " Each picture is cropped to 4:3, then shrunk and optimised automatically. Drag to reorder."}
      </p>

      {isLoading && <p className="mt-3 text-sm text-gray-500">Loading pictures…</p>}
      {isError && (
        <p role="alert" className="mt-3 text-sm text-error-600 dark:text-error-400">
          Story pictures couldn&apos;t be loaded.{" "}
          <button type="button" className="underline" onClick={() => refetch()}>
            Try again
          </button>
        </p>
      )}
      {readOnly && !isLoading && !isError && images.length === 0 && (
        <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">No story pictures.</p>
      )}

      {images.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {images.map((image, index) => (
            <StoryCard
              key={image.id}
              image={image}
              index={index}
              total={images.length}
              readOnly={readOnly}
              dragId={dragId}
              setDragId={setDragId}
              onDrop={handleDrop}
              moveBy={moveBy}
              onDelete={handleDelete}
              altDraft={altDrafts[image.id]}
              onAltChange={(value) => setAltDrafts((prev) => ({ ...prev, [image.id]: value }))}
              onAltSave={saveAlt}
              savings={savings[image.id]}
            />
          ))}
        </ul>
      )}

      {hint && (
        <p role="status" className="mt-3 text-sm text-amber-700 dark:text-amber-300">
          {hint}
        </p>
      )}

      {problems.length > 0 && (
        <ul role="alert" className="mt-3 space-y-1 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}

      {!readOnly && !isLoading && !isError && (
        <label
          htmlFor="story-images-upload"
          className={`mt-4 flex h-24 w-full flex-col items-center justify-center rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 dark:border-gray-600 dark:bg-gray-800 ${
            remaining <= 0 || uploading ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-700"
          }`}
        >
          <span className="text-sm text-gray-600 dark:text-gray-300">
            {uploading
              ? "Uploading…"
              : remaining <= 0
                ? `${MAX_STORY_IMAGES} of ${MAX_STORY_IMAGES} pictures: delete one to add another`
                : "Click to add story pictures"}
          </span>
          <input
            id="story-images-upload"
            type="file"
            className="hidden"
            accept={IMAGE_ACCEPT}
            multiple
            disabled={remaining <= 0 || uploading}
            onChange={handleUpload}
          />
        </label>
      )}
      {cropModal}
    </section>
  );
}
