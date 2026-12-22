// Browser-only: reads a picked file and turns the chosen crop into an upload-ready file.
import type { Area } from "react-easy-crop";
import { IMAGE_ACCEPT, MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS, MIN_IMAGE_SIDE } from "@/utils/productRules";
import { CROP_JPEG_QUALITY, cropExportType, cropOutputSize } from "./imageMath";

/** A picked file may be bigger than the 2 MB upload limit: the crop is what gets uploaded. */
export const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const ACCEPTED_TYPES = IMAGE_ACCEPT.split(",");

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image can't be read. Use a PNG, JPEG, WebP or GIF image"));
    img.src = src;
  });

/** The file as a data URL for the crop window. */
export const readAsDataUrl = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("This image can't be read"));
    reader.readAsDataURL(file);
  });

/** Client check of a picked file before the crop window opens; null when it can be used. */
export async function sourceImageProblem(file: File): Promise<string | null> {
  if (!ACCEPTED_TYPES.includes(file.type)) return "Use a PNG, JPEG, WebP or GIF image";
  if (file.size > MAX_SOURCE_BYTES) return `Image must be ${MAX_SOURCE_BYTES / (1024 * 1024)} MB or smaller`;
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const { naturalWidth: width, naturalHeight: height } = img;
    if (width < MIN_IMAGE_SIDE || height < MIN_IMAGE_SIDE) {
      return `Image must be at least ${MIN_IMAGE_SIDE} × ${MIN_IMAGE_SIDE} px`;
    }
    if (width * height > MAX_IMAGE_PIXELS) return `Image must be at most ${MAX_IMAGE_PIXELS / 1_000_000} megapixels`;
    return null;
  } catch (error) {
    return (error as Error).message;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

const draw = (img: HTMLImageElement, area: Area, type: string) => {
  const size = cropOutputSize(area);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't crop pictures");
  ctx.imageSmoothingQuality = "high";
  // JPEG has no transparency: put transparent parts on white, not black.
  if (type === "image/jpeg") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size.width, size.height);
  }
  ctx.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, size.width, size.height);
  return canvas;
};

/**
 * The crop as a file: at most 2000 px on the long side; JPEG at quality 0.92 for photos,
 * PNG for sources that can be transparent. Falls back to JPEG (and then lower quality)
 * when the result would pass the 2 MB upload limit.
 */
export async function exportCrop(src: string, area: Area, sourceFile: File): Promise<File> {
  const img = await loadImage(src);
  const baseName = sourceFile.name.replace(/\.[^.]+$/, "") || "picture";
  const preferred = cropExportType(sourceFile.type);
  const attempts: [string, number | undefined][] = [
    ...(preferred === "image/png" ? ([["image/png", undefined]] as [string, undefined][]) : []),
    ["image/jpeg", CROP_JPEG_QUALITY],
    ["image/jpeg", 0.85],
    ["image/jpeg", 0.75],
  ];
  for (const [type, quality] of attempts) {
    const blob = await toBlob(draw(img, area, type), type, quality);
    if (blob && blob.size <= MAX_IMAGE_BYTES) {
      return new File([blob], `${baseName}.${type === "image/png" ? "png" : "jpg"}`, { type });
    }
  }
  throw new Error("The cropped picture is still over 2 MB. Crop a smaller area");
}
