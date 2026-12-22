import { test } from "node:test";
import assert from "node:assert/strict";
import type { Category } from "@/services/category.service";
import {
  hiddenCategoryWarning,
  quickAddCategoryRequest,
  quickAddNameProblem,
  mainCategoryIdOf,
  mainCategoryOptions,
  subcategoryOptions,
} from "./categoryOptions";

const cat = (id: string, name: string, extra: Partial<Category> = {}): Category =>
  ({
    id,
    name,
    slug: id,
    code: id.toUpperCase(),
    parent_id: null,
    display_order: 0,
    status: "active",
    show_on_app: true,
    show_on_web: true,
    show_in_pos: true,
    is_featured: false,
    featured_order: 0,
    depth: 0,
    is_active: true,
    created_at: "",
    updated_at: "",
    children: [],
    ...extra,
  }) as Category;

const tree: Category[] = [
  cat("hw", "Hardware", {
    children: [
      cat("locks", "Locks", { parent_id: "hw", depth: 1 }),
      cat("hinges", "Hinges", { parent_id: "hw", depth: 1, status: "draft" }),
      cat("old", "Old stuff", { parent_id: "hw", depth: 1, status: "archived" }),
    ],
  }),
  cat("paint", "Paint", {
    status: "inactive",
    children: [cat("brush", "Brushes", { parent_id: "paint", depth: 1 })],
  }),
  cat("gone", "Gone", { status: "archived" }),
  cat("tools", "Tools", {
    children: [cat("drills", "Drills", { parent_id: "tools", depth: 1, show_on_app: false })],
  }),
];

test("main categories: top level only, status suffix, archived left out", () => {
  assert.deepEqual(mainCategoryOptions(tree), [
    { value: "hw", label: "Hardware" },
    { value: "paint", label: "Paint (Inactive)" },
    { value: "tools", label: "Tools" },
  ]);
  assert.deepEqual(mainCategoryOptions(undefined), []);
});

test("subcategories: children of one category, archived left out", () => {
  assert.deepEqual(subcategoryOptions(tree, "hw"), [
    { value: "locks", label: "Locks" },
    { value: "hinges", label: "Hinges (Draft)" },
  ]);
  assert.deepEqual(subcategoryOptions(tree, ""), []);
  assert.deepEqual(subcategoryOptions(tree, "unknown"), []);
});

test("main category of a subcategory, of a main category, of an unknown id", () => {
  assert.equal(mainCategoryIdOf(tree, "locks"), "hw");
  assert.equal(mainCategoryIdOf(tree, "brush"), "paint");
  assert.equal(mainCategoryIdOf(tree, "hw"), "hw");
  assert.equal(mainCategoryIdOf(tree, "nope"), "");
  assert.equal(mainCategoryIdOf(tree, ""), "");
});

test("hidden-category warning names the hidden category", () => {
  assert.equal(hiddenCategoryWarning(tree, "locks"), null);
  assert.equal(hiddenCategoryWarning(tree, ""), null);
  assert.equal(
    hiddenCategoryWarning(tree, "hinges"),
    "Customers won't see this product: the category Hinges is hidden."
  );
  // Parent not Active: the parent is named.
  assert.equal(
    hiddenCategoryWarning(tree, "brush"),
    "Customers won't see this product: the category Paint is hidden."
  );
  // Not shown in the app.
  assert.equal(
    hiddenCategoryWarning(tree, "drills"),
    "Customers won't see this product: the category Drills is hidden."
  );
});

test("quick add: Active and on every channel; Draft under a parent that isn't Active", () => {
  assert.deepEqual(quickAddCategoryRequest("  Door Locks ", null), {
    name: "Door Locks",
    parent_id: null,
    status: "active",
    show_on_app: true,
    show_on_web: true,
    show_in_pos: true,
  });
  assert.equal(quickAddCategoryRequest("Mortise", tree[0]).parent_id, "hw");
  assert.equal(quickAddCategoryRequest("Mortise", tree[0]).status, "active");
  // The server refuses an Active subcategory under a parent that isn't Active.
  assert.equal(quickAddCategoryRequest("Rollers", tree[1]).status, "draft");
});

test("quick add name check", () => {
  assert.equal(quickAddNameProblem(""), "Enter a name");
  assert.equal(quickAddNameProblem(" a "), "Name must be 2-255 characters");
  assert.equal(quickAddNameProblem("x".repeat(256)), "Name must be 2-255 characters");
  assert.equal(quickAddNameProblem("Locks"), null);
});
