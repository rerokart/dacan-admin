"use client";

import React, { useCallback, useId, useMemo, useState } from "react";
import { usePOSProductSearch } from "@/hooks/usePOS";
import type { POSProduct, POSScanItem } from "@/services/pos.service";
import { useScanAdd } from "./useScanAdd";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import {
  enterAction,
  firstActive,
  moveActive,
  navRows,
  scanBoxEnter,
  SEARCH_DEBOUNCE_MS,
  searchListState,
} from "./searchNav";

type UseScanSearchOptions = {
  /** Adds the product (or its variant); answers which loose line's box took the cursor */
  onAdd: (product: POSProduct, variantId?: string) => { focusLineId: string | null; locked?: boolean };
  inputRef: React.RefObject<HTMLInputElement | null>;
};

/** The open chip row: which product and which chip is active (-1: none can be sold). */
type Expanded = { productId: string; chip: number };

/** The search list starts at this many characters (the product search's own minimum). */
const MIN_QUERY = 2;

/**
 * The scan box and its result list as one combobox: the search text, the product search, the scan path
 * (useScanAdd), the active row and chip, and the scan box's keys (Enter, ↑ / ↓, ← / →, Esc).
 * Returns ready props for ScanBar and SearchDropdown.
 */
export function useScanSearch({ onAdd, inputRef }: UseScanSearchOptions) {
  const [search, setSearch] = useState("");
  // Esc closed the list for this text; typing opens it again.
  const [dismissed, setDismissed] = useState(false);
  // A scan answer that didn't say which variant: the list shows that product alone with its chips.
  const [choose, setChoose] = useState<POSScanItem | null>(null);
  // The active row belongs to one result list; a new list starts at its first sellable row.
  const [active, setActive] = useState<{ list: POSProduct[] | null; index: number }>({ list: null, index: -1 });
  const [expanded, setExpanded] = useState<Expanded | null>(null);
  // The arrows picked a row since the text last changed (then Enter takes the list, see scanBoxEnter).
  const [navigated, setNavigated] = useState(false);
  const listId = useId();

  // The search runs once typing pauses, not on every key (a scanner's digits never start one).
  const queried = useDebouncedValue(search, SEARCH_DEBOUNCE_MS);
  const { data: searchData, isFetching, isPlaceholderData } = usePOSProductSearch(queried, !choose, true);

  const focusScan = useCallback(() => inputRef.current?.focus(), [inputRef]);

  const onChoose = useCallback((item: POSScanItem) => {
    const chips = navRows([item])[0].chips ?? [];
    setChoose(item);
    setActive({ list: null, index: 0 });
    setExpanded({ productId: item.id, chip: firstActive(chips) });
    setDismissed(false);
    setNavigated(false);
  }, []);

  const { scan, add, note, setNote, clearNote, scanning, flash } = useScanAdd({ onAdd, focusScan, setSearch, onChoose });

  const searched = search.length >= MIN_QUERY;
  const products = useMemo<POSProduct[]>(
    () => (choose ? [choose] : searched ? searchData?.products ?? [] : []),
    [choose, searched, searchData]
  );
  const rows = useMemo(() => navRows(products), [products]);
  const disabledRows = useMemo(() => rows.map((row) => row.disabled), [rows]);

  // Shown: a chosen product, or results for 2+ characters (the last ones, muted, while the next arrive).
  const open = !!choose || (!dismissed && searched && searchData !== undefined);
  // Old results under new text are shown but never picked by a key.
  const { stale, searching } = searchListState({
    typed: search,
    queried,
    hasChoice: !!choose,
    isPlaceholderData,
    isFetching,
  });
  const live = open && !stale;

  const activeIndex = choose ? 0 : active.list === products ? active.index : firstActive(disabledRows);
  const activeProduct = products[activeIndex];
  const openRow = expanded && products.some((p) => p.id === expanded.productId) ? expanded : null;
  const activeExpanded = !!openRow && openRow.productId === activeProduct?.id;

  const resetList = useCallback(() => {
    setChoose(null);
    setExpanded(null);
    setNavigated(false);
  }, []);

  // Typing: a new search (the scan note goes, the list opens again).
  const changeSearch = useCallback(
    (text: string) => {
      setSearch(text);
      clearNote();
      setDismissed(false);
      resetList();
    },
    [clearNote, resetList]
  );

  // Every add from the list clears the box, as the old panel did.
  const addFromList = useCallback(
    (product: POSProduct, variantId?: string) => {
      add(product, variantId);
      setSearch("");
      setDismissed(false);
      resetList();
    },
    [add, resetList]
  );

  const openChips = useCallback(
    (index: number) => {
      const chips = rows[index]?.chips;
      const product = products[index];
      if (!chips || !product) return;
      setActive({ list: products, index });
      setExpanded({ productId: product.id, chip: firstActive(chips) });
    },
    [rows, products]
  );

  // A click on a row (a product with options opens its chips) or on a chip (variantId).
  const pick = useCallback(
    (product: POSProduct, variantId?: string) => {
      if (variantId) {
        addFromList(product, variantId);
        return;
      }
      const index = products.indexOf(product);
      const row = rows[index];
      if (!row || row.disabled) return;
      if (row.chips) openChips(index);
      else addFromList(product);
    },
    [products, rows, addFromList, openChips]
  );

  const moveRow = (step: 1 | -1) => {
    const next = moveActive(disabledRows, activeIndex, step);
    setActive({ list: products, index: next });
    if (next !== activeIndex) setExpanded(null);
    setNavigated(true);
  };

  // The pointer on a sellable chip makes it the active one, so "Pin {size}" pins the chip under the mouse.
  const hoverChip = useCallback(
    (index: number, chip: number) => {
      const product = products[index];
      const chips = rows[index]?.chips;
      if (!product || !chips || chips[chip] !== false || expanded?.productId !== product.id) return;
      setActive({ list: products, index });
      setExpanded({ productId: product.id, chip });
    },
    [products, rows, expanded]
  );

  // A quick tile pinned on a product with options: the list shows that product alone with its chips
  // (as a scan answer that doesn't say which size), and the cursor goes to the scan box for ← / → and Enter.
  const chooseProduct = useCallback(
    (product: POSProduct) => {
      setSearch("");
      clearNote();
      onChoose(product);
      focusScan();
    },
    [clearNote, onChoose, focusScan]
  );

  const moveChip = (step: 1 | -1) => {
    const chips = rows[activeIndex]?.chips;
    if (!chips || !openRow) return;
    setExpanded({ ...openRow, chip: moveActive(chips, openRow.chip, step) });
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      // Read the box itself: a fast scanner can press Enter right after the last digit.
      const code = e.currentTarget.value.trim();
      const decision = scanBoxEnter(code, live && products.length > 0, navigated);
      if (decision === "none") return;
      e.preventDefault();
      if (decision === "scan") {
        resetList();
        scan(code);
        return;
      }
      const action = enterAction(rows[activeIndex], activeExpanded, openRow?.chip ?? -1);
      if (action.kind === "add") addFromList(activeProduct);
      else if (action.kind === "open") openChips(activeIndex);
      else if (action.kind === "addChip") addFromList(activeProduct, activeProduct.variants?.[action.chip]?.id);
      return;
    }
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && live && products.length > 0) {
      e.preventDefault();
      moveRow(e.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if ((e.key === "ArrowRight" || e.key === "ArrowLeft") && live && activeExpanded) {
      e.preventDefault();
      moveChip(e.key === "ArrowRight" ? 1 : -1);
      return;
    }
    if (e.key === "Escape") {
      // Esc closes the list first, then clears the text.
      if (open) {
        e.preventDefault();
        setDismissed(true);
        resetList();
      } else if (search) {
        e.preventDefault();
        changeSearch("");
      }
    }
  };

  // A scan from outside the box (the global scan capture): the open list closes first, as the box's own Enter does.
  const scanCode = useCallback(
    (code: string) => {
      resetList();
      return scan(code);
    },
    [resetList, scan]
  );

  const optionId = (index: number) => `${listId}-row-${index}`;
  const chipId = (index: number, chip: number) => `${listId}-row-${index}-chip-${chip}`;
  const activeOptionId = !live
    ? undefined
    : activeExpanded && openRow && openRow.chip >= 0
      ? chipId(activeIndex, openRow.chip)
      : activeIndex >= 0
        ? optionId(activeIndex)
        : undefined;

  return {
    /** The store setting and the raw answer (priceText reads prices_include_gst) */
    searchData,
    search,
    setSearch,
    /** Scans a code as the box's Enter would (closes the list); settles when the answer is handled */
    scan: scanCode,
    add,
    /** Opens a product's chips in the list (a quick tile on a product with options) */
    choose: chooseProduct,
    /** Shows a note in the scan row (the quick items' and pin star's messages) */
    notify: setNote,
    bar: {
      search,
      onSearchChange: changeSearch,
      onKeyDown,
      note,
      scanning,
      searching,
      flash,
      expanded: open,
      listId,
      activeOptionId,
    },
    list: {
      id: listId,
      open,
      stale,
      products,
      rows,
      activeIndex: live ? activeIndex : -1,
      expandedId: openRow?.productId ?? null,
      activeChip: openRow?.chip ?? -1,
      optionId,
      chipId,
      onPick: pick,
      onHoverChip: hoverChip,
    },
  };
}
