"use client";

import { useState } from "react";
import Label from "@/components/form/Label";
import Select from "@/components/form/Select";
import type { Category } from "@/services/category.service";
import {
  hiddenCategoryWarning,
  mainCategoryIdOf,
  mainCategoryOptions,
  subcategoryOptions,
} from "@/utils/categoryOptions";
import CategoryQuickAddModal from "./CategoryQuickAddModal";
import FieldError from "./FieldError";

/** Value of the "+ Add new…" entry at the end of both lists. */
const ADD_NEW = "__add_new__";

interface CategoryPickerProps {
  tree: Category[] | undefined;
  loading: boolean;
  /** The product's category_id: always a subcategory once picked */
  categoryId: string;
  /** Category chosen while no subcategory is picked yet */
  pickedMain: string;
  onPickMain: (mainId: string) => void;
  onPickSub: (subId: string) => void;
  /** categories.create */
  canAdd: boolean;
  error?: { message: string };
}

const loadingBox = (
  <div className="flex h-11 items-center justify-center rounded-lg border border-gray-300 bg-gray-50 dark:border-gray-700 dark:bg-gray-800">
    <span className="text-sm text-gray-500">Loading categories...</span>
  </div>
);

/**
 * Category, then Subcategory. The product is saved on the subcategory; the Category shown
 * comes from the saved subcategory's parent, or from what the admin just picked.
 */
export default function CategoryPicker({
  tree,
  loading,
  categoryId,
  pickedMain,
  onPickMain,
  onPickSub,
  canAdd,
  error,
}: CategoryPickerProps) {
  // null = closed; "main" or "sub" = which list asked for a new entry.
  const [adding, setAdding] = useState<"main" | "sub" | null>(null);

  const mainId = categoryId ? mainCategoryIdOf(tree, categoryId) || pickedMain : pickedMain;
  const main = tree?.find((node) => node.id === mainId) ?? null;
  const addEntry = (disabled: boolean) =>
    canAdd ? [{ value: ADD_NEW, label: "+ Add new…", disabled }] : [];
  const mainOptions = [...mainCategoryOptions(tree), ...addEntry(false)];
  const subOptions = [...subcategoryOptions(tree, mainId), ...addEntry(!main)];
  // A legacy product sits on a main category: leave Subcategory empty so the admin picks one.
  const subValue = categoryId && categoryId !== mainId ? categoryId : "";
  const warning = hiddenCategoryWarning(tree, subValue);

  return (
    <>
      <div>
        <Label htmlFor="category-main">Category *</Label>
        {loading ? (
          loadingBox
        ) : (
          <Select
            id="category-main"
            options={mainOptions}
            placeholder="Select category"
            value={mainId}
            onChange={(value) => {
              if (value === ADD_NEW) setAdding("main");
              else if (value !== mainId) onPickMain(value);
            }}
          />
        )}
        {!loading && mainOptions.length === 0 && (
          <p className="mt-1 text-xs text-gray-500">No categories yet. Add them in Categories.</p>
        )}
      </div>

      <div>
        <Label htmlFor="category">Subcategory *</Label>
        {loading ? (
          loadingBox
        ) : (
          <Select
            id="category"
            options={subOptions}
            placeholder={main ? "Select subcategory" : "Choose a category first"}
            value={subValue}
            onChange={(value) => {
              if (value === ADD_NEW) setAdding("sub");
              else onPickSub(value);
            }}
          />
        )}
        {!loading && main && subOptions.length === 0 && (
          <p className="mt-1 text-xs text-gray-500">
            {main.name} has no subcategories yet. Products go on subcategories.
          </p>
        )}
        <FieldError error={error} />
      </div>

      {warning && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 lg:col-span-2 dark:border-amber-900/40 dark:bg-amber-900/20 dark:text-amber-300"
        >
          {warning}
        </p>
      )}

      {adding && (
        <CategoryQuickAddModal
          parent={adding === "sub" ? main : null}
          onClose={() => setAdding(null)}
          onCreated={(category) => {
            if (adding === "sub") onPickSub(category.id);
            else onPickMain(category.id);
          }}
        />
      )}
    </>
  );
}
