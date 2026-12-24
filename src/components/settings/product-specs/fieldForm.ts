/**
 * Pure helpers of Settings -> Product specifications: the Add field and Edit
 * dialogs, the group rename and the Up / Down order of custom fields. The server
 * re-checks everything (app/services/spec_field_service.py).
 */
import type {
  CreateSpecFieldRequest,
  SpecCatalogue,
  SpecField,
  SpecFieldKind,
  SpecGroup,
  UnitFamilyKey,
  UpdateSpecFieldRequest,
} from "@/services/specFields.service";
import { familyUnits, groupProblem, labelProblem, matchGroup, oneLine } from "@/utils/specFields";

/** The group select's "New group…" choice (a real group name can't hold a line break). */
export const NEW_GROUP = "\n new";

export interface FieldFormState {
  label: string;
  /** An existing group's name, NEW_GROUP, or "" (nothing chosen yet) */
  group: string;
  /** The typed name when group is NEW_GROUP */
  newGroup: string;
  kind: SpecFieldKind | "";
  family: UnitFamilyKey | "";
  /** Ticked units (measure fields only) */
  units: string[];
}

export type FormResult<T> = { ok: true; value: T } | { ok: false; problem: string };

export const emptyFieldForm = (): FieldFormState => ({
  label: "",
  group: "",
  newGroup: "",
  kind: "",
  family: "",
  units: [],
});

/** The Edit dialog starts from the saved field. */
export const editFormOf = (field: SpecField): FieldFormState => ({
  label: field.label,
  group: field.group,
  newGroup: "",
  kind: field.kind,
  family: field.family ?? "",
  units: [...field.units],
});

const groupOf = (form: FieldFormState, groups: readonly SpecGroup[]): FormResult<string> => {
  if (form.group === NEW_GROUP) {
    const problem = groupProblem(form.newGroup);
    return problem ? { ok: false, problem } : { ok: true, value: matchGroup(form.newGroup, groups) };
  }
  if (!form.group) return { ok: false, problem: "Choose a group" };
  return { ok: true, value: form.group };
};

/** The ticked units of the family, in its order; null when the family is unknown. */
const unitsOf = (form: FieldFormState, catalogue: SpecCatalogue): string[] | null => {
  const family = catalogue.unitFamilies.find((f) => f.key === form.family);
  return family ? familyUnits(family, form.units) : null;
};

/** Add field: the POST body, or the first problem (label, group, type, family, units). */
export const createRequest = (
  form: FieldFormState,
  catalogue: SpecCatalogue
): FormResult<CreateSpecFieldRequest> => {
  const labelIssue = labelProblem(form.label, catalogue.fields);
  if (labelIssue) return { ok: false, problem: labelIssue };
  const group = groupOf(form, catalogue.groups);
  if (!group.ok) return group;
  if (!form.kind) return { ok: false, problem: "Choose a type" };
  const request: CreateSpecFieldRequest = { label: oneLine(form.label), group: group.value, kind: form.kind };
  if (form.kind !== "measure") return { ok: true, value: request };
  const units = unitsOf(form, catalogue);
  if (units === null || !form.family) return { ok: false, problem: "Pick a unit family" };
  if (units.length === 0) return { ok: false, problem: "Pick at least one unit" };
  return { ok: true, value: { ...request, family: form.family, units } };
};

/** Edit: the PUT body with only what changed (null: nothing changed), or the first problem. */
export const updateRequest = (
  field: SpecField,
  form: FieldFormState,
  catalogue: SpecCatalogue
): FormResult<UpdateSpecFieldRequest | null> => {
  const labelIssue = labelProblem(form.label, catalogue.fields, field.key);
  if (labelIssue) return { ok: false, problem: labelIssue };
  const group = groupOf(form, catalogue.groups);
  if (!group.ok) return group;
  const changes: UpdateSpecFieldRequest = {};
  const label = oneLine(form.label);
  if (label !== field.label) changes.label = label;
  if (group.value !== field.group) changes.group = group.value;
  if (field.kind === "measure") {
    // The family never changes; the saved one decides which units count.
    const units = unitsOf({ ...form, family: field.family ?? "" }, catalogue);
    if (units !== null) {
      if (units.length === 0) return { ok: false, problem: "Pick at least one unit" };
      if (units.join(",") !== field.units.join(",")) changes.units = units;
    }
  }
  return { ok: true, value: Object.keys(changes).length ? changes : null };
};

/**
 * Up / Down: every custom key in catalogue order (as PUT /order wants them) with
 * the field swapped with the custom field next to it in the same group; null when
 * it can't move that way (end of its group, a built-in field, an unknown key).
 */
export const moveCustomField = (fields: readonly SpecField[], key: string, delta: -1 | 1): string[] | null => {
  const index = fields.findIndex((f) => f.key === key);
  const neighbour = fields[index + delta];
  if (index < 0 || fields[index].builtin || !neighbour || neighbour.builtin) return null;
  if (neighbour.group !== fields[index].group) return null;
  const keys = fields.filter((f) => !f.builtin).map((f) => f.key);
  const a = keys.indexOf(key);
  const b = keys.indexOf(neighbour.key);
  [keys[a], keys[b]] = [keys[b], keys[a]];
  return keys;
};

/**
 * Rename group: the new name (another group's spelling when it matches one, which
 * merges into it), null when the spelling stays, or the problem. The group may
 * change only its capitals.
 */
export const groupRenameRequest = (
  from: string,
  raw: string,
  groups: readonly SpecGroup[]
): FormResult<string | null> => {
  const problem = groupProblem(raw);
  if (problem) return { ok: false, problem };
  const to = matchGroup(raw, groups.filter((g) => g.name !== from));
  return { ok: true, value: to === from ? null : to };
};

/** "Pick list", "Number with unit (mm, cm)", "Whole number". */
export const kindText = (field: Pick<SpecField, "kind" | "units">): string => {
  if (field.kind === "list") return "Pick list";
  if (field.kind === "count") return "Whole number";
  return field.units.length ? `Number with unit (${field.units.join(", ")})` : "Number with unit";
};
