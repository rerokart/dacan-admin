// Pure helpers for the crop window and the upload saving readout.

/** The crop is exported at most this many pixels on its long side. */
export const CROP_MAX_EDGE = 2000;
/** JPEG quality of the exported crop. */
export const CROP_JPEG_QUALITY = 0.92;
/** Below this cropped width a picture may look blurry. */
export const SMALL_CROP_WIDTH = { story: 800, gallery: 600 } as const;
export type CropKind = keyof typeof SMALL_CROP_WIDTH;

/** "900 B", "148 KB", "2.1 MB" */
export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Number((bytes / (1024 * 1024)).toFixed(1))} MB`;
};

/** "2.1 MB → 148 KB" from the upload answer, or null when a size is missing. */
export const savingsText = (originalBytes?: number | null, storedBytes?: number | null): string | null =>
  originalBytes == null || storedBytes == null ? null : `${formatBytes(originalBytes)} → ${formatBytes(storedBytes)}`;

/** Pixel size of the exported crop: the long edge at most CROP_MAX_EDGE, never enlarged. */
export const cropOutputSize = (
  area: { width: number; height: number },
  maxEdge = CROP_MAX_EDGE
): { width: number; height: number } => {
  const scale = Math.min(1, maxEdge / Math.max(area.width, area.height));
  return { width: Math.round(area.width * scale), height: Math.round(area.height * scale) };
};

export const smallCropWarning = (cropWidth: number, kind: CropKind): string | null =>
  cropWidth < SMALL_CROP_WIDTH[kind] ? "This picture is small and may look blurry" : null;

/**
 * Format of the exported crop: JPEG for JPEG photos; PNG for sources that can be
 * transparent (PNG, WebP, GIF), so transparency reaches the server (which stores WebP).
 */
export const cropExportType = (sourceType: string): "image/jpeg" | "image/png" =>
  sourceType === "image/jpeg" ? "image/jpeg" : "image/png";
