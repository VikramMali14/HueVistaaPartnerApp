/**
 * The painter's points: the wallet, the catalogue they buy kit from, what they've redeemed,
 * claiming a finished board's QR, and the points a customer's purchase with their number earns.
 * Backend: reward/controller/PainterRewardController.java (/api/painter/**),
 * reward/controller/ProjectRewardController.java (/api/rewards/{token}),
 * reward/controller/PainterReferralController.java (/api/painter/referrals, /api/referrals/{token}).
 * Screens: P1, P2, P4, P6, P9, P10, P11.
 *
 * None of these is throttled, and none has a role guard of its own: the app's painter
 * guard is what keeps a customer out. Dates are India time with no zone.
 */
import { api } from "../instance";

/** One batch of points, with the moment it lapses. */
export interface PointsLot {
  id: string;
  pointsRemaining: number;
  expiresAt: string;
}

/** One movement. `points` is signed; `label` is the server's own words for it. */
export interface PointsActivity {
  id: string;
  points: number;
  /** PROJECT_QR_EARNED · SPENT_ON_PAINTER_REWARD · PAINTER_REWARD_REFUNDED · EXPIRED · … */
  type: string;
  label: string;
  createdAt: string;
}

/** GET /api/painter/points (PainterWalletResponse). */
export interface PainterWallet {
  balance: number;
  lifetimeEarned: number;
  /** A painter account (the role, nothing to do with the balance). */
  canRedeem: boolean;
  /** How long a batch lasts, in days (365). */
  validityDays: number;
  /** A batch this close to lapsing is warned about (10). */
  expiryWarningDays: number;
  nextExpiringPoints?: number | null;
  nextExpiryAt?: string | null;
  pendingRedemptions: number;
  /** Live batches, soonest to lapse first. */
  lots: PointsLot[];
  /** The newest 20 movements only; there is no older history. */
  recentActivity: PointsActivity[];
}

export type RewardCategory = "TOOLS" | "SITE_KIT" | "SAFETY" | "GEAR" | "VOUCHER" | "TRAINING";

/** GET /api/painter/rewards (one item), priced against the caller's balance when read. */
export interface RewardItem {
  code: string;
  title: string;
  description?: string | null;
  category: RewardCategory | (string & {});
  pointsCost: number;
  /** Null for no limit; 0 for an empty shelf. */
  stock?: number | null;
  inStock: boolean;
  /** In stock and the balance covers it (the role isn't considered: see canRedeem). */
  affordable: boolean;
  pointsShort: number;
}

export type RedemptionStatus = "PENDING" | "FULFILLED" | "REJECTED";

/** A redemption (PainterRedemptionResponse): the voucher it minted and how it stands. */
export interface Redemption {
  id: string;
  itemCode: string;
  itemTitle: string;
  category?: RewardCategory | (string & {}) | null;
  pointsSpent: number;
  /** HV-XXXX-XXXX. */
  voucherCode: string;
  status: RedemptionStatus | (string & {});
  requestedAt: string;
  handledAt?: string | null;
  /** Only on REJECTED: the team's own words. The points spent went back, on a fresh batch. */
  rejectionReason?: string | null;
}

/** GET /api/rewards/{token} — what claiming this board would do. Reserves nothing. */
export interface RewardScan {
  token: string;
  projectId: string;
  role?: "PAINTER" | "RETAILER" | null;
  /** What claiming would pay — set even when it can't be claimed. */
  points: number;
  claimable: boolean;
  /** Why not, in the server's words (free text, not a code). Null when claimable. */
  reason?: string | null;
  /** A shop took the board. A board pays once — to whoever scans it first. */
  retailerClaimed: boolean;
  /** A painter took the board. */
  painterClaimed: boolean;
  /** Who scanned the board first and took its points; null while nobody has. Absent from an older backend. */
  claimedBy?: RewardClaimedBy | null;
  /**
   * The room was bought with a certified painter's number, and that painter got the board's points
   * then: no scan gives any. `claimedBy` is that painter — null once the sale was refunded. Absent
   * from an older server.
   */
  paidAtSale?: boolean;
  expiresAt?: string | null;
}

/** Who took a board, or got its points when the room was bought: named to everybody who scans it after. */
export interface RewardClaimedBy {
  role: "PAINTER" | "RETAILER";
  /** The painter's name, or the shop's. Null when there is none to give. */
  name?: string | null;
  /** For a shop: who at its counter scanned it, when known. */
  person?: string | null;
  /** What the board paid them. */
  points: number;
  claimedAt?: string | null;
  /** It is this painter. */
  yours: boolean;
}

/** POST /api/rewards/{token}/claim. */
export interface RewardClaim {
  projectId: string;
  role: "PAINTER" | "RETAILER";
  pointsAwarded: number;
  /** The balance after the points landed. */
  balance: number;
  claimedAt: string;
}

/**
 * GET /api/painter/referrals (one sale), and GET /api/referrals/{token} (what a referral's QR holds for
 * this account): a customer paid less with this painter's mobile number, and the painter earns points.
 */
export interface Referral {
  id: string;
  /**
   * SHADE_BOOK: the Colour Combination Book · ROOM: a room. Both are paid as the customer pays, and so
   * CLAIMED from the start; a book sold before the server did that has a link to take its points with.
   */
  product: "SHADE_BOOK" | "ROOM" | (string & {});
  /** Whose number it was. */
  referrerKind: "PAINTER" | "SHOP" | (string & {});
  status: "CLAIMABLE" | "CLAIMED" | "EXPIRED" | "CANCELLED" | (string & {});
  points: number;
  /** The customer's first name, for the painter whose number it was; null when they gave none. */
  buyerName?: string | null;
  soldAt?: string | null;
  /** The last moment the points can be taken. */
  claimBy?: string | null;
  claimedAt?: string | null;
  /** The one-time link, as the customer's QR carries it; only while it pays, and only to the one it pays. */
  claimUrl?: string | null;
  /** This account may take the points now. */
  claimable: boolean;
  /** Why not, in the server's words. */
  refusal?: string | null;
}

/** POST /api/referrals/{token}/claim. */
export interface ReferralClaim {
  referralId: string;
  pointsAwarded: number;
  /** The balance after the points landed. */
  balance: number;
  claimedAt: string;
}

export const rewardsApi = {
  wallet: () => api.request<PainterWallet>("api/painter/points"),

  catalogue: () => api.request<RewardItem[]>("api/painter/rewards"),

  /** Newest first, no paging. There is no read of one redemption on its own. */
  redemptions: () => api.request<Redemption[]>("api/painter/redemptions"),

  /**
   * Spend points on an item. `requestKey` makes a retry safe: the same key answers the
   * same redemption (201) instead of spending twice — even for a different item, so a key
   * is never reused for another press. 409: no confirmed mobile, withdrawn or out of stock ·
   * 402: not enough points · 403: not a painter · 404: no such item. Nothing spent on any.
   */
  redeem: (itemCode: string, requestKey: string) =>
    api.request<Redemption>("api/painter/rewards/redeem", { body: { itemCode, requestKey }, timeoutMs: 30_000 }),

  /** 404 "That code isn't one of ours." for a token that isn't a board's. */
  scan: (token: string) => api.request<RewardScan>(`api/rewards/${encodeURIComponent(token)}`),

  /**
   * Claim the board — it pays once, to whoever scans it first, painter or shop. NOT idempotent
   * and keyless: a second ask after an answer was lost gets a 409 refusal, as when somebody
   * else took it; reading the board again says who (`claimedBy`, with `yours` when it was this
   * painter). Every refusal is a 409 with the server's sentence.
   */
  claim: (token: string) =>
    api.request<RewardClaim>(`api/rewards/${encodeURIComponent(token)}/claim`, { method: "POST", timeoutMs: 30_000 }),

  /** Every sale made with this painter's number, newest first. */
  referrals: () => api.request<Referral[]>("api/painter/referrals"),

  /** What a referral's QR holds for this account. 404 for a token that isn't one. */
  referral: (token: string) => api.request<Referral>(`api/referrals/${encodeURIComponent(token)}`),

  /** Take a referral's points, once. Keyless, as a board's claim is: read the referral again after a lost answer. */
  claimReferral: (token: string) =>
    api.request<ReferralClaim>(`api/referrals/${encodeURIComponent(token)}/claim`, { method: "POST", timeoutMs: 30_000 }),
};
