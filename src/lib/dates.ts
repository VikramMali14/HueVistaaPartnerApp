/**
 * Dates as the website prints them: "5 Oct 2026", in India's time zone, whatever
 * zone the phone is set to. Worked out by hand rather than through Intl, so it reads
 * the same on every Android build. Mirrors HueVistaFrontEnd/src/lib/dates.ts.
 */

import { t } from "@/i18n";

/** A month's name in the current language, January being 0. */
export function monthName(index: number, form: "short" | "long" = "short"): string {
  return t(form === "short" ? "time.monthsShort" : "time.monthsLong").split(",")[index]?.trim() ?? "";
}
/** India Standard Time is UTC+5:30 all year — no daylight saving to follow. */
const IST_OFFSET_MS = 330 * 60_000;

/** "5 Oct", with a space no line breaks at: a day left at a line's end reads as a number of its own. */
function dayAndMonth(at: Date): string {
  return `${at.getUTCDate()}\u00a0${monthName(at.getUTCMonth())}`;
}

export function toDate(iso: string | null | undefined): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** "5 Oct 2026", or "—" for a missing or broken date. */
export function formatDate(iso: string | null | undefined): string {
  const d = toDate(iso);
  if (!d) return "—";
  const ist = new Date(d.getTime() + IST_OFFSET_MS);
  return `${dayAndMonth(ist)} ${ist.getUTCFullYear()}`;
}

/** "Tue, 22 Dec" from a day written YYYY-MM-DD, whatever zone the phone is in. "—" for a broken one. */
export function formatDay(day: string): string {
  const at = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(at.getTime())) return "—";
  const weekday = t("time.weekdaysShort").split(",")[at.getUTCDay()]?.trim() ?? "";
  return `${weekday}, ${dayAndMonth(at)}`;
}

/** The day so many days after one written YYYY-MM-DD, or before it. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

export function hasPassed(iso: string | null | undefined, now: number = Date.now()): boolean {
  const d = toDate(iso);
  return d !== null && d.getTime() <= now;
}

/**
 * A server time as a moment. The backend writes India time with no zone
 * ("2026-03-14T16:20:00.123456"), which `new Date` would read as the PHONE's local time —
 * hours out on a phone set to any other zone. So a zone-less time is read as India's; one
 * that carries a zone is read as written. NaN for a missing or broken one.
 */
export function serverMoment(iso: string | null | undefined): number {
  if (!iso) return NaN;
  const text = iso.trim();
  const zoned = /([zZ]|[+-]\d\d:?\d\d)$/.test(text);
  // Hermes reads at most milliseconds; the server can send microseconds.
  const trimmed = text.replace(/(\.\d{3})\d+/, "$1");
  return Date.parse(zoned ? trimmed : `${trimmed}+05:30`);
}

/** "14 Mar 2026" from a server time, in India; "—" when there isn't one. */
export function formatServerDate(iso: string | null | undefined): string {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return "—";
  const ist = new Date(at + IST_OFFSET_MS);
  return `${dayAndMonth(ist)} ${ist.getUTCFullYear()}`;
}

/** "May 2026" from a server time, in India; "" when there isn't one (as the website's monthYear). */
export function formatServerMonth(iso: string | null | undefined): string {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return "";
  const ist = new Date(at + IST_OFFSET_MS);
  return `${monthName(ist.getUTCMonth(), "long")} ${ist.getUTCFullYear()}`;
}

/**
 * "4:20 pm" for a moment, in India. Hindi says the part of the day first, and by the hours people go
 * by — "दोपहर 12:05", "रात 9:40" — so noon is never called evening.
 */
export function formatClock(at: number): string {
  const ist = new Date(at + IST_OFFSET_MS);
  const hours = ist.getUTCHours();
  // Night, morning, afternoon, evening, night: from midnight, 4, 12, 16 and 20.
  const part = [4, 12, 16, 20, 24].findIndex((until) => hours < until);
  return t("time.clock", {
    time: `${hours % 12 || 12}:${String(ist.getUTCMinutes()).padStart(2, "0")}`,
    part: t("time.dayParts").split(",")[part]?.trim() ?? "",
  });
}

/** "14 Mar, 4:20 pm" from a server time, in India; "—" when there isn't one. */
export function formatServerDateTime(iso: string | null | undefined): string {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return "—";
  const ist = new Date(at + IST_OFFSET_MS);
  return `${dayAndMonth(ist)}, ${formatClock(at)}`;
}

/**
 * Whole days from now until a server time, rounded up and never below 0 — "expires in 3
 * days" stays 3 until it is 2. Null when there is no time to count to.
 */
export function daysUntil(iso: string | null | undefined, now: number = Date.now()): number | null {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return null;
  return Math.max(0, Math.ceil((at - now) / 86_400_000));
}

/**
 * Days from today until a server time's date, both in India — 0 for later today, 1 for
 * tomorrow — never below 0. For saying "today" or "tomorrow", which {@link daysUntil}
 * can't: an hour left tonight rounds up to a day.
 */
export function calendarDaysUntil(iso: string | null | undefined, now: number = Date.now()): number | null {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return null;
  const day = (ms: number) => Math.floor((ms + IST_OFFSET_MS) / 86_400_000);
  return Math.max(0, day(at) - day(now));
}

/** The hour of day in India, 0–23 — for "Good morning". */
export function istHour(now: number = Date.now()): number {
  return new Date(now + IST_OFFSET_MS).getUTCHours();
}
