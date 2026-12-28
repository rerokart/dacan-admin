"use client";

import React, { useCallback, useState } from "react";
import { usePOSScan } from "@/hooks/usePOS";
import type { POSProduct, POSScanItem } from "@/services/pos.service";
import { scanPick } from "@/components/pos/scanPick";
import { LOCKED_BILL_MESSAGE } from "./leaveRules";

export type ScanNote = { tone: "ok" | "error"; text: string };
/** The scan box border flash (green when found, red on a miss); seq restarts it. */
export type ScanFlash = { tone: "hit" | "miss"; seq: number };

type UseScanAddOptions = {
  /** Adds the product (or its variant); answers which loose line's box took the cursor */
  onAdd: (product: POSProduct, variantId?: string) => { focusLineId: string | null; locked?: boolean };
  /** Puts the cursor back in the scan box */
  focusScan: () => void;
  /** The search text setter (a state setter: a scan miss gives its code back only to an empty box) */
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  /** A scan answer that doesn't say which variant: open the product's chips */
  onChoose: (item: POSScanItem) => void;
};

/**
 * The scan path, moved from the old search panel without changing it: the box is cleared at once,
 * the code is looked up, a miss gives the code back to an empty box, and the same notes show.
 * `add` is used by every add (a scan, a list row, a chip, a quick tile) so each one sets
 * "Added {name} ({variant})". `setNote` lets a quick tile or a pin star use the same note.
 */
export function useScanAdd({ onAdd, focusScan, setSearch, onChoose }: UseScanAddOptions) {
  // Result of the last scan or add, shown at the right of the scan row until the text changes.
  const [note, setNote] = useState<ScanNote | null>(null);
  const [flash, setFlash] = useState<ScanFlash>({ tone: "hit", seq: 0 });
  const { mutateAsync: scanCode, isPending: scanning } = usePOSScan();

  const flashBox = useCallback((tone: ScanFlash["tone"]) => setFlash((prev) => ({ tone, seq: prev.seq + 1 })), []);

  // A whole-unit add sends the cursor back to the scan box; a loose product's quantity box takes it instead.
  const add = useCallback(
    (product: POSProduct, variantId?: string) => {
      const { focusLineId, locked } = onAdd(product, variantId);
      if (locked) {
        setNote({ tone: "error", text: LOCKED_BILL_MESSAGE });
        return null;
      }
      if (!focusLineId) focusScan();
      const variantName = variantId ? product.variants?.find((v) => v.id === variantId)?.variant_name : null;
      setNote({ tone: "ok", text: `Added ${product.name}${variantName ? ` (${variantName})` : ""}` });
      return focusLineId;
    },
    [onAdd, focusScan]
  );

  // A USB scanner types the code and Enter. Codes of 8 to 14 digits, or typed barcodes
  // (isScannableCode), are looked up exactly (barcode, then GTIN); no match stays a normal search.
  // The promise settles once the answer is handled (held scans use it to go on the bill in order).
  const scan = useCallback(
    (code: string): Promise<void> => {
      // Clear the box now, not when the answer comes: the next scan may be typed while
      // this one is still being looked up. Each scan has its own promise, so none is lost.
      setSearch("");
      setNote(null);
      return scanCode(code)
        .then((item) => {
          if (!item) {
            // Give the text back as a search, unless the next code is already being typed.
            setSearch((current) => (current === "" ? code : current));
            setNote({ tone: "error", text: `No product with the barcode ${code}` });
            flashBox("miss");
            return;
          }
          const pick = scanPick(item);
          if (pick.kind === "out_of_stock") {
            setNote({ tone: "error", text: `${item.name} is out of stock` });
            flashBox("miss");
            return;
          }
          if (pick.kind === "choose") {
            setNote(null);
            onChoose(item);
            return;
          }
          add(item, pick.variantId);
          flashBox("hit");
        })
        .catch((error: Error) => {
          setNote({ tone: "error", text: error?.message || `Couldn't look up the barcode ${code}` });
          flashBox("miss");
        });
    },
    [scanCode, add, onChoose, setSearch, flashBox]
  );

  const clearNote = useCallback(() => setNote(null), []);

  return { scan, add, note, setNote, clearNote, scanning, flash };
}
