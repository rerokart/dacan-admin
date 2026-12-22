"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import Cropper, { type Area, type Point } from "react-easy-crop";
import { Modal } from "@/components/ui/modal";
import { MIN_IMAGE_SIDE } from "@/utils/productRules";
import { exportCrop, readAsDataUrl } from "./cropExport";
import { type CropKind, smallCropWarning } from "./imageMath";

interface CropModalProps {
  file: File;
  /** Width / height of the crop: 1 for gallery photos, 4 / 3 for story pictures */
  aspect: number;
  kind: CropKind;
  /** e.g. "Picture 2 of 3" when several files were picked */
  progress?: string;
  onCancel: () => void;
  onDone: (cropped: File) => void;
}

/** Crop window: drag and zoom inside a fixed shape, then "Use picture". Portaled to <body>. */
export default function CropModal(props: CropModalProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  if (!mounted) return null;
  return createPortal(
    <Modal isOpen onClose={props.onCancel} className="m-4 max-w-2xl p-5 sm:p-6">
      <CropBody {...props} />
    </Modal>,
    document.body
  );
}

function CropBody({ file, aspect, kind, progress, onCancel, onDone }: CropModalProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    readAsDataUrl(file).then(
      (url) => live && setSrc(url),
      (e: Error) => live && setError(e.message)
    );
    return () => {
      live = false;
    };
  }, [file]);

  const tooSmall = !!area && (area.width < MIN_IMAGE_SIDE || area.height < MIN_IMAGE_SIDE);
  const warning = area && !tooSmall ? smallCropWarning(area.width, kind) : null;

  const use = async () => {
    if (!src || !area || tooSmall) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await exportCrop(src, area, file));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="pr-12">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">Crop picture</h3>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {progress ? `${progress} · ` : ""}
          {file.name}. Drag to move, zoom to fit. Shape: {aspect === 1 ? "square" : "4:3"}.
        </p>
      </div>
      <div className="relative h-80 w-full overflow-hidden rounded-lg bg-gray-900">
        {src && (
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            aspect={aspect}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        )}
      </div>
      <label className="flex items-center gap-3 text-sm text-gray-600 dark:text-gray-300">
        Zoom
        <input
          type="range"
          min={1}
          max={3}
          step={0.01}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          className="w-full accent-brand-500"
          aria-label="Zoom"
        />
      </label>
      {area && (
        <p className="text-xs text-gray-500 dark:text-gray-400">
          Cropped area: {Math.round(area.width)} × {Math.round(area.height)} px
        </p>
      )}
      {tooSmall && (
        <p role="alert" className="text-sm text-error-600 dark:text-error-400">
          The cropped area must be at least {MIN_IMAGE_SIDE} × {MIN_IMAGE_SIDE} px. Zoom out.
        </p>
      )}
      {warning && (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-300">
          {warning}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
        >
          {progress ? "Skip" : "Cancel"}
        </button>
        <button
          type="button"
          onClick={use}
          disabled={!area || tooSmall || busy}
          className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {busy ? "Preparing..." : "Use picture"}
        </button>
      </div>
    </div>
  );
}
