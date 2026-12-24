import type { PainterWallet, PointsActivity, Redemption, Referral, RewardItem } from "@/api/endpoints/rewards";
import type { IconName } from "@/components/ui";
import { fromServer, t, type MessageKey } from "@/i18n";
import { calendarDaysUntil, daysUntil, formatServerDate, serverMoment } from "@/lib/dates";
import type { Hue } from "@/theme";

import { referralTokenFrom } from "./reward-token";

/**
 * The painter's points as the painter website words them (HueVistaaPainter
 * src/lib/labels.ts, the home and wallet screens) — through t(), and without the website's
 * "1 points expire" and "in 1 days".
 */

const grouped = (n: number) => Math.round(n).toLocaleString("en-IN");

/** "1 point", "1,250 points". */
export function points(n: number): string {
  return Math.abs(n) === 1 ? t("painter.onePoint") : t("painter.pointsN", { n: grouped(n) });
}

/** A ledger amount: "+25", "−150" (a true minus sign). */
export function signedPoints(n: number): string {
  return n >= 0 ? t("painter.points.earned", { n: grouped(n) }) : t("painter.points.spent", { n: grouped(Math.abs(n)) });
}

/** "1,250" — a bare figure, for a balance drawn large. */
export function figure(n: number): string {
  return grouped(n);
}

/** The next batch to lapse, when it is close enough to warn about. */
export interface ExpiryWarning {
  points: number;
  /** By the date in India: 0 is today, 1 tomorrow. */
  days: number;
}

export function expiryWarning(wallet: Pick<PainterWallet, "nextExpiringPoints" | "nextExpiryAt" | "expiryWarningDays"> | null | undefined, now: number = Date.now()): ExpiryWarning | null {
  if (!wallet?.nextExpiringPoints || wallet.nextExpiringPoints <= 0) return null;
  // Whether to warn is counted as the website counts it; the words go by the date.
  const left = daysUntil(wallet.nextExpiryAt, now);
  const days = calendarDaysUntil(wallet.nextExpiryAt, now);
  if (left === null || days === null || left > wallet.expiryWarningDays) return null;
  return { points: wallet.nextExpiringPoints, days };
}

/** "120 points expire in 3 days. Your oldest points are always used first." */
export function expirySentence(warning: ExpiryWarning): string {
  const when = warning.days === 0 ? t("painter.home.today") : warning.days === 1 ? t("painter.home.tomorrow") : t("painter.home.inDays", { n: warning.days });
  const first = warning.points === 1 ? t("painter.home.expiresOne", { points: points(1), when }) : t("painter.home.expiresMany", { points: points(warning.points), when });
  return `${first} ${t("painter.home.oldestFirst")}`;
}

/** A batch's pill by its date: "Today", "Tomorrow", "12 days" — or null for a date that won't read. */
export function batchPill(expiresAt: string, now: number = Date.now()): string | null {
  const days = calendarDaysUntil(expiresAt, now);
  if (days === null) return null;
  if (days === 0) return t("painter.points.batchToday");
  if (days === 1) return t("painter.points.batchTomorrow");
  return t("painter.points.batchDays", { n: days });
}

/**
 * What a painter can redeem today: cash vouchers. The catalogue holds gifts too — tools, site kit,
 * safety gear — but they aren't on offer yet, and the painter website offers none either (its
 * lib/labels.ts). The day they are, their categories are added here and there together.
 */
const REDEEMABLE_CATEGORIES: readonly string[] = ["VOUCHER"];
export function isRedeemableNow(item: Pick<RewardItem, "category">): boolean {
  return REDEEMABLE_CATEGORIES.includes(item.category);
}

/** The vouchers on offer, the cheapest first: the order points reach them in. */
export function vouchersOf(items: readonly RewardItem[] | undefined): RewardItem[] {
  return (items ?? []).filter(isRedeemableNow).sort((a, b) => a.pointsCost - b.pointsCost);
}

/** "₹500" out of "₹500 cash voucher": what the voucher is worth, to draw it large. Null when its title doesn't say. */
export function voucherWorth(title: string | null | undefined): string | null {
  return title?.match(/₹\s?[\d,]+/)?.[0].replace(/\s/g, "") ?? null;
}

/**
 * The catalogue's words are the server's, in English. The two vouchers' are known, so they are said
 * in the painter's own language; one an administrator has worded some other way is shown as written.
 */
export function rewardTitle(title: string): string {
  const worth = title.match(/^(₹[\d,]+) cash voucher$/)?.[1];
  return worth ? t("painter.rewards.cash", { worth }) : title;
}
export function rewardBody(item: Pick<RewardItem, "title" | "description">): string | null {
  const worth = item.title.match(/^(₹[\d,]+) cash voucher$/)?.[1];
  if (worth && /cash voucher, sent to your mobile by the HueVistaa team\.$/.test(item.description ?? "")) return t("painter.rewards.cashBody", { worth });
  return item.description?.trim() || null;
}

/**
 * P1's reward card: the cheapest voucher the balance already buys, else the one closest to
 * it (fewest points to go). In stock only; nothing when none is on offer.
 */
export function nextReward(items: readonly RewardItem[] | undefined): RewardItem | null {
  const live = vouchersOf(items).filter((i) => i.inStock);
  return live.find((i) => i.affordable) ?? [...live].sort((a, b) => a.pointsShort - b.pointsShort)[0] ?? null;
}

/** How much of a reward's cost the balance covers, from 0 to 1. */
export function shareOf(item: Pick<RewardItem, "pointsCost" | "pointsShort">): number {
  return item.pointsCost > 0 ? Math.max(0, Math.min(1, (item.pointsCost - item.pointsShort) / item.pointsCost)) : 1;
}

/** The picture and colour beside a line of the statement: a board scanned, a room bought with the painter's number, a voucher. */
export function movementLook(row: Pick<PointsActivity, "type" | "points">): { icon: IconName; hue: Hue } {
  switch (row.type) {
    case "PROJECT_QR_EARNED":
      return { icon: "scan", hue: "points" };
    case "SPENT_ON_PAINTER_REWARD":
      return { icon: "voucher", hue: "rewards" };
    case "PAINTER_REWARD_REFUNDED":
      return { icon: "history", hue: "customers" };
    case "ROOM_REFERRAL_EARNED":
      return { icon: "room", hue: "customers" };
    case "PAINTER_REFERRAL_EARNED":
      return { icon: "paint", hue: "estimates" };
    case "EXPIRED":
      return { icon: "expired", hue: "plain" };
    default:
      return { icon: row.points < 0 ? "minus" : "points", hue: row.points < 0 ? "plain" : "points" };
  }
}

const MOVEMENT: Record<string, MessageKey> = {
  PROJECT_QR_EARNED: "painter.points.movement.scanned",
  SPENT_ON_PAINTER_REWARD: "painter.points.movement.redeemed",
  PAINTER_REWARD_REFUNDED: "painter.points.movement.refunded",
  PAINTER_REFERRAL_EARNED: "painter.points.movement.bookReferral",
  PAINTER_REFERRAL_REVERSED: "painter.points.movement.bookReferralBack",
  ROOM_REFERRAL_EARNED: "painter.points.movement.roomReferral",
  ROOM_REFERRAL_REVERSED: "painter.points.movement.roomReferralBack",
  EXPIRED: "painter.points.movement.expired",
};

/**
 * What a line of the statement is for. The server words each one, in English: the ones a painter gets
 * are said in their own language, and a kind added there later is shown as the server words it.
 */
export function movementLabel(row: Pick<PointsActivity, "type" | "label">): string {
  const key = MOVEMENT[row.type];
  return key ? t(key) : row.label;
}

/**
 * A catalogue card's status line, by the website's precedence: out of stock, points to go,
 * not a painter account (only once the wallet has said so), a few left, ready.
 */
export function rewardStatus(item: RewardItem, canRedeem: boolean | undefined): { text: string; tone: "danger" | "mute" | "warm" | "accent" } {
  if (!item.inStock) return { text: t("painter.rewards.outOfStock"), tone: "danger" };
  if (item.pointsShort > 0) return { text: t("painter.rewards.toGo", { points: points(item.pointsShort) }), tone: "mute" };
  if (canRedeem === false) return { text: t("painter.rewards.notThisAccount"), tone: "mute" };
  if (item.stock != null && item.stock <= 5) return { text: t("painter.rewards.fewLeft", { n: item.stock }), tone: "warm" };
  return { text: t("painter.rewards.ready"), tone: "accent" };
}

/** "1 reward on its way", "3 rewards on their way". */
export function pendingLine(n: number): string {
  return n === 1 ? t("painter.points.pendingOne") : t("painter.points.pendingMany", { n });
}

/** A redemption's status in words ("On its way", "Delivered", "Refunded"). */
export function redemptionStatus(status: Redemption["status"]): string {
  return status === "PENDING" || status === "FULFILLED" || status === "REJECTED" ? t(`painter.status.${status}` as MessageKey) : status;
}

/**
 * A claim whose answer never came back: did it land? Claiming has no request key, so a
 * second ask after a lost answer is refused with the very words used when another painter
 * won it. The wallet tells them apart: a board-scan credit of exactly these points, made
 * since the ask (allowing for the phone's clock).
 */
export function claimLanded(wallet: Pick<PainterWallet, "recentActivity"> | null | undefined, pointsWorth: number, askedAt: number): PointsActivity | null {
  const slack = 2 * 60_000;
  return (
    wallet?.recentActivity.find((row) => {
      if (row.type !== "PROJECT_QR_EARNED" || row.points !== pointsWorth) return false;
      const at = serverMoment(row.createdAt);
      return Number.isFinite(at) && at >= askedAt - slack;
    }) ?? null
  );
}

/** Referrals whose points this painter can still take, each with the token its page opens on: the first to run out, first. */
export function waitingReferrals(referrals: readonly Referral[] | undefined): { referral: Referral; token: string }[] {
  return (referrals ?? [])
    .flatMap((referral) => {
      const token = referral.claimable && referral.claimUrl ? referralTokenFrom(referral.claimUrl) : null;
      return token ? [{ referral, token }] : [];
    })
    .sort((a, b) => serverMoment(a.referral.claimBy) - serverMoment(b.referral.claimBy));
}

/** "Meena bought the Colour Combination Book with your number." */
export function referralLine(referral: Pick<Referral, "buyerName">): string {
  const name = referral.buyerName?.trim();
  return name ? t("painter.referral.boughtBy", { name }) : t("painter.referral.bought");
}

/**
 * Why a referral's points can't be taken, in the painter's language; the server's own sentence when it
 * is one the app doesn't know.
 */
export function referralRefusal(referral: Pick<Referral, "status" | "refusal" | "claimUrl" | "claimBy">): string {
  // Asked by somebody it doesn't pay, the server says so before anything else.
  if (referral.refusal?.startsWith("This link is for")) return t("painter.referral.notYours");
  switch (referral.status) {
    case "CLAIMED":
      return t("painter.referral.taken");
    case "CANCELLED":
      return t("painter.referral.refunded");
    case "EXPIRED":
      if (referral.claimBy) return t("painter.referral.expired", { date: formatServerDate(referral.claimBy) });
      break;
    case "CLAIMABLE":
      // Theirs, and in time: what is missing is the certificate.
      if (referral.claimUrl) return t("painter.referral.uncertified");
      break;
  }
  return referral.refusal ? fromServer(referral.refusal) : t("painter.referral.nothingBody");
}
