import { defaultAxios } from "@/utils/axios/default.axios";

/** GET (settings.view) and PUT (settings.edit) of the barcode label settings. */
export const LABEL_SETTINGS_ROUTE = "settings/labels";

/** 50×25 mm roll, 38×25 mm roll, or an A4 sheet of 24 labels (70×37 mm) */
export type LabelSize = "50x25" | "38x25" | "a4_24";

/** What each label prints besides the barcode (always printed). */
export interface LabelFields {
  store_name: boolean;
  product_name: boolean;
  options: boolean;
  price: boolean;
  mrp: boolean;
  sku: boolean;
}

export interface LabelSettings {
  label_size: LabelSize;
  label_fields: LabelFields;
  /** Printed when `label_fields.store_name` is on; at most 40 characters */
  label_store_name: string | null;
}

/** PUT body: any subset; missing `label_fields` keys keep their saved value. */
export interface LabelSettingsUpdate {
  label_size?: LabelSize;
  label_fields?: Partial<LabelFields>;
  label_store_name?: string | null;
}

type SettingsResponse = Partial<LabelSettings> & { settings?: LabelSettings; status?: number };

// The response may wrap the settings in `settings` (like the inventory settings) or
// send the keys at the top level; both are read.
const unwrap = (res: SettingsResponse): LabelSettings => {
  const s = res.settings ?? res;
  return {
    label_size: s.label_size as LabelSize,
    label_fields: s.label_fields as LabelFields,
    label_store_name: s.label_store_name ?? null,
  };
};

export const labelsService = {
  getSettings: async (): Promise<LabelSettings> => {
    const res: SettingsResponse = await defaultAxios.get(LABEL_SETTINGS_ROUTE);
    return unwrap(res);
  },

  updateSettings: async (data: LabelSettingsUpdate): Promise<LabelSettings> => {
    const res: SettingsResponse = await defaultAxios.put(LABEL_SETTINGS_ROUTE, data);
    return unwrap(res);
  },
};

export default labelsService;
