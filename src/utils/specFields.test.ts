// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { SpecField, SpecGroup, UnitFamily } from "@/services/specFields.service";
import {
  GROUP_MAX,
  LABEL_MAX,
  familyUnits,
  fieldsForProduct,
  groupFields,
  groupProblem,
  labelProblem,
  matchGroup,
  oneLine,
  optionFieldGroups,
  orderByCatalogue,
} from "./specFields";

const field = (key: string, label: string, group: string, extra: Partial<SpecField> = {}): SpecField => ({
  key,
  label,
  kind: "list",
  group,
  units: [],
  builtin: !key.startsWith("c_"),
  is_active: true,
  family: null,
  ...extra,
});

const GROUPS: SpecGroup[] = [
  { name: "Material and finish", builtin: true },
  { name: "Type", builtin: true },
  { name: "Dimensions", builtin: true },
  { name: "Fasteners", builtin: false },
];

const FIELDS: SpecField[] = [
  field("material", "Material", "Material and finish"),
  field("head_type", "Head type", "Type"),
  field("length", "Length", "Dimensions", { kind: "measure", units: ["mm", "cm", "inch"] }),
  field("c_thread_pitch", "Thread pitch", "Dimensions", { kind: "measure", units: ["mm"], family: "length" }),
  field("c_thread_type", "Thread type", "Fasteners", { is_active: false }),
];

test("oneLine collapses spaces like the server", () => {
  assert.equal(oneLine("  Thread   pitch \t "), "Thread pitch");
  assert.equal(oneLine("   "), "");
});

test("labelProblem mirrors the server's label rules", () => {
  const message = `Label must be 1 to ${LABEL_MAX} characters on one line`;
  assert.equal(LABEL_MAX, 30);
  assert.equal(labelProblem("", FIELDS), message);
  assert.equal(labelProblem("    ", FIELDS), message);
  assert.equal(labelProblem("a".repeat(31), FIELDS), message);
  assert.equal(labelProblem("a".repeat(30), FIELDS), null);
  // Spaces collapse before the length check
  assert.equal(labelProblem(` ${"a".repeat(15)}    ${"b".repeat(14)} `, FIELDS), null);
  assert.equal(labelProblem("Thread\nsize", FIELDS), message);
  assert.equal(labelProblem("Thread\rsize", FIELDS), message);
  // Characters, not UTF-16 units: an emoji counts as one character, as on the server
  assert.equal(labelProblem("😀".repeat(30), FIELDS), null);
  assert.equal(labelProblem("Pieces per pack", FIELDS), null);
});

test("labelProblem refuses a label in use, ignoring case, and names the existing spelling", () => {
  assert.equal(labelProblem("material", FIELDS), "Material is already a field");
  assert.equal(labelProblem("  THREAD   pitch ", FIELDS), "Thread pitch is already a field");
  // Hidden fields count too
  assert.equal(labelProblem("thread type", FIELDS), "Thread type is already a field");
  // The field being edited may keep its label or change its capitals
  assert.equal(labelProblem("Thread Pitch", FIELDS, "c_thread_pitch"), null);
  assert.equal(labelProblem("Thread type", FIELDS, "c_thread_pitch"), "Thread type is already a field");
});

test("groupProblem mirrors the server's group rules", () => {
  const message = `Group must be 1 to ${GROUP_MAX} characters on one line`;
  assert.equal(GROUP_MAX, 40);
  assert.equal(groupProblem(""), message);
  assert.equal(groupProblem("  "), message);
  assert.equal(groupProblem("g".repeat(41)), message);
  assert.equal(groupProblem("g".repeat(40)), null);
  assert.equal(groupProblem("Screws\nand fasteners"), message);
  assert.equal(groupProblem("  Screws   and fasteners "), null);
});

test("matchGroup takes the spelling of an existing group", () => {
  assert.equal(matchGroup(" dimensions ", GROUPS), "Dimensions");
  assert.equal(matchGroup("FASTENERS", GROUPS), "Fasteners");
  assert.equal(matchGroup("  New   group ", GROUPS), "New group");
});

test("groupFields follows the server's group list and keeps the field order", () => {
  const grouped = groupFields(FIELDS, GROUPS);
  assert.deepEqual(
    grouped.map((g) => [g.group.name, g.fields.map((f) => f.key)]),
    [
      ["Material and finish", ["material"]],
      ["Type", ["head_type"]],
      ["Dimensions", ["length", "c_thread_pitch"]],
      ["Fasteners", ["c_thread_type"]],
    ]
  );
  assert.equal(grouped[3].group.builtin, false);
});

test("groupFields drops empty groups and keeps a field of an unlisted group at the end", () => {
  const fields = [field("c_x", "X", "Odd group"), field("material", "Material", "Material and finish")];
  const grouped = groupFields(fields, GROUPS);
  assert.deepEqual(
    grouped.map((g) => [g.group.name, g.group.builtin, g.fields.map((f) => f.key)]),
    [
      ["Material and finish", true, ["material"]],
      ["Odd group", false, ["c_x"]],
    ]
  );
});

test("fieldsForProduct shows active fields and hidden fields the product already has", () => {
  assert.deepEqual(
    fieldsForProduct(FIELDS, []).map((f) => f.key),
    ["material", "head_type", "length", "c_thread_pitch"]
  );
  assert.deepEqual(
    fieldsForProduct(FIELDS, new Set(["c_thread_type"])).map((f) => f.key),
    ["material", "head_type", "length", "c_thread_pitch", "c_thread_type"]
  );
});

test("orderByCatalogue puts known keys in catalogue order, then the rest A to Z", () => {
  const order = FIELDS.map((f) => f.key);
  assert.deepEqual(orderByCatalogue(["c_thread_pitch", "material", "length"], order), [
    "material",
    "length",
    "c_thread_pitch",
  ]);
  assert.deepEqual(orderByCatalogue(["zeta", "length", "alpha"], order), ["length", "alpha", "zeta"]);
  assert.deepEqual(orderByCatalogue(new Set(["b", "a"]), []), ["a", "b"]);
});

test("familyUnits keeps the ticked units in the family's order, each once", () => {
  const length: UnitFamily = { key: "length", label: "Length", units: ["mm", "cm", "inch", "feet"] };
  assert.deepEqual(familyUnits(length, ["inch", "mm", "inch"]), ["mm", "inch"]);
  assert.deepEqual(familyUnits(length, ["kg"]), []);
  assert.deepEqual(familyUnits(length, []), []);
});

test("optionFieldGroups offers active list and measure fields under their groups, never count fields", () => {
  const fields = [...FIELDS, field("hole_count", "Number of holes", "Dimensions", { kind: "count" })];
  const grouped = optionFieldGroups(fields, GROUPS, [], null);
  assert.deepEqual(
    grouped.map((g) => [g.group.name, g.fields.map((f) => f.key)]),
    [
      ["Material and finish", ["material"]],
      ["Type", ["head_type"]],
      ["Dimensions", ["length", "c_thread_pitch"]],
    ]
  );
});

test("optionFieldGroups leaves out fields other options use, but keeps the option's own field", () => {
  const used = ["material", "c_thread_pitch"];
  assert.deepEqual(
    optionFieldGroups(FIELDS, GROUPS, used, "c_thread_pitch").flatMap((g) => g.fields.map((f) => f.key)),
    ["head_type", "length", "c_thread_pitch"]
  );
  // A custom option (no field) sees neither used field
  assert.deepEqual(
    optionFieldGroups(FIELDS, GROUPS, used, null).flatMap((g) => g.fields.map((f) => f.key)),
    ["head_type", "length"]
  );
});

test("optionFieldGroups offers a hidden field only to the option that already uses it", () => {
  const keys = (own: string | null, used: string[]) =>
    optionFieldGroups(FIELDS, GROUPS, used, own).flatMap((g) => g.fields.map((f) => f.key));
  assert.ok(!keys(null, []).includes("c_thread_type"));
  assert.ok(!keys("material", ["material", "c_thread_type"]).includes("c_thread_type"));
  const own = optionFieldGroups(FIELDS, GROUPS, ["c_thread_type"], "c_thread_type");
  assert.deepEqual(own.at(-1)?.group.name, "Fasteners");
  assert.deepEqual(own.at(-1)?.fields.map((f) => f.key), ["c_thread_type"]);
});
