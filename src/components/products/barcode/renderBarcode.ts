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
 * Draws a barcode value as SVG with bwip-js: EAN-13 when the value is a valid
 * EAN-13, else Code 128. null when there is nothing to draw or bwip-js refuses it.
 * `heightMm` is the bar height; the digits are printed under the bars.
 */
export function renderBarcodeSvg(value: string | null | undefined, heightMm = 12): BarcodeSvg | null {
  const symbology = barcodeSymbology(value);
  if (!symbology || !value) return null;
  try {
    const svg = toSVG({
      bcid: symbology,
      text: value.trim(),
      height: heightMm,
      includetext: true,
      textxalign: "center",
      // EAN-13 keeps its quiet zone marks so a scanner reads it next to other print.
      ...(symbology === "ean13" ? { guardwhitespace: true } : {}),
    });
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
