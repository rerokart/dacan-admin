// The generic build: SVG only, no canvas or Node APIs, so it runs in SSR and the browser alike.
import { toSVG } from "bwip-js/generic";
import { barcodeSymbology } from "./barcodeText";

export interface BarcodeSvg {
  /** Full <svg> markup from bwip-js (bars and digits drawn as paths) */
  svg: string;
  /** Natural size in pixels, from the viewBox */
  width: number;
  height: number;
}

/**
 * bwip-js options for a value. EAN-13 keeps bwip-js's standard digit layout (first digit left of the
 * bars, two groups of six between the guards) and its quiet-zone marks; only Code 128 centres its
 * text (QA 2026-12-24 ISSUE-009: textxalign "center" put one line of 13 digits under the guards).
 */
export interface BarcodeOptions {
  bcid: "ean13" | "code128";
  text: string;
  height: number;
  includetext: boolean;
  guardwhitespace?: boolean;
  textxalign?: "center";
}

export function barcodeOptions(symbology: "ean13" | "code128", value: string, heightMm: number): BarcodeOptions {
  return {
    bcid: symbology,
    text: value.trim(),
    height: heightMm,
    includetext: true,
    ...(symbology === "ean13" ? { guardwhitespace: true } : { textxalign: "center" }),
  };
}

/**
 * Draws a barcode value as SVG with bwip-js: EAN-13 when the value is a valid
 * EAN-13, else Code 128. null when there is nothing to draw or bwip-js refuses it.
 * `heightMm` is the bar height; the digits are printed under the bars.
 */
export function renderBarcodeSvg(value: string | null | undefined, heightMm = 12): BarcodeSvg | null {
  const symbology = barcodeSymbology(value);
  if (!symbology || !value) return null;
  try {
    const svg = toSVG(barcodeOptions(symbology, value, heightMm));
    const match = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(svg);
    return {
      svg,
      width: match ? Number(match[1]) : 0,
      height: match ? Number(match[2]) : 0,
    };
  } catch {
    return null;
  }
}

/**
 * The SVG drawn on a white canvas at `scale` times its natural size, as a PNG blob.
 * Browser only.
 */
export async function barcodePngBlob(drawn: BarcodeSvg, scale = 4): Promise<Blob> {
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawn.svg)}`;
  const image = new Image();
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () => reject(new Error("Could not draw the barcode"));
    image.src = url;
  });
  // A small white margin around the code helps scanners.
  const margin = 8;
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(drawn.width * scale) + margin * 2;
  canvas.height = Math.ceil(drawn.height * scale) + margin * 2;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the barcode");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, margin, margin, drawn.width * scale, drawn.height * scale);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not draw the barcode"))), "image/png")
  );
}
