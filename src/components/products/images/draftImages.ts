// Pure rules for photos picked on Add Product, before the product exists.
// They are uploaded straight away and sent with the create request as `images`.

import { IMAGE_ALT_MAX, MAX_IMAGES } from "@/utils/productRules";
import type { CreateImageRequest, UploadedImage } from "@/services/product.service";

export type DraftStatus = "uploading" | "failed" | "done";

export interface DraftImage {
  key: string;
  fileName: string;
  /** Local preview of the cropped file (object URL) */
  previewUrl: string;
  status: DraftStatus;
  /** The cropped file, kept for a retry */
  file?: File;
  /** Upload answer once done */
  uploaded?: UploadedImage;
  /** "2.1 MB → 148 KB" once done */
  savings?: string | null;
  /** Upload error when failed */
  error?: string;
  altText: string;
  starred: boolean;
}

/** The primary photo: the starred one, else the first. */
export const primaryKey = (drafts: DraftImage[]): string | null =>
  (drafts.find((d) => d.starred) ?? drafts[0])?.key ?? null;

/** Photos that can still be added (every draft counts, failed and uploading too). */
export const draftSlotsLeft = (drafts: DraftImage[]): number => Math.max(MAX_IMAGES - drafts.length, 0);

export const moveDraft = (drafts: DraftImage[], from: number, to: number): DraftImage[] => {
  if (from === to || from < 0 || to < 0 || from >= drafts.length || to >= drafts.length) return drafts;
  const next = [...drafts];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

export const starDraft = (drafts: DraftImage[], key: string): DraftImage[] =>
  drafts.map((d) => (d.starred === (d.key === key) ? d : { ...d, starred: d.key === key }));

export const removeDraft = (drafts: DraftImage[], key: string): DraftImage[] => drafts.filter((d) => d.key !== key);

export const setDraftAlt = (drafts: DraftImage[], key: string, text: string): DraftImage[] =>
  drafts.map((d) => (d.key === key ? { ...d, altText: text.slice(0, IMAGE_ALT_MAX) } : d));

const photos = (n: number) => `${n} photo${n === 1 ? "" : "s"}`;

/** Why Create can't go ahead yet, or null. */
export const createBlocker = (drafts: DraftImage[]): string | null => {
  const uploading = drafts.filter((d) => d.status === "uploading").length;
  if (uploading) return `Wait for ${photos(uploading)} to finish uploading.`;
  const failed = drafts.filter((d) => d.status === "failed").length;
  if (failed) return `${photos(failed)} failed to upload. Retry or remove ${failed === 1 ? "it" : "them"}.`;
  return null;
};

/**
 * The `images` of the create request. The server makes the first item primary and keeps the
 * list order, so the primary photo goes first; only it is typed "main" (as on the edit page).
 */
export const toCreateImages = (drafts: DraftImage[]): CreateImageRequest[] => {
  const done = drafts.filter((d): d is DraftImage & { uploaded: UploadedImage } => d.status === "done" && !!d.uploaded);
  const first = primaryKey(done);
  const ordered = [...done.filter((d) => d.key === first), ...done.filter((d) => d.key !== first)];
  return ordered.map((d, i) => {
    const { image_url, thumb_url, card_url, width, height } = d.uploaded;
    return {
      image_url,
      thumb_url,
      card_url,
      width,
      height,
      alt_text: d.altText.trim() || null,
      image_type: i === 0 ? "main" : null,
    };
  });
};
