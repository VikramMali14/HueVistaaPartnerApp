import type {
  AttendanceCorrection,
  AttendanceFeature,
  AttendanceStatus,
  LeaveRequest,
  Place,
  PlaceKind,
  StaffDay,
} from "@/api/endpoints/shop";
import { t, type MessageKey } from "@/i18n";
import { istHour, monthName, serverMoment } from "@/lib/dates";
import { formatRupees } from "@/lib/money";

/** India Standard Time is UTC+5:30 all year. */
const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;

const STATUS: Record<AttendanceStatus, MessageKey> = {
  PRESENT: "status.present",
  HALF_DAY: "status.halfDay",
  ABSENT: "status.absent",
  PAID_LEAVE: "status.paidLeave",
  HALF_PAID_LEAVE: "status.halfPaidLeave",
  WEEK_OFF: "status.weekOff",
  HOLIDAY: "status.holiday",
};

/** "Present", "Half day"… — the register's words, the same ones the shop's owner sees. */
export function statusLabel(status: AttendanceStatus): string {
  return t(STATUS[status]);
}

/** "10:05 am" from a server time (India time, no zone); null when there isn't one. */
export function timeLabel(iso: string | null | undefined): string | null {
  const at = serverMoment(iso);
  if (!Number.isFinite(at)) return null;
  return clockLabel(at);
}

/** "7:31 pm" for a moment, in India. */
export function clockLabel(at: number): string {
  const ist = new Date(at + IST_OFFSET_MS);
  const hours = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, "0");
  return `${hours % 12 || 12}:${minutes} ${hours < 12 ? t("time.am") : t("time.pm")}`;
}

/** "3 h 12 min", "45 min" — how long, never below a minute's worth of nothing. */
export function durationLabel(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? t("time.hoursMinutes", { h, m }) : t("time.minutes", { m });
}

/** "Good morning" until noon, "Good afternoon" until five, then "Good evening" — India's clock. */
export function greeting(now: number = Date.now()): string {
  const hour = istHour(now);
  if (hour < 12) return t("shop.greetingMorning");
  if (hour < 17) return t("shop.greetingAfternoon");
  return t("shop.greetingEvening");
}

/** A register day, "YYYY-MM-DD", as a date with no zone to shift it. */
function dayParts(day: string): { y: number; m: number; d: number; weekday: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  return { y, m, d, weekday: new Date(Date.UTC(y, m, d)).getUTCDay() };
}

function weekday(index: number, form: "short" | "long"): string {
  return t(form === "short" ? "time.weekdaysShort" : "time.weekdaysLong").split(",")[index]?.trim() ?? "";
}

/** "Mon 24 Nov" from a register day; the day itself when it can't be read. */
export function dayLabel(day: string): string {
  const p = dayParts(day);
  if (!p) return day;
  return `${weekday(p.weekday, "short")} ${p.d} ${monthName(p.m)}`;
}

/** "Tuesday, 24 November" — the head of the Today screen and of a day's sheet. */
export function longDayLabel(day: string): string {
  const p = dayParts(day);
  if (!p) return day;
  return `${weekday(p.weekday, "long")}, ${p.d} ${monthName(p.m, "long")}`;
}

/** "24 Nov" — a day in a range, where the weekday would crowd the line. */
export function shortDay(day: string): string {
  const p = dayParts(day);
  return p ? `${p.d} ${monthName(p.m)}` : day;
}

/** The day of the month, 1–31; 0 when the day can't be read. */
export function dayOfMonth(day: string): number {
  return dayParts(day)?.d ?? 0;
}

/** Today in India as YYYY-MM-DD, moved by `delta` days. */
export function dayFromToday(delta: number, now: number = Date.now()): string {
  return new Date(now + IST_OFFSET_MS + delta * DAY_MS).toISOString().slice(0, 10);
}

/** A register day moved by `delta` days. */
export function addDays(day: string, delta: number): string {
  const p = dayParts(day);
  if (!p) return day;
  return new Date(Date.UTC(p.y, p.m, p.d + delta)).toISOString().slice(0, 10);
}

/** This month in India, "YYYY-MM". */
export function thisMonth(now: number = Date.now()): string {
  return dayFromToday(0, now).slice(0, 7);
}

/** "YYYY-MM" moved by `delta` months. */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

/** "November 2026" from "YYYY-MM". */
export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  if (!y || !m) return month;
  return `${monthName(m - 1, "long")} ${y}`;
}


/** "350 m", "2.4 km" — how far the phone was from the shop. */
export function distanceLabel(metres: number | null | undefined): string | null {
  if (metres == null || !Number.isFinite(metres)) return null;
  if (metres < 1000) return t("where.metres", { n: Math.round(metres) });
  const km = metres / 1000;
  return t("where.km", { n: km < 10 ? km.toFixed(1) : String(Math.round(km)) });
}

/** Where the phone was when they marked in, in words — "At the shop", "350 m away". Null when nothing to say. */
export function whereLabel(day: Pick<StaffDay, "location" | "placeName" | "distanceMetres">): string | null {
  switch (day.location) {
    case "AT_PLACE":
      return t("where.atPlace", { place: day.placeName?.trim() || t("where.theShop") });
    case "AWAY": {
      const distance = distanceLabel(day.distanceMetres);
      return distance ? t("where.away", { distance }) : t("where.awayUnknown");
    }
    case "NOT_SHARED":
      return t("where.notShared");
    case "MACHINE":
      return day.placeName?.trim() ? t("where.machine", { machine: day.placeName.trim() }) : t("where.machineUnnamed");
    case "REQUEST":
      return t("where.request");
    default:
      return null;
  }
}

// ── What TeamVistaa's register adds: places of three kinds, going home checked, phones marking ──

/** Whether the shop's register can do this: TeamVistaa's lists what it can, HueVistaa's own staff code nothing. */
export function canDo(day: { features?: readonly string[] | null } | null | undefined, feature: AttendanceFeature): boolean {
  return Boolean(day?.features?.includes(feature));
}

/** Where they were when they went home, in words — "Went home 3.1 km away". Null where nobody checked. */
export function outWhereLabel(day: Pick<StaffDay, "outLocation" | "outPlaceName" | "outDistanceMetres">): string | null {
  switch (day.outLocation) {
    case "AT_PLACE":
      return t("where.leftPlace", { place: day.outPlaceName?.trim() || t("where.theShop") });
    case "AWAY": {
      const distance = distanceLabel(day.outDistanceMetres);
      return distance ? t("where.leftAway", { distance }) : t("where.leftAwayUnknown");
    }
    case "NOT_SHARED":
      return t("where.leftNotShared");
    case "MACHINE":
      return day.outPlaceName?.trim() ? t("where.machineOut", { machine: day.outPlaceName.trim() }) : t("where.machineOutUnnamed");
    case "REQUEST":
      return t("where.requestOut");
    case "CLOSING_TIME":
      return t("where.closingTime");
    default:
      return null;
  }
}

/**
 * Whether they went home away from the shop's places, or without saying where, or never marked it and the register
 * put closing time: the owner looks twice.
 */
export function outFlagged(day: Pick<StaffDay, "outLocation">): boolean {
  return day.outLocation === "AWAY" || day.outLocation === "NOT_SHARED" || day.outLocation === "CLOSING_TIME";
}

/** How long after closing the owner can have somebody who never marked going home marked out (FORGOT_OUT); 0 is never. */
export const AUTO_OUT_CHOICES: readonly number[] = [0, 60, 120, 180, 240];

/** "Never", "1 hour after closing", "1½ hours after closing" — any time the register keeps, set here or elsewhere. */
export function autoOutLabel(minutes: number): string {
  if (minutes <= 0) return t("shop.register.forgotNever");
  if (minutes < 60) return t("shop.register.forgotMinutes", { n: minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest === 0) return hours === 1 ? t("shop.register.forgotHourOne") : t("shop.register.forgotHours", { n: hours });
  if (rest === 30) return t("shop.register.forgotHoursHalf", { n: hours });
  return t("shop.register.forgotHoursMinutes", { h: hours, m: rest });
}

/**
 * How the day's marks reached the register, where it says: late, from a phone that had no internet ("Marked in
 * 9:58 am with no internet, reached 10:40 am"), or made by their phone by itself.
 */
export function markNotes(
  day: Pick<StaffDay, "checkedInAt" | "checkedOutAt" | "inSentAt" | "outSentAt" | "inAuto" | "outAuto">,
): string[] {
  const notes: string[] = [];
  const inAt = timeLabel(day.checkedInAt);
  const outAt = timeLabel(day.checkedOutAt);
  const inSent = timeLabel(day.inSentAt);
  const outSent = timeLabel(day.outSentAt);
  if (inAt && inSent) notes.push(t("shop.register.sentLaterIn", { time: inAt, sent: inSent }));
  if (outAt && outSent) notes.push(t("shop.register.sentLaterOut", { time: outAt, sent: outSent }));
  if (inAt && day.inAuto && outAt && day.outAuto) notes.push(t("shop.register.byPhoneBoth"));
  else if (inAt && day.inAuto) notes.push(t("shop.register.byPhoneIn"));
  else if (outAt && day.outAuto) notes.push(t("shop.register.byPhoneOut"));
  return notes;
}

const PLACE_KIND: Record<PlaceKind, MessageKey> = {
  PLACE: "shop.register.kindPlace",
  AREA: "shop.register.kindArea",
  SITE: "shop.register.kindSite",
};

export function placeKind(place: Pick<Place, "kind"> | null | undefined): PlaceKind {
  return place?.kind === "AREA" || place?.kind === "SITE" ? place.kind : "PLACE";
}

/** "Shop or godown", "Area for field staff", "Customer's site". */
export function placeKindLabel(kind: PlaceKind): string {
  return t(PLACE_KIND[kind]);
}

/** "within 150 m", "within 2 km", "within 2.5 km". */
export function radiusLabel(metres: number): string {
  if (metres < 1000) return t("shop.register.radius", { n: Math.round(metres) });
  const km = metres / 1000;
  return t("shop.register.radiusKm", { n: Number.isInteger(km) ? String(km) : km.toFixed(1) });
}

/** Who may mark from a place: "Everybody", "Only Mohan", "Only Ramesh and Mohan", "Only Ramesh and 2 others". */
export function placePeopleLabel(staffIds: readonly string[] | null | undefined, names: ReadonlyMap<string, string>): string {
  const ids = staffIds ?? [];
  if (ids.length === 0) return t("shop.register.everybody");
  const known = ids.map((id) => names.get(id) ?? t("shop.register.someoneLeft"));
  if (known.length === 1) return t("shop.register.onlyOne", { name: known[0]! });
  if (known.length === 2) return t("shop.register.onlyTwo", { a: known[0]!, b: known[1]! });
  return t("shop.register.onlyMany", { name: known[0]!, n: known.length - 1 });
}

/** A site's days, "20 Nov – 5 Dec", and when they are not now, "… · not today". Null for no days. */
export function siteDaysLabel(place: Pick<Place, "startsOn" | "endsOn" | "openToday">): string | null {
  if (!place.startsOn && !place.endsOn) return null;
  const span =
    place.startsOn && place.endsOn && place.startsOn !== place.endsOn
      ? `${shortDay(place.startsOn)} – ${shortDay(place.endsOn)}`
      : shortDay((place.startsOn ?? place.endsOn)!);
  return place.openToday === false ? t("shop.register.notToday", { days: span }) : span;
}

/**
 * Prices on a shop's list are rupees as the owner typed them — "₹9,200", "₹45.50" — not paise.
 * Indian grouping, paise only when there are some; "—" for no price.
 */
export function priceRupees(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  return formatRupees(Math.round(value * 100));
}

/** An ask for leave's days: "24 Nov" or "24 Nov – 26 Nov". */
export function leaveRange(leave: Pick<LeaveRequest, "fromDay" | "toDay">): string {
  return leave.fromDay === leave.toDay
    ? shortDay(leave.fromDay)
    : t("shop.asks.leaveRange", { from: shortDay(leave.fromDay), to: shortDay(leave.toDay) });
}

/** Where an ask for leave stands, in a few words. */
export function leaveStatus(leave: Pick<LeaveRequest, "status" | "paid" | "paidHalves" | "unpaidHalves">): string {
  switch (leave.status) {
    case "OPEN":
      return t("shop.asks.waiting");
    case "APPROVED":
      if ((leave.paidHalves ?? 0) > 0 && (leave.unpaidHalves ?? 0) > 0) {
        return t("shop.asks.leaveApprovedSplit", {
          paid: daysWords((leave.paidHalves ?? 0) / 2),
          unpaid: daysWords((leave.unpaidHalves ?? 0) / 2),
        });
      }
      return leave.paid === false ? t("shop.asks.leaveApprovedUnpaid") : t("shop.asks.leaveApprovedPaid");
    case "REFUSED":
      return t("shop.asks.leaveRefused");
    case "CANCELLED":
      return t("shop.asks.leaveCancelled");
  }
}


/** "½ day", "1 day", "1½ days", "3 days" — days of leave, in halves. */
export function daysWords(days: number): string {
  const halves = Math.round(days * 2);
  if (halves === 1) return t("shop.asks.halfDayWord");
  if (halves % 2 === 1) return t("shop.asks.daysAndHalf", { n: (halves - 1) / 2 });
  const whole = halves / 2;
  return whole === 1 ? t("shop.asks.oneDayWord") : t("shop.asks.daysWord", { n: whole });
}

/** An ask for leave's days with the half it is: "24 Nov", "24 Nov – 26 Nov", "24 Nov · first half off". */
export function leaveWhen(leave: Pick<LeaveRequest, "fromDay" | "toDay" | "portion">): string {
  if (leave.portion === "FIRST_HALF") return t("shop.asks.leaveFirstHalfOff", { day: shortDay(leave.fromDay) });
  if (leave.portion === "SECOND_HALF") return t("shop.asks.leaveSecondHalfOff", { day: shortDay(leave.fromDay) });
  return leaveRange(leave);
}

/** "2 h 30 min", "1 h", "30 min" — overtime. */
export function hoursLabel(minutes: number | null | undefined): string {
  const total = Math.max(0, Math.round(minutes ?? 0));
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return t("shop.asks.minutesOnly", { m });
  return m === 0 ? t("shop.asks.hoursOnly", { h }) : t("shop.asks.hours", { h, m });
}

/** "In 10:00 · Out 20:00" — the times a request to put a day right gives. */
export function correctionTimes(c: Pick<AttendanceCorrection, "inTime" | "outTime">): string {
  const parts: string[] = [];
  if (c.inTime) parts.push(t("shop.asks.fixIn", { time: c.inTime }));
  if (c.outTime) parts.push(t("shop.asks.fixOutTime", { time: c.outTime }));
  return parts.join(" · ");
}
