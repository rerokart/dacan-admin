import { defaultAxios } from "@/utils/axios/default.axios";
import { API_ROUTES } from "@/utils/axios/apiEndPoint";

/** Settings → Invoice: the bill header and the number prefixes. */
export interface InvoiceSettings {
  /** Store name on bills and in the bill email subject (default "Rerokart", at most 60) */
  store_name: string;
  /** Up to 3 lines, at most 200 characters */
  store_address: string | null;
  /** At most 20 characters */
  store_phone: string | null;
  /** Footer line on bills, at most 120 characters */
  invoice_footer: string | null;
  /** 1 to 3 capitals or digits (default "RK") */
  invoice_prefix: string;
  /** 1 to 3 capitals or digits (default "CN") */
  credit_note_prefix: string;
  /** Read-only here (Settings → Tax) */
  gstin: string | null;
  /** Read-only here (Settings → Tax) */
  store_state: string | null;
  /** Financial year label, "26-27" (read-only) */
  current_fy: string;
  /** True after the year's first bill: the invoice prefix can't change until 1 April (read-only) */
  prefixes_locked: boolean;
}

export type InvoiceSettingsUpdate = Partial<
  Pick<
    InvoiceSettings,
    "store_name" | "store_address" | "store_phone" | "invoice_footer" | "invoice_prefix" | "credit_note_prefix"
  >
>;

/** Settings → Returns. */
export interface ReturnSettings {
  /** Returns allowed within this many days of the bill (0 to 365; 0 = switched off) */
  return_window_days: number;
}

export const posSettingsService = {
  getInvoiceSettings: async (): Promise<InvoiceSettings> => {
    const res: { settings: InvoiceSettings } = await defaultAxios.get(API_ROUTES.SETTINGS.INVOICE);
    return res.settings;
  },

  updateInvoiceSettings: async (changes: InvoiceSettingsUpdate): Promise<InvoiceSettings> => {
    const res: { settings: InvoiceSettings } = await defaultAxios.put(API_ROUTES.SETTINGS.INVOICE, changes);
    return res.settings;
  },

  getReturnSettings: async (): Promise<ReturnSettings> => {
    const res: { settings: ReturnSettings } = await defaultAxios.get(API_ROUTES.SETTINGS.RETURNS);
    return res.settings;
  },

  updateReturnSettings: async (changes: Partial<ReturnSettings>): Promise<ReturnSettings> => {
    const res: { settings: ReturnSettings } = await defaultAxios.put(API_ROUTES.SETTINGS.RETURNS, changes);
    return res.settings;
  },
};

export const getInvoiceSettings = posSettingsService.getInvoiceSettings;
export const updateInvoiceSettings = posSettingsService.updateInvoiceSettings;
export const getReturnSettings = posSettingsService.getReturnSettings;
export const updateReturnSettings = posSettingsService.updateReturnSettings;
