import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";

/** list: pick one value from the field's list; measure: amount + unit; count: whole number */
export type SpecFieldKind = "list" | "measure" | "count";

export interface SpecValue {
  id: string;
  field_key: string;
  value: string;
  position: number;
  /** Hidden values are no longer offered; products that use them keep them */
  is_active: boolean;
}

/** Unit family of a custom measure field */
export type UnitFamilyKey = "length" | "weight" | "load" | "volume";

export interface SpecField {
  key: string;
  label: string;
  kind: SpecFieldKind;
  /** A built-in group ("Material and finish", "Type", "Dimensions") or a custom one */
  group: string;
  /** Units of a measure field (first is the default); [] otherwise */
  units: string[];
  /** The 20 fields fixed in the backend; they can't be changed, hidden or deleted */
  builtin: boolean;
  /** Hidden custom fields are not offered; products that have them keep them. Built-ins: always true */
  is_active: boolean;
  /** Unit family of a custom measure field; null for built-ins and list / count fields */
  family: UnitFamilyKey | null;
  /** Pick list of a list field */
  values?: SpecValue[];
}

/** A group in display order: the 3 built-in groups, then custom groups A to Z */
export interface SpecGroup {
  name: string;
  builtin: boolean;
}

export interface UnitFamily {
  key: UnitFamilyKey;
  /** "Length", "Weight", "Load", "Volume" */
  label: string;
  /** In display order */
  units: string[];
}

/** GET spec-fields: every field (hidden custom fields too) in catalogue order */
export interface SpecCatalogue {
  fields: SpecField[];
  groups: SpecGroup[];
  unitFamilies: UnitFamily[];
}

/** What a value rename changed */
export interface RenameCounts {
  specifications: number;
  option_values: number;
  variants: number;
}

/** What a field rename or move changed */
export interface FieldRenameCounts {
  specifications: number;
  options: number;
  variants: number;
}

/** What a group rename changed */
export interface GroupRenameCounts {
  fields: number;
  specifications: number;
}

export interface CreateSpecFieldRequest {
  label: string;
  group: string;
  kind: SpecFieldKind;
  /** Measure fields only */
  family?: UnitFamilyKey;
  /** Measure fields only: at least one unit of the family */
  units?: string[];
}

export interface UpdateSpecFieldRequest {
  label?: string;
  group?: string;
  /** Measure fields only; a unit still in use can't be removed (409) */
  units?: string[];
  is_active?: boolean;
}

export const specFieldsService = {
  /** Fields in catalogue order (hidden custom fields too), groups and unit families;
   *  list fields carry their values (hidden values too with includeHidden) */
  list: async (includeHidden = false): Promise<SpecCatalogue> => {
    const res: { fields: SpecField[]; groups: SpecGroup[]; unit_families: UnitFamily[] } =
      await defaultAxios.get(API_ROUTES.SPEC_FIELDS.LIST, {
        params: includeHidden ? { include_hidden: 1 } : undefined,
      });
    return { fields: res.fields, groups: res.groups, unitFamilies: res.unit_families };
  },

  /** Adds a custom field (settings.edit); it goes last among the custom fields */
  createField: async (data: CreateSpecFieldRequest): Promise<SpecField> => {
    const res: { field: SpecField } = await defaultAxios.post(API_ROUTES.SPEC_FIELDS.CREATE, data);
    return res.field;
  },

  /** Rename, move to a group, units, hide / show a custom field. `renamed` is null
   *  when the label and group stayed. */
  updateField: async (
    fieldKey: string,
    data: UpdateSpecFieldRequest
  ): Promise<{ field: SpecField; renamed: FieldRenameCounts | null }> => {
    const res: { field: SpecField; renamed: FieldRenameCounts | null } = await defaultAxios.put(
      API_ROUTES.SPEC_FIELDS.FIELD(fieldKey),
      data
    );
    return { field: res.field, renamed: res.renamed };
  },

  /** Deletes an unused custom field and its values (409 when a product uses it) */
  deleteField: async (fieldKey: string): Promise<{ values_deleted: number }> => {
    const res: { values_deleted: number } = await defaultAxios.delete(API_ROUTES.SPEC_FIELDS.FIELD(fieldKey));
    return { values_deleted: res.values_deleted };
  },

  /** Order of the custom fields: every custom key once (hidden ones too). Returns every
   *  field (built-in too) in catalogue order, without values. */
  reorderFields: async (keys: string[]): Promise<SpecField[]> => {
    const res: { fields: SpecField[] } = await defaultAxios.put(API_ROUTES.SPEC_FIELDS.FIELDS_ORDER, { keys });
    return res.fields;
  },

  /** Renames a custom group; a name of another group merges into it */
  renameGroup: async (from: string, to: string): Promise<GroupRenameCounts> => {
    const res: { renamed: GroupRenameCounts } = await defaultAxios.put(API_ROUTES.SPEC_FIELDS.GROUP_RENAME, {
      from,
      to,
    });
    return res.renamed;
  },

  /** Adds a value; a value already in the list (ignoring case) comes back with created false */
  addValue: async (fieldKey: string, value: string): Promise<{ value: SpecValue; created: boolean }> => {
    const res: { value: SpecValue; created: boolean } = await defaultAxios.post(
      API_ROUTES.SPEC_FIELDS.ADD_VALUE(fieldKey),
      { value }
    );
    return { value: res.value, created: res.created };
  },

  /** Rename (every product using it changes too) and/or hide or show */
  updateValue: async (
    id: string,
    data: { value?: string; is_active?: boolean }
  ): Promise<{ value: SpecValue; renamed: RenameCounts | null }> => {
    const res: { value: SpecValue; renamed: RenameCounts | null } = await defaultAxios.put(
      API_ROUTES.SPEC_FIELDS.VALUE(id),
      data
    );
    return { value: res.value, renamed: res.renamed };
  },

  reorder: async (fieldKey: string, ids: string[]): Promise<SpecValue[]> => {
    const res: { values: SpecValue[] } = await defaultAxios.put(API_ROUTES.SPEC_FIELDS.ORDER(fieldKey), {
      ids,
    });
    return res.values;
  },
};
