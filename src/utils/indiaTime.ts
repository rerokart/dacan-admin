// India time (Asia/Kolkata) for POS bills, whatever zone the computer is set to: date and time text,
// today's India date and the financial year (starts 1 April 00:00 India time). Mirrors the backend
// `app/utils/india_time.py`. Pure: no React (node test loads it).

type When = string | number | Date;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  hourCycle: "h23",
});

interface IndiaParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

function indiaParts(when: When): IndiaParts | null {
  const date = when instanceof Date ? when : new Date(when);
  if (Number.isNaN(date.getTime())) return null;
  const parts = PARTS.formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour") % 24, minute: get("minute") };
}

const two = (n: number) => String(n).padStart(2, "0");

/** "24 Dec 2026, 12:10 am" in India time; "" for an unreadable value. */
export function formatIndiaDateTime(iso: When): string {
  const p = indiaParts(iso);
  if (!p) return "";
  const hour12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  const period = p.hour < 12 ? "am" : "pm";
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}, ${hour12}:${two(p.minute)} ${period}`;
}

/** "30 Dec 2026" (India date, no leading zero); "" for an unreadable value. */
export function formatIndiaDay(iso: When): string {
  const p = indiaParts(iso);
  if (!p) return "";
  return `${p.day} ${MONTHS[p.month - 1]} ${p.year}`;
}

/** Today's India date as "YYYY-MM-DD" (the POS lists' default day). */
export function indiaToday(now: When = new Date()): string {
  const p = indiaParts(now);
  if (!p) return "";
  return `${p.year}-${two(p.month)}-${two(p.day)}`;
}

/** Financial year label of a moment, "26-27"; it turns at 1 April 00:00 India time. */
export function fyLabelOf(date: When): string {
  const p = indiaParts(date);
  if (!p) return "";
  const start = p.month >= 4 ? p.year : p.year - 1;
  return `${two(start % 100)}-${two((start + 1) % 100)}`;
}

/** "26-27" → "2026-27". */
export function fyDisplay(label: string): string {
  return `20${label}`;
}
