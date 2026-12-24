import type { Category, CreateCategoryRequest } from "@/services/category.service";

export interface CategoryOption {
  value: string;
  label: string;
  disabled?: boolean;
}

const STATUS_SUFFIX: Partial<Record<Category["status"], string>> = {
  draft: " (Draft)",
  inactive: " (Inactive)",
  archived: " (Archived)",
};

const collectIds = (category: Category, into: Set<string>) => {
  into.add(category.id);
  category.children?.forEach((child) => collectIds(child, into));
};

/** Ids of a category and all its descendants, found anywhere in the tree. */
export const subtreeIds = (tree: Category[], id: string): Set<string> => {
  const ids = new Set<string>();
  const visit = (nodes: Category[]) => {
    nodes.forEach((node) => {
      if (node.id === id) collectIds(node, ids);
      else if (node.children?.length) visit(node.children);
    });
  };
  visit(tree);
  return ids;
};

/**
 * Flatten the API tree into dropdown options labelled with the full path
 * ("Hardware › Door Hardware › Door Handle"), in tree order. Non-active
 * categories get a status suffix; archived ones are left out by default.
 * `onlySubcategories` lists only second-level categories (where products go);
 * `onlyMainCategories` lists only top-level ones (parent choices).
 */
export const flattenCategoryOptions = (
  tree: Category[] | undefined,
  {
    excludeArchived = true,
    excludeIds = [] as Iterable<string>,
    onlySubcategories = false,
    onlyMainCategories = false,
  } = {}
): CategoryOption[] => {
  const excluded = new Set(excludeIds);
  const options: CategoryOption[] = [];

  const walk = (nodes: Category[], prefix: string[]) => {
    nodes.forEach((node) => {
      if (excluded.has(node.id)) return;
      if (excludeArchived && node.status === "archived") return;
      const path = [...prefix, node.name];
      const isMain = prefix.length === 0;
      if (!(onlySubcategories && isMain) && !(onlyMainCategories && !isMain)) {
        options.push({
          value: node.id,
          label: path.join(" › ") + (STATUS_SUFFIX[node.status] ?? ""),
        });
      }
      if (node.children?.length) walk(node.children, path);
    });
  };

  walk((tree ?? []).filter((cat) => !cat.parent_id), []);
  return options;
};

/**
 * Levels in a category's own subtree: 1 for a leaf, 2 with children, and so
 * on. Pass a tree loaded with `include_archived`, because the server counts
 * archived descendants too. Unknown ids count as 1.
 */
export const subtreeHeight = (tree: Category[] | undefined, id: string): number => {
  const heightOf = (node: Category): number =>
    1 + Math.max(0, ...(node.children ?? []).map(heightOf));
  let found: Category | undefined;
  const visit = (nodes: Category[]) => {
    nodes.forEach((node) => {
      if (found) return;
      if (node.id === id) found = node;
      else if (node.children?.length) visit(node.children);
    });
  };
  visit(tree ?? []);
  return found ? heightOf(found) : 1;
};

/**
 * Parent choices for the category form. Categories are two levels deep, so a
 * parent must be a main category. Never the category itself, never archived.
 * (A category that has children can't take a parent: the form hides the field.)
 */
export const parentCategoryOptions = (
  tree: Category[] | undefined,
  selfId?: string
): CategoryOption[] => [
  { value: "", label: "None (main category)" },
  ...flattenCategoryOptions(tree, {
    excludeIds: selfId ? [selfId] : [],
    onlyMainCategories: true,
  }),
];

// ---------------------------------------------------------------------------
// Two-step picker on the product form: Category, then Subcategory
// ---------------------------------------------------------------------------

const optionOf = (node: Category): CategoryOption => ({
  value: node.id,
  label: node.name + (STATUS_SUFFIX[node.status] ?? ""),
});

/** Finds a category anywhere in the tree, with its main (top-level) category. */
const findWithMain = (
  tree: Category[] | undefined,
  id: string
): { node: Category; main: Category } | null => {
  if (!id) return null;
  for (const main of tree ?? []) {
    if (main.id === id) return { node: main, main };
    const stack = [...(main.children ?? [])];
    while (stack.length) {
      const node = stack.shift() as Category;
      if (node.id === id) return { node, main };
      stack.push(...(node.children ?? []));
    }
  }
  return null;
};

/** Main categories for the Category dropdown (names only, status suffix, no archived). */
export const mainCategoryOptions = (tree: Category[] | undefined): CategoryOption[] =>
  (tree ?? []).filter((node) => !node.parent_id && node.status !== "archived").map(optionOf);

/** Subcategories of one main category for the Subcategory dropdown (no archived). */
export const subcategoryOptions = (tree: Category[] | undefined, mainId: string): CategoryOption[] => {
  const main = mainId ? (tree ?? []).find((node) => node.id === mainId) : undefined;
  return (main?.children ?? []).filter((node) => node.status !== "archived").map(optionOf);
};

/** The main category a category sits under (itself for a main category); "" when unknown. */
export const mainCategoryIdOf = (tree: Category[] | undefined, id: string): string =>
  findWithMain(tree, id)?.main.id ?? "";

const hiddenFromCustomers = (node: Category) => node.status !== "active" || !node.show_on_app;

/**
 * Warning when the product's subcategory, or the category above it, is not Active or not
 * shown in the app: customers can't see the product, whatever its own status.
 */
export const hiddenCategoryWarning = (tree: Category[] | undefined, id: string): string | null => {
  const found = findWithMain(tree, id);
  if (!found) return null;
  const hidden = [found.main, found.node].find(hiddenFromCustomers);
  return hidden ? `Customers won't see this product: the category ${hidden.name} is hidden.` : null;
};

// ---------------------------------------------------------------------------
// "+ Add new…" on the product form
// ---------------------------------------------------------------------------

const QUICK_NAME_MIN = 2;
const QUICK_NAME_MAX = 255;

/** Client check of a quick-added category name (the server re-checks). */
export const quickAddNameProblem = (name: string): string | null => {
  const trimmed = name.trim();
  if (!trimmed) return "Enter a name";
  if (trimmed.length < QUICK_NAME_MIN || trimmed.length > QUICK_NAME_MAX) {
    return `Name must be ${QUICK_NAME_MIN}-${QUICK_NAME_MAX} characters`;
  }
  return null;
};

/**
 * Request body for a category added from the product form: Active and shown in the app, on
 * the website and in POS. Under a parent that isn't Active it starts as Draft, because the
 * server refuses an Active subcategory there. The server picks the code and slug.
 */
export const quickAddCategoryRequest = (name: string, parent: Category | null): CreateCategoryRequest => ({
  name: name.trim(),
  parent_id: parent?.id ?? null,
  status: parent && parent.status !== "active" ? "draft" : "active",
  show_on_app: true,
  show_on_web: true,
  show_in_pos: true,
});
