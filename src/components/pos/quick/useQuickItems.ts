"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { posKeys } from "@/hooks/queryKeys";
import { posService, type POSProduct, type POSVariant } from "@/services/pos.service";
import type { ScanNote } from "@/components/pos/counter/useScanAdd";
import {
  MAX_PINS,
  isPinned as pinnedIn,
  pinFor,
  pinKey,
  pinTapResult,
  quickColumns,
  quickItemsVisible,
  quickPanelHeight,
  quickRows,
  type QuickPin,
} from "./quickPins";
import { useQuickPins } from "./useQuickPins";

/** The lookup asks for up to the server's cap, so a short SKU shared by many names still finds its product. */
const LOOKUP_LIMIT = 50;

export const PINS_FULL_NOTE = `Quick items are full (${MAX_PINS}). Unpin one first.`;

// The `short` variant in globals.css (viewports under 700 px tall): one row of tiles.
const SHORT_QUERY = "(max-height: 699.98px)";
const subscribeShort = (onChange: () => void) => {
  const media = window.matchMedia(SHORT_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const readShort = () => window.matchMedia(SHORT_QUERY).matches;
const serverShort = () => false;

type UseQuickItemsOptions = {
  /** The scan box has no text (the panel hides while searching) */
  searchEmpty: boolean;
  lineCount: number;
  /** The shared add (useScanAdd): "Added {name} ({variant})", the cursor to the scan box or a loose box */
  add: (product: POSProduct, variantId?: string) => unknown;
  /** Opens a product's chips in the result list */
  choose: (product: POSProduct) => void;
  /** The scan row's note */
  notify: (note: ScanNote | null) => void;
};

/**
 * The counter's quick items: the pins, the room under the bill (the pane is measured, so the panel shows
 * only while the rows fit above it), the tap (a fresh POS search for the pin's SKU, then the product and
 * size by id) and the pin star of the result list.
 */
export function useQuickItems({ searchEmpty, lineCount, add, choose, notify }: UseQuickItemsOptions) {
  const queryClient = useQueryClient();
  const { pins, toggle, remove } = useQuickPins();
  const short = useSyncExternalStore(subscribeShort, readShort, serverShort);

  // The bill pane's size (0 until measured, so the server render shows no panel).
  const [pane, setPane] = useState({ width: 0, height: 0 });
  const observer = useRef<ResizeObserver | null>(null);
  const paneRef = useCallback((node: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!node) return;
    const measure = () => {
      const { width, height } = node.getBoundingClientRect();
      setPane((prev) =>
        Math.round(width) === prev.width && Math.round(height) === prev.height
          ? prev
          : { width: Math.round(width), height: Math.round(height) }
      );
    };
    measure();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(node);
  }, []);
  useEffect(() => () => observer.current?.disconnect(), []);

  const panelHeight = quickPanelHeight({ pinCount: pins.length, width: pane.width, short });
  const visible = quickItemsVisible({
    searchEmpty,
    pinCount: pins.length,
    lineCount,
    tableHeight: pane.height,
    panelHeight,
  });

  const [editingRaw, setEditing] = useState(false);
  const editing = editingRaw && pins.length > 0;
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const pendingRef = useRef<string | null>(null);
  const [goneRaw, setGone] = useState<QuickPin | null>(null);
  // The note goes once the pin is removed (here, from the dropdown or in another tab).
  const gone = goneRaw && pins.some((p) => pinKey(p) === pinKey(goneRaw)) ? goneRaw : null;

  const tap = useCallback(
    (pin: QuickPin) => {
      const key = pinKey(pin);
      if (pendingRef.current === key) return;
      pendingRef.current = key;
      setPendingKey(key);
      setGone(null);
      notify(null);
      queryClient
        .fetchQuery({
          queryKey: posKeys.pinLookup(pin.sku),
          queryFn: () => posService.searchProducts(pin.sku, LOOKUP_LIMIT),
          staleTime: 0,
        })
        .then(({ products }) => {
          const result = pinTapResult(pin, products);
          if (result.kind === "add") add(result.product, result.variantId);
          else if (result.kind === "choose") choose(result.product);
          else if (result.kind === "out") notify({ tone: "error", text: `${result.name} is out of stock` });
          else setGone(pin);
        })
        .catch((error: Error) => {
          notify({ tone: "error", text: error?.message || `Couldn't look up ${pin.label}` });
        })
        .finally(() => {
          if (pendingRef.current === key) pendingRef.current = null;
          setPendingKey((current) => (current === key ? null : current));
        });
    },
    [queryClient, add, choose, notify]
  );

  // The result list's star and "Pin size".
  const togglePin = useCallback(
    (product: POSProduct, variant?: POSVariant) => {
      const pin = pinFor(product, variant);
      const outcome = toggle(pin);
      if (outcome === "full") notify({ tone: "error", text: PINS_FULL_NOTE });
      else if (outcome === "added") notify({ tone: "ok", text: `Pinned ${pin.label} to quick items` });
      else if (outcome === "removed") notify({ tone: "ok", text: `Unpinned ${pin.label}` });
    },
    [toggle, notify]
  );

  const isPinned = useCallback(
    (productId: string, variantId: string | null) => pinnedIn(pins, productId, variantId),
    [pins]
  );

  const removePin = useCallback(
    (pin: QuickPin) => {
      remove(pin);
      setGone((current) => (current && pinKey(current) === pinKey(pin) ? null : current));
    },
    [remove]
  );

  const rows = Math.max(1, quickRows(pins.length, pane.width, short));

  return {
    /** Put on the element the bill fills (its height and width decide the room) */
    paneRef,
    visible,
    isPinned,
    togglePin,
    panel: {
      pins,
      rows,
      // Pins past the rows drawn scroll inside the panel; the header says how many.
      more: Math.max(0, pins.length - rows * quickColumns(pane.width)),
      editing,
      onEditingChange: setEditing,
      onTap: tap,
      onRemove: removePin,
      pendingKey,
      gone,
    },
  };
}
