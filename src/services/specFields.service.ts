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

export interface SpecField {
  key: string;
  label: string;
  kind: SpecFieldKind;
  /** "Material and finish", "Type" or "Dimensions" */
  group: string;
  /** Units of a measure field (first is the default); [] otherwise */
  units: string[];
  /** Pick list of a list field */
  values?: SpecValue[];
}

export interface RenameCounts {
  specifications: number;
  option_values: number;
  variants: number;
}

export const specFieldsService = {
  /** Fields in catalogue order; list fields carry their values (hidden ones too with includeHidden) */
  list: async (includeHidden = false): Promise<SpecField[]> => {
    const res: { fields: SpecField[] } = await defaultAxios.get(API_ROUTES.SPEC_FIELDS.LIST, {
      params: includeHidden ? { include_hidden: 1 } : undefined,
    });
    return res.fields;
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
