// Run: pnpm test
import test from "node:test";
import assert from "node:assert/strict";
import type { SpecCatalogue, SpecField, SpecGroup, UnitFamily } from "@/services/specFields.service";
import {
  NEW_GROUP,
  createRequest,
  editFormOf,
  emptyFieldForm,
  groupRenameRequest,
  kindText,
  moveCustomField,
  updateRequest,
  type FieldFormState,
} from "./fieldForm";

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
  { name: "Packing", builtin: false },
];

const FAMILIES: UnitFamily[] = [
  { key: "length", label: "Length", units: ["mm", "cm", "inch", "feet"] },
  { key: "weight", label: "Weight", units: ["g", "kg"] },
  { key: "load", label: "Load", units: ["kg", "tonne"] },
  { key: "volume", label: "Volume", units: ["ml", "litre"] },
];

// Catalogue order: groups in order, built-ins first inside a group, then custom fields.
const FIELDS: SpecField[] = [
  field("material", "Material", "Material and finish"),
  field("length", "Length", "Dimensions", { kind: "measure", units: ["mm", "cm", "inch", "feet"] }),
  field("c_thread_pitch", "Thread pitch", "Dimensions", { kind: "measure", units: ["mm"], family: "length" }),
  field("c_slot_depth", "Slot depth", "Dimensions", { kind: "measure", units: ["mm", "cm"], family: "length" }),
  field("c_thread_type", "Thread type", "Fasteners", { is_active: false }),
  field("c_drive", "Drive", "Fasteners"),
  field("c_pieces", "Pieces per pack", "Packing", { kind: "count" }),
];

const CATALOGUE: SpecCatalogue = { fields: FIELDS, groups: GROUPS, unitFamilies: FAMILIES };

const form = (extra: Partial<FieldFormState>): FieldFormState => ({ ...emptyFieldForm(), ...extra });

test("createRequest builds a list field in an existing group", () => {
  assert.deepEqual(createRequest(form({ label: "  Finish   grade ", group: "Fasteners", kind: "list" }), CATALOGUE), {
    ok: true,
    value: { label: "Finish grade", group: "Fasteners", kind: "list" },
  });
});

test("createRequest takes a new group in the spelling of an existing one", () => {
  const typed = form({ label: "Grade", group: NEW_GROUP, newGroup: "  dimensions ", kind: "count" });
  assert.deepEqual(createRequest(typed, CATALOGUE), {
    ok: true,
    value: { label: "Grade", group: "Dimensions", kind: "count" },
  });
  const fresh = form({ label: "Grade", group: NEW_GROUP, newGroup: "  Screws   and nuts ", kind: "count" });
  assert.deepEqual(createRequest(fresh, CATALOGUE), {
    ok: true,
    value: { label: "Grade", group: "Screws and nuts", kind: "count" },
  });
});

test("createRequest sends a measure field's units in the family's order", () => {
  const typed = form({ label: "Reach", group: "Dimensions", kind: "measure", family: "length", units: ["inch", "mm"] });
  assert.deepEqual(createRequest(typed, CATALOGUE), {
    ok: true,
    value: { label: "Reach", group: "Dimensions", kind: "measure", family: "length", units: ["mm", "inch"] },
  });
});

test("createRequest checks label, group, type, family and units in that order", () => {
  const problem = (extra: Partial<FieldFormState>) => {
    const result = createRequest(form(extra), CATALOGUE);
    return result.ok ? null : result.problem;
  };
  assert.equal(problem({ label: "", group: "", kind: "" }), "Label must be 1 to 30 characters on one line");
  assert.equal(problem({ label: "MATERIAL", group: "Type", kind: "list" }), "Material is already a field");
  assert.equal(problem({ label: "Grade", group: "", kind: "list" }), "Choose a group");
  assert.equal(
    problem({ label: "Grade", group: NEW_GROUP, newGroup: "  ", kind: "list" }),
    "Group must be 1 to 40 characters on one line"
  );
  assert.equal(problem({ label: "Grade", group: "Type", kind: "" }), "Choose a type");
  assert.equal(problem({ label: "Grade", group: "Type", kind: "measure" }), "Pick a unit family");
  assert.equal(problem({ label: "Grade", group: "Type", kind: "measure", family: "weight", units: [] }), "Pick at least one unit");
  // Units of another family don't count
  assert.equal(
    problem({ label: "Grade", group: "Type", kind: "measure", family: "weight", units: ["mm"] }),
    "Pick at least one unit"
  );
});

test("createRequest ignores family and units for list and count fields", () => {
  const typed = form({ label: "Grade", group: "Type", kind: "count", family: "length", units: ["mm"] });
  assert.deepEqual(createRequest(typed, CATALOGUE), { ok: true, value: { label: "Grade", group: "Type", kind: "count" } });
});

test("editFormOf starts from the saved field", () => {
  const pitch = FIELDS[2];
  assert.deepEqual(editFormOf(pitch), {
    label: "Thread pitch",
    group: "Dimensions",
    newGroup: "",
    kind: "measure",
    family: "length",
    units: ["mm"],
  });
});

test("updateRequest sends only what changed, or null", () => {
  const pitch = FIELDS[2];
  assert.deepEqual(updateRequest(pitch, editFormOf(pitch), CATALOGUE), { ok: true, value: null });
  // Spaces around the label are no change
  assert.deepEqual(updateRequest(pitch, { ...editFormOf(pitch), label: " Thread  pitch " }, CATALOGUE), {
    ok: true,
    value: null,
  });
  // A change of capitals is a change
  assert.deepEqual(updateRequest(pitch, { ...editFormOf(pitch), label: "Thread Pitch" }, CATALOGUE), {
    ok: true,
    value: { label: "Thread Pitch" },
  });
  assert.deepEqual(updateRequest(pitch, { ...editFormOf(pitch), group: "Fasteners" }, CATALOGUE), {
    ok: true,
    value: { group: "Fasteners" },
  });
  assert.deepEqual(
    updateRequest(pitch, { ...editFormOf(pitch), group: NEW_GROUP, newGroup: "Threads" }, CATALOGUE),
    { ok: true, value: { group: "Threads" } }
  );
  // A new group typed as the current one is no change
  assert.deepEqual(
    updateRequest(pitch, { ...editFormOf(pitch), group: NEW_GROUP, newGroup: "DIMENSIONS" }, CATALOGUE),
    { ok: true, value: null }
  );
  assert.deepEqual(updateRequest(pitch, { ...editFormOf(pitch), units: ["inch", "mm"] }, CATALOGUE), {
    ok: true,
    value: { units: ["mm", "inch"] },
  });
});

test("updateRequest checks the label against the other fields and needs a unit", () => {
  const pitch = FIELDS[2];
  const problem = (extra: Partial<FieldFormState>) => {
    const result = updateRequest(pitch, { ...editFormOf(pitch), ...extra }, CATALOGUE);
    return result.ok ? null : result.problem;
  };
  assert.equal(problem({ label: "slot depth" }), "Slot depth is already a field");
  assert.equal(problem({ label: "x".repeat(31) }), "Label must be 1 to 30 characters on one line");
  assert.equal(problem({ group: NEW_GROUP, newGroup: "" }), "Group must be 1 to 40 characters on one line");
  assert.equal(problem({ units: [] }), "Pick at least one unit");
});

test("updateRequest never sends units for list and count fields", () => {
  const drive = FIELDS[5];
  assert.deepEqual(updateRequest(drive, { ...editFormOf(drive), units: ["mm"] }, CATALOGUE), { ok: true, value: null });
});

test("moveCustomField swaps a field with its neighbour in the same group", () => {
  // Every custom key, in catalogue order, as PUT /order wants them
  assert.deepEqual(moveCustomField(FIELDS, "c_slot_depth", -1), [
    "c_slot_depth",
    "c_thread_pitch",
    "c_thread_type",
    "c_drive",
    "c_pieces",
  ]);
  assert.deepEqual(moveCustomField(FIELDS, "c_thread_type", 1), [
    "c_thread_pitch",
    "c_slot_depth",
    "c_drive",
    "c_thread_type",
    "c_pieces",
  ]);
});

test("moveCustomField won't move past the group's ends or a built-in field", () => {
  assert.equal(moveCustomField(FIELDS, "c_thread_pitch", -1), null); // built-in Length above it
  assert.equal(moveCustomField(FIELDS, "c_slot_depth", 1), null); // next group below it
  assert.equal(moveCustomField(FIELDS, "c_thread_type", -1), null);
  assert.equal(moveCustomField(FIELDS, "c_pieces", 1), null);
  assert.equal(moveCustomField(FIELDS, "length", 1), null);
  assert.equal(moveCustomField(FIELDS, "c_missing", 1), null);
});

test("groupRenameRequest checks the name and matches other groups' spelling", () => {
  assert.deepEqual(groupRenameRequest("Fasteners", " Screws   and fasteners ", GROUPS), {
    ok: true,
    value: "Screws and fasteners",
  });
  // A merge takes the other group's spelling (built-in groups too)
  assert.deepEqual(groupRenameRequest("Fasteners", "packing", GROUPS), { ok: true, value: "Packing" });
  assert.deepEqual(groupRenameRequest("Fasteners", "dimensions", GROUPS), { ok: true, value: "Dimensions" });
  // Its own capitals may change
  assert.deepEqual(groupRenameRequest("Fasteners", "FASTENERS", GROUPS), { ok: true, value: "FASTENERS" });
  // The same spelling is no change
  assert.deepEqual(groupRenameRequest("Fasteners", " Fasteners ", GROUPS), { ok: true, value: null });
  assert.deepEqual(groupRenameRequest("Fasteners", "", GROUPS), {
    ok: false,
    problem: "Group must be 1 to 40 characters on one line",
  });
});

test("kindText names the type and a measure field's units", () => {
  assert.equal(kindText(FIELDS[0]), "Pick list");
  assert.equal(kindText(FIELDS[3]), "Number with unit (mm, cm)");
  assert.equal(kindText(FIELDS[6]), "Whole number");
});
