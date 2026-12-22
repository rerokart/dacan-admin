import type React from "react";
import type { StoryImage } from "@/services/product.service";
import SavingsBadge from "../images/SavingsBadge";
import { STORY_ALT_MAX } from "./storyRules";

const smallButton =
  "rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-40 dark:text-gray-400 dark:hover:bg-gray-800";
const inputClass =
  "mt-1 h-9 w-full rounded-lg border border-gray-300 bg-transparent px-3 text-xs text-gray-800 focus:border-brand-300 focus:outline-hidden focus:ring-3 focus:ring-brand-500/10 dark:border-gray-700 dark:bg-gray-900 dark:text-white/90";

interface StoryCardProps {
  image: StoryImage;
  index: number;
  total: number;
  readOnly: boolean;
  dragId: string | null;
  setDragId: React.Dispatch<React.SetStateAction<string | null>>;
  onDrop: (targetId: string) => void;
  moveBy: (index: number, delta: number) => void;
  onDelete: (image: StoryImage, position: number) => void;
  /** Unsaved alt text while the field is edited */
  altDraft: string | undefined;
  onAltChange: (value: string) => void;
  onAltSave: (image: StoryImage) => void;
  savings?: string;
}

export default function StoryCard({
  image,
  index,
  total,
  readOnly,
  dragId,
  setDragId,
  onDrop,
  moveBy,
  onDelete,
  altDraft,
  onAltChange,
  onAltSave,
  savings,
}: StoryCardProps) {
  const picture = (
    <div
      draggable={!readOnly}
      onDragStart={(e) => {
        setDragId(image.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onDragEnd={() => setDragId(null)}
      className={`relative aspect-[4/3] overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800 ${readOnly ? "" : "cursor-move"}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.card_url || image.url}
        alt={image.alt_text || `Story picture ${index + 1}`}
        className="h-full w-full object-cover"
        draggable={false}
      />
      <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 text-xs text-white">{index + 1}</span>
      <SavingsBadge text={savings} />
    </div>
  );

  if (readOnly) {
    return (
      <li className="rounded-xl border border-gray-200 p-3 dark:border-gray-800">
        {picture}
        <p className="mt-2 text-xs text-gray-500">
          Alt text: <span className="text-gray-700 dark:text-gray-300">{image.alt_text || "Not set"}</span>
        </p>
      </li>
    );
  }

  return (
    <li
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onDrop(image.id);
      }}
      className={`rounded-xl border p-3 transition ${
        dragId === image.id ? "border-brand-300 opacity-50" : "border-gray-200 dark:border-gray-800"
      }`}
    >
      {picture}
      <div className="mt-2 flex items-center justify-between">
        <div className="flex gap-1">
          <button
            type="button"
            className={smallButton}
            disabled={index === 0}
            onClick={() => moveBy(index, -1)}
            aria-label={`Move story picture ${index + 1} earlier`}
          >
            ←
          </button>
          <button
            type="button"
            className={smallButton}
            disabled={index === total - 1}
            onClick={() => moveBy(index, 1)}
            aria-label={`Move story picture ${index + 1} later`}
          >
            →
          </button>
        </div>
        <button
          type="button"
          className="rounded-md px-2 py-1 text-xs text-error-500 hover:bg-error-50 dark:hover:bg-error-500/10"
          onClick={() => onDelete(image, index + 1)}
        >
          Delete
        </button>
      </div>
      <label className="mt-2 block text-xs text-gray-500">
        <span className="flex justify-between">
          Alt text
          <span className="text-gray-400">
            {(altDraft ?? image.alt_text ?? "").length}/{STORY_ALT_MAX}
          </span>
        </span>
        <input
          type="text"
          value={altDraft ?? image.alt_text ?? ""}
          maxLength={STORY_ALT_MAX}
          placeholder="Describe the picture"
          onChange={(e) => onAltChange(e.target.value)}
          onBlur={() => onAltSave(image)}
          onKeyDown={(e) => {
            // Enter must not submit the product form around this section.
            if (e.key === "Enter") {
              e.preventDefault();
              onAltSave(image);
            }
          }}
          className={inputClass}
        />
      </label>
    </li>
  );
}
