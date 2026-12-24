// Indian states and union territories with their 2-digit GST state codes.
// Same list and order as the backend `app/utils/india_states.py` STATES: keep the two in step.
// 25 and 28 are retired codes and are not listed (so they can't be picked as a state). A GSTIN that
// still starts with one of them matches its current state (user decision 2026-12-23). Pure: no React.

export interface IndiaState {
  code: string;
  name: string;
}

export const INDIA_STATES: readonly IndiaState[] = [
  { code: "01", name: "Jammu and Kashmir" },
  { code: "02", name: "Himachal Pradesh" },
  { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" },
  { code: "05", name: "Uttarakhand" },
  { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" },
  { code: "08", name: "Rajasthan" },
  { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" },
  { code: "11", name: "Sikkim" },
  { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" },
  { code: "14", name: "Manipur" },
  { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" },
  { code: "17", name: "Meghalaya" },
  { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" },
  { code: "20", name: "Jharkhand" },
  { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" },
  { code: "23", name: "Madhya Pradesh" },
  { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" },
  { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" },
  { code: "30", name: "Goa" },
  { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" },
  { code: "33", name: "Tamil Nadu" },
  { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" },
  { code: "36", name: "Telangana" },
  { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
  { code: "97", name: "Other Territory" },
];

const BY_CODE = new Map(INDIA_STATES.map((s) => [s.code, s.name]));

/** The state's name for an exact 2-digit code ("09"), else null ("9", "25", "99"). */
export function stateName(code: string | null | undefined): string | null {
  if (typeof code !== "string") return null;
  return BY_CODE.get(code) ?? null;
}

/** Retired GSTIN prefixes and the listed state each now belongs to (backend `RETIRED_GSTIN_CODES`). */
export const RETIRED_GSTIN_CODES: Readonly<Record<string, string>> = {
  "25": "26", // old Daman and Diu → Dadra and Nagar Haveli and Daman and Diu
  "28": "37", // old Andhra Pradesh → Andhra Pradesh
};

/**
 * The GSTIN's first two digits equal a listed state code ("09" matches 09…, "9" never does), or are the
 * retired code of that state (25… for 26, 28… for 37).
 */
export function gstinMatchesState(gstin: string, code: string): boolean {
  if (stateName(code) === null) return false;
  const prefix = gstin.slice(0, 2);
  return prefix === code || RETIRED_GSTIN_CODES[prefix] === code;
}
