import * as WebBrowser from "expo-web-browser";
import { AppState } from "react-native";

import { env } from "@/config/env";

/** Website pages the app links to. Opening them keeps help and legal text always current. */
export const webPages = {
  terms: "/legal/terms",
  privacy: "/legal/privacy",
  /** The terms of a painter's points and vouchers; the app's own points-rules page says the same, shorter. */
  pointsTerms: "/legal/terms#painter-points",
  contact: "/legal/contact",
  /** What deleting an account deletes and keeps, and how to ask for it without the app. */
  deleteAccount: "/legal/delete-account",
  /** A painter's own home: their customer side, on the main website (they sign in there with the same account). */
  ownHome: "/choose-profile?next=%2Fmy-projects",
  /** The shop's pages, on the partner site where shops sign in. */
  shopDashboard: `${env.partnerOrigin}/dashboard`,
  shopStaff: `${env.partnerOrigin}/staff`,
  /** The register's settings: the fingerprint machine, the shop's rules, holidays and places. */
  shopAttendance: `${env.partnerOrigin}/staff/attendance`,
  /** The register's month, with late and absent days for 6 or 12 months under it. */
  shopAttendanceMonth: `${env.partnerOrigin}/staff/attendance?view=month`,
  shopSalary: `${env.partnerOrigin}/staff/salary`,
  shopPieceWork: `${env.partnerOrigin}/staff/piece-work`,
  shopPriceList: `${env.partnerOrigin}/price-list`,
  shopApprovals: `${env.partnerOrigin}/approvals`,
  shopCommission: `${env.partnerOrigin}/commission`,
  shopGodown: `${env.partnerOrigin}/godown`,
  /** No shop behind a number: the shop signup. The account it opens is free, and it asks for no card. */
  shopTrial: `${env.partnerOrigin}/trial`,
  /** Making a painter's account. The site's first page is for signing in, and turns a new number away. */
  painterJoin: `${env.painterOrigin}/register`,
} as const;

/**
 * Open a page of the website in the in-app browser — a full URL, or a path on the main website.
 * `onAway` is for a page of ours that changes meanwhile: it runs once, behind the website, so that
 * whoever comes back finds the change and nobody sees it happen under their thumb.
 */
export async function openWebPage(path: string, onAway?: () => void): Promise<void> {
  const url = /^https?:\/\//.test(path) ? path : `${env.siteOrigin}${path}`;
  // Android's browser lies over the app, which goes to the back.
  const leaving = onAway
    ? AppState.addEventListener("change", (state) => {
        if (state === "active") return;
        leaving?.remove();
        onAway();
      })
    : undefined;
  try {
    const { type } = await WebBrowser.openBrowserAsync(url, { showTitle: true, enableBarCollapsing: true });
    // An iPhone's lies inside the app, and this is it being closed.
    if (type !== WebBrowser.WebBrowserResultType.OPENED) {
      leaving?.remove();
      onAway?.();
    }
  } catch {
    // The person can still reach the site themselves; nothing on screen depends on this.
    leaving?.remove();
  }
}
