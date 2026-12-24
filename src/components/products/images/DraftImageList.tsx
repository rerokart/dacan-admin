"use client";

import { IMAGE_ALT_MAX, MAX_IMAGES, MAX_IMAGE_PIXELS, MIN_IMAGE_SIDE } from "@/utils/productRules";
import { preventEnterSubmit } from "@/utils/formHelpers";
import { draftSlotsLeft, primaryKey } from "./draftImages";
import ImageUploadZone from "./ImageUploadZone";
import SavingsBadge from "./SavingsBadge";
import type { DraftImagesState } from "./useDraftImages";

const inputClass =
  "h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-xs text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";
const smallButton =
  "rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-gray-800";

/** Photos picked on Add Product: uploaded now, saved with the product on Create. */
export default function DraftImageList({ state }: { state: DraftImagesState }) {
  const { drafts, problems, picking, dragKey, setDragKey, handleUpload, retry, remove, moveBy, handleDrop, star, setAlt, cropModal } =
    state;
  const primary = primaryKey(drafts);
  const remaining = draftSlotsLeft(drafts);

  return (
    <div>
      <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
        Up to {MAX_IMAGES} images, PNG, JPEG, WebP or GIF, at least {MIN_IMAGE_SIDE} × {MIN_IMAGE_SIDE} px and at most{" "}
        {MAX_IMAGE_PIXELS / 1_000_000} megapixels. Each picture is cropped square, then shrunk and optimised
        automatically. Drag to reorder (or use the arrows). The starred image is shown first in lists.
      </p>

      {drafts.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {drafts.map((d, index) => {
            const isPrimary = d.key === primary;
            const src = d.status === "done" && d.uploaded ? d.uploaded.thumb_url || d.uploaded.image_url : d.previewUrl;
            return (
              <li
                key={d.key}
                onDragOver={(e) => {
                  if (dragKey) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDrop(d.key);
                }}
                className={`rounded-xl border p-3 transition ${
                  dragKey === d.key
                    ? "border-brand-300 opacity-50"
                    : d.status === "failed"
                      ? "border-error-300 dark:border-error-500/50"
                      : "border-gray-200 dark:border-gray-800"
                }`}
              >
                <div
                  draggable
                  onDragStart={(e) => {
                    setDragKey(d.key);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                  onDragEnd={() => setDragKey(null)}
                  className="relative aspect-square cursor-move overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={d.altText || `Image ${index + 1}`}
                    className="h-full w-full object-cover"
                    draggable={false}
                  />
                  <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 text-xs text-white">{index + 1}</span>
                  <SavingsBadge text={d.savings ?? undefined} />
                  <button
                    type="button"
                    aria-label={isPrimary ? "Primary image" : `Make image ${index + 1} primary`}
                    aria-pressed={isPrimary}
                    title={isPrimary ? "Primary image" : "Make primary"}
                    disabled={isPrimary}
                    onClick={() => star(d.key)}
                    className={`absolute right-2 top-2 rounded-full bg-white/90 p-1 text-lg leading-none shadow dark:bg-gray-900/90 ${
                      isPrimary ? "text-warning-500" : "text-gray-400 hover:text-warning-500"
                    }`}
                  >
                    {isPrimary ? "★" : "☆"}
                  </button>
                  {d.status === "uploading" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-xs dark:bg-gray-900/70">
                      Uploading…
                    </div>
                  )}
                </div>

                {d.status === "failed" && (
                  <div role="alert" className="mt-2 text-xs text-error-600 dark:text-error-400">
                    <p>
                      {d.fileName}: {d.error}
                    </p>
                    <button
                      type="button"
                      onClick={() => retry(d.key)}
                      className="mt-1 rounded-md px-2 py-1 font-medium text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-500/10"
                    >
                      Retry
                    </button>
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between">
                  <div className="flex gap-1">
                    <button
                      type="button"
                      className={smallButton}
                      disabled={index === 0}
                      onClick={() => moveBy(index, -1)}
                      aria-label={`Move image ${index + 1} earlier`}
                    >
                      ←
                    </button>
                    <button
                      type="button"
                      className={smallButton}
                      disabled={index === drafts.length - 1}
                      onClick={() => moveBy(index, 1)}
                      aria-label={`Move image ${index + 1} later`}
                    >
                      →
                    </button>
                  </div>
                  <button
                    type="button"
                    className="rounded-md px-2 py-1 text-xs text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
                    onClick={() => remove(d.key)}
                  >
                    Remove
                  </button>
                </div>

                <label className="mt-2 block text-xs text-gray-500">
                  <span className="flex justify-between">
                    Alt text
                    <span className="text-gray-400">
                      {d.altText.length}/{IMAGE_ALT_MAX}
                    </span>
                  </span>
                  <input
                    type="text"
                    value={d.altText}
                    maxLength={IMAGE_ALT_MAX}
                    placeholder="Describe the image"
                    onChange={(e) => setAlt(d.key, e.target.value)}
                    onKeyDown={preventEnterSubmit}
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </li>
            );
          })}
        </ul>
      )}

      {problems.length > 0 && (
        <ul
          role="alert"
          className="mt-4 space-y-1 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400"
        >
          {problems.map((p, i) => (
            <li key={i}>{p}</li>
          ))}
        </ul>
      )}

      <ImageUploadZone remaining={remaining} uploading={picking} count={drafts.length} onUpload={handleUpload} />
      {cropModal}
    </div>
  );
}
