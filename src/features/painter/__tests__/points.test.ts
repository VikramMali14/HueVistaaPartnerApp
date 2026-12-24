import type { PainterWallet, PointsActivity, RewardItem } from "@/api/endpoints/rewards";

import { setLanguage } from "@/i18n";

import {
  batchPill,
  claimLanded,
  expirySentence,
  expiryWarning,
  isRedeemableNow,
  movementLabel,
  movementLook,
  nextReward,
  pendingLine,
  points,
  redemptionStatus,
  rewardBody,
  rewardStatus,
  rewardTitle,
  shareOf,
  signedPoints,
  vouchersOf,
  voucherWorth,
} from "../points";

const NOW = Date.parse("2026-10-05T15:30:00Z"); // 21:00 in India

const item = (code: string, extra: Partial<RewardItem> = {}): RewardItem => ({
  code,
  title: code,
  category: "VOUCHER",
  pointsCost: 100,
  stock: null,
  inStock: true,
  affordable: true,
  pointsShort: 0,
  ...extra,
});

const wallet = (extra: Partial<PainterWallet> = {}): Pick<PainterWallet, "nextExpiringPoints" | "nextExpiryAt" | "expiryWarningDays"> => ({
  expiryWarningDays: 10,
  nextExpiringPoints: 120,
  nextExpiryAt: "2026-10-08T21:00:00",
  ...extra,
});

describe("points", () => {
  it("says one point, and groups thousands the Indian way", () => {
    expect(points(1)).toBe("1 point");
    expect(points(-1)).toBe("1 point");
    expect(points(125000)).toBe("1,25,000 points");
    expect(signedPoints(25)).toBe("+25");
    expect(signedPoints(-150)).toBe("−150");
  });

  it("warns about the next batch only inside the warning window", () => {
    expect(expiryWarning(wallet(), NOW)).toEqual({ points: 120, days: 3 });
    expect(expiryWarning(wallet({ nextExpiryAt: "2026-10-30T09:00:00" }), NOW)).toBeNull();
    expect(expiryWarning(wallet({ nextExpiringPoints: 0 }), NOW)).toBeNull();
    expect(expiryWarning(wallet({ nextExpiryAt: null }), NOW)).toBeNull();
    expect(expiryWarning(null, NOW)).toBeNull();
  });

  // The server words each line of the statement in English.
  it("says what each movement was for in the painter's language, and a new kind as the server words it", () => {
    const kinds = ["PROJECT_QR_EARNED", "SPENT_ON_PAINTER_REWARD", "PAINTER_REWARD_REFUNDED", "PAINTER_REFERRAL_EARNED", "PAINTER_REFERRAL_REVERSED", "ROOM_REFERRAL_EARNED", "ROOM_REFERRAL_REVERSED", "EXPIRED"];
    expect(kinds.map((type) => movementLabel({ type, label: "The server's words" }))).toEqual([
      "Board scanned", "Redeemed", "Redemption refunded", "Combination Book bought with your number", "Combination Book refunded to the customer", "Room bought with your number", "Room refunded to the customer", "Expired",
    ]);
    expect(movementLabel({ type: "FESTIVAL_BONUS", label: "Festival bonus" })).toBe("Festival bonus");
    setLanguage("hi");
    const hindi = movementLabel({ type: "PROJECT_QR_EARNED", label: "Board scanned" });
    setLanguage("en");
    expect(hindi).toBe("बोर्ड स्कैन किया");
  });

  // An hour left tonight rounds up to a day; it still has to say "today".
  it("says today and tomorrow by the date in India", () => {
    const tonight = expiryWarning(wallet({ nextExpiryAt: "2026-10-05T22:00:00" }), NOW)!;
    expect(expirySentence(tonight)).toBe("120 points expire today. Your oldest points are always used first.");
    const tomorrow = expiryWarning(wallet({ nextExpiringPoints: 1, nextExpiryAt: "2026-10-06T08:00:00" }), NOW)!;
    expect(expirySentence(tomorrow)).toMatch(/^1 point expires tomorrow\./);
    expect(expirySentence({ points: 40, days: 3 })).toMatch(/^40 points expire in 3 days\./);
  });

  it("labels each batch by its date", () => {
    expect(batchPill("2026-10-05T22:00:00", NOW)).toBe("Today");
    expect(batchPill("2026-10-06T22:00:00", NOW)).toBe("Tomorrow");
    expect(batchPill("2026-10-17T10:00:00", NOW)).toBe("12 days");
    expect(batchPill("not a date", NOW)).toBeNull();
  });
});

describe("rewards", () => {
  it("points at the cheapest reward the balance covers, else the nearest one", () => {
    expect(nextReward([item("A", { pointsCost: 300 }), item("B", { pointsCost: 200 })])?.code).toBe("B");
    expect(
      nextReward([
        item("FAR", { affordable: false, pointsShort: 400 }),
        item("NEAR", { affordable: false, pointsShort: 40 }),
        item("GONE", { inStock: false, affordable: false, pointsShort: 1 }),
      ])?.code,
    ).toBe("NEAR");
    expect(nextReward([item("GONE", { inStock: false })])).toBeNull();
    expect(nextReward(undefined)).toBeNull();
  });

  // The website offers vouchers alone, and so does the app: a gift in the catalogue is for later.
  it("offers vouchers only, the cheapest first", () => {
    const items = [item("BIG", { pointsCost: 1900 }), item("BRUSH", { category: "TOOLS", pointsCost: 10 }), item("SMALL", { pointsCost: 500 })];
    expect(vouchersOf(items).map((i) => i.code)).toEqual(["SMALL", "BIG"]);
    expect(vouchersOf(undefined)).toEqual([]);
    expect(isRedeemableNow({ category: "SAFETY" })).toBe(false);
    expect(nextReward([item("BRUSH", { category: "TOOLS", pointsCost: 10 })])).toBeNull();
  });

  it("reads what a voucher is worth out of its title", () => {
    expect(voucherWorth("₹500 cash voucher")).toBe("₹500");
    expect(voucherWorth("Paytm voucher of ₹ 2,000")).toBe("₹2,000");
    expect(voucherWorth("Brush set")).toBeNull();
    expect(voucherWorth(null)).toBeNull();
  });

  it("names the two vouchers in the painter's own language, and leaves any other wording as written", () => {
    const body = "₹500 cash voucher, sent to your mobile by the HueVistaa team.";
    expect(rewardTitle("₹500 cash voucher")).toBe("₹500 cash voucher");
    setLanguage("hi");
    try {
      expect(rewardTitle("₹500 cash voucher")).toMatch(/^₹500 .*[ऀ-ॿ]/);
      expect(rewardBody({ title: "₹500 cash voucher", description: body })).toMatch(/[ऀ-ॿ]/);
      expect(rewardTitle("Diwali voucher")).toBe("Diwali voucher");
      expect(rewardBody({ title: "Diwali voucher", description: "For the festival." })).toBe("For the festival.");
    } finally {
      setLanguage("en");
    }
    expect(rewardBody({ title: "Diwali voucher", description: "  " })).toBeNull();
  });

  it("says how far the points have come towards one", () => {
    expect(shareOf({ pointsCost: 1900, pointsShort: 650 })).toBeCloseTo(0.658, 2);
    expect(shareOf({ pointsCost: 500, pointsShort: 0 })).toBe(1);
    expect(shareOf({ pointsCost: 0, pointsShort: 0 })).toBe(1);
    expect(shareOf({ pointsCost: 100, pointsShort: 400 })).toBe(0);
  });

  // The website's order: out of stock, then short, then the account, then few left.
  it("says where a reward stands", () => {
    expect(rewardStatus(item("x", { inStock: false, pointsShort: 50 }), true).text).toBe("Out of stock");
    expect(rewardStatus(item("x", { affordable: false, pointsShort: 50 }), false).text).toBe("50 points to go");
    expect(rewardStatus(item("x"), false).text).toBe("Not available on this account");
    expect(rewardStatus(item("x", { stock: 3 }), true)).toEqual({ text: "Only 3 left", tone: "warm" });
    expect(rewardStatus(item("x", { stock: 50 }), true)).toEqual({ text: "Ready", tone: "accent" });
  });

  it("names redemption statuses, and passes an unknown one through", () => {
    expect(redemptionStatus("REJECTED")).toBe("Refunded");
    expect(redemptionStatus("LOST")).toBe("LOST");
  });

  it("counts the rewards on their way", () => {
    expect(pendingLine(1)).toBe("1 reward on its way");
    expect(pendingLine(3)).toBe("3 rewards on their way");
  });

  it("gives each line of the statement its picture, an unknown one by its sign", () => {
    expect(movementLook({ type: "PROJECT_QR_EARNED", points: 100 }).icon).toBe("scan");
    expect(movementLook({ type: "SPENT_ON_PAINTER_REWARD", points: -500 }).icon).toBe("voucher");
    expect(movementLook({ type: "PAINTER_REWARD_REFUNDED", points: 500 }).icon).toBe("history");
    expect(movementLook({ type: "EXPIRED", points: -20 }).icon).toBe("expired");
    // These come by themselves, so their line is where a painter learns what they are for.
    expect(movementLook({ type: "ROOM_REFERRAL_EARNED", points: 100 }).icon).toBe("room");
    expect(movementLook({ type: "PAINTER_REFERRAL_EARNED", points: 50 }).icon).toBe("paint");
    expect(movementLook({ type: "ROOM_REFERRAL_REVERSED", points: -100 }).icon).toBe("minus");
    expect(movementLook({ type: "SOMETHING_NEW", points: 20 }).icon).toBe("points");
    expect(movementLook({ type: "SOMETHING_NEW", points: -20 }).icon).toBe("minus");
  });
});

describe("claimLanded", () => {
  const asked = Date.parse("2026-10-05T10:00:00Z");
  const row = (extra: Partial<PointsActivity>): PointsActivity => ({ id: "a", points: 25, type: "PROJECT_QR_EARNED", label: "Board", createdAt: "2026-10-05T15:30:10", ...extra });

  // After an answer that never came: did the board pay? Only a board's credit, for that much, since then.
  it("finds the board's credit made since the claim was asked", () => {
    expect(claimLanded({ recentActivity: [row({})] }, 25, asked)).not.toBeNull();
    expect(claimLanded({ recentActivity: [row({ points: 50 })] }, 25, asked)).toBeNull();
    expect(claimLanded({ recentActivity: [row({ type: "PAINTER_REWARD_REFUNDED" })] }, 25, asked)).toBeNull();
    expect(claimLanded({ recentActivity: [row({ createdAt: "2026-10-05T15:20:00" })] }, 25, asked)).toBeNull();
    // A server clock a little behind the phone's still counts.
    expect(claimLanded({ recentActivity: [row({ createdAt: "2026-10-05T15:29:00" })] }, 25, asked)).not.toBeNull();
    expect(claimLanded(undefined, 25, asked)).toBeNull();
  });
});
