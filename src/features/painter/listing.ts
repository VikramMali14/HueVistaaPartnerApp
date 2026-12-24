import type { ListingUpdate, PainterProfile } from "@/api/endpoints/painter";

/**
 * The rules of the painter's card and of being found (P5), as the backend (PainterService) and the
 * painter website (listing-screen.tsx) have them.
 */

/**
 * Where the painter works while being edited: as saved, a new PIN code the server found — with
 * the `place` it turned out to be, "Abu Road, Sirohi, Rajasthan" — or to be removed.
 */
export type PendingLocation = { pincode: string; place: string } | "clear" | null;

export function hasSavedLocation(profile: Pick<PainterProfile, "latitude" | "longitude">): boolean {
  return profile.latitude != null && profile.longitude != null;
}

/**
 * The painter's own photo — GET /api/painters/me/photo, which wants the session (RemoteImage
 * adds it) — addressed by its version so a new one is fetched afresh. Null without one.
 */
export function ownPhotoUrl(version: string | null | undefined): string | null {
  return version ? `/api/painters/me/photo?v=${encodeURIComponent(version)}` : null;
}

/** Whether the listing can be turned on: a PIN code (saved or new, or a pin from before) and a confirmed mobile. */
export function listingNeeds(profile: Pick<PainterProfile, "latitude" | "longitude" | "phoneVerified" | "phone">, pending: PendingLocation) {
  const location = pending === "clear" ? false : pending !== null || hasSavedLocation(profile);
  const mobile = Boolean(profile.phoneVerified && profile.phone);
  return { location, mobile, ready: location && mobile };
}

/**
 * The listing as sent. The PIN code is the whole of where: the server makes the middle of it the
 * painter's location. Left out, the location is left alone.
 */
export function listingBody(listed: boolean, pending: PendingLocation): ListingUpdate {
  const body: ListingUpdate = { listedForCustomers: listed };
  if (pending === "clear") body.clearLocation = true;
  else if (pending) body.pincode = pending.pincode;
  return body;
}

/** The address on the card, as the server takes it (PainterService#address). */
export const ADDRESS_MAX = 300;

/** An address too short to go by, as the server refuses it. Emptied is fine: that takes it off the card. */
export function addressProblem(address: string): boolean {
  const kept = address.replace(/\s+/g, " ").trim();
  return kept.length > 0 && kept.length < 3;
}
