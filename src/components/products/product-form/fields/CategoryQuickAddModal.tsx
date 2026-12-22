"use client";

import React, { useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Modal } from "@/components/ui/modal";
import Label from "@/components/form/Label";
import Input from "@/components/form/input/InputField";
import { categoryKeys } from "@/hooks/queryKeys";
import { categoryService, type Category } from "@/services/category.service";
import { quickAddCategoryRequest, quickAddNameProblem } from "@/utils/categoryOptions";

interface CategoryQuickAddModalProps {
  /** null = a main category; otherwise a subcategory under this category */
  parent: Category | null;
  onClose: () => void;
  /** Called with the new category once the server saved it */
  onCreated: (category: Category) => void;
}

/**
 * "+ Add new…" from the product form's Category / Subcategory dropdowns: asks for the name
 * only. Portaled to <body>, because the product form can't hold a second form. Mount it only
 * while open, so it starts empty each time.
 */
export default function CategoryQuickAddModal(props: CategoryQuickAddModalProps) {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  if (!mounted) return null;
  return createPortal(
    <Modal isOpen onClose={props.onClose} className="m-4 max-w-md p-6 sm:p-8">
      <QuickAddBody {...props} />
    </Modal>,
    document.body
  );
}

function QuickAddBody({ parent, onClose, onCreated }: CategoryQuickAddModalProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      // The API answers { category, status }; the service is typed as the category itself.
      const res = (await categoryService.createCategory(quickAddCategoryRequest(name, parent))) as unknown as
        Category & { category?: Category };
      return res.category ?? res;
    },
    onSuccess: async (category) => {
      await queryClient.invalidateQueries({ queryKey: categoryKeys.all });
      onCreated(category);
      onClose();
    },
    onError: (error: Error) => setServerError(error?.message || "Could not add the category"),
  });

  const problem = quickAddNameProblem(name);
  const isSub = !!parent;
  const startsAsDraft = isSub && parent.status !== "active";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTried(true);
    setServerError(null);
    if (problem || isPending) return;
    mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <h3 className="text-lg font-semibold text-gray-800 dark:text-white/90">
        {isSub ? `Add a subcategory to ${parent.name}` : "Add a category"}
      </h3>
      <div>
        <Label htmlFor="quick-category-name">Name *</Label>
        <Input
          id="quick-category-name"
          value={name}
          error={tried && !!problem}
          onChange={(e) => setName(e.target.value)}
          placeholder={isSub ? "e.g. Door Locks" : "e.g. Hardware"}
          autoFocus
        />
        {tried && problem && <p className="mt-1 text-xs text-error-500">{problem}</p>}
        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
          {startsAsDraft
            ? `${parent.name} isn't Active, so the new subcategory starts as Draft. Change it in Categories.`
            : "Shown in the app, on the website and in POS. Change the details later in Categories."}
        </p>
      </div>
      {serverError && (
        <p role="alert" className="rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/10 dark:text-error-400">
          {serverError}
        </p>
      )}
      <div className="flex justify-end gap-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg px-4 py-2.5 text-sm font-medium text-gray-700 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 dark:text-gray-400 dark:ring-gray-700 dark:hover:bg-white/[0.03]"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-brand-500 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-600 disabled:opacity-50"
        >
          {isPending ? "Adding..." : "Add"}
        </button>
      </div>
    </form>
  );
}
