import type { ReactNode } from "react";

import type { PainterProfile } from "@/api/endpoints/painter";
import { useSession } from "@/auth/session";
import { givenName } from "@/features/account/display-name";
import { PainterCardBody } from "@/features/nearby/NearbyCards";
import { t } from "@/i18n";

import { ownPhotoUrl } from "./listing";

/**
 * The painter's own card, drawn as a customer sees it — with the HueVistaa Certified mark only when it
 * is theirs, so the picture never promises it. `name` and `address` stand in for the saved ones while
 * they are being typed.
 */
export function MyCard({
  profile,
  name,
  address,
  place,
  pincode,
  actions,
}: {
  profile: PainterProfile;
  name?: string;
  address?: string;
  /** The town customers read, and its PIN code. */
  place: string | null;
  pincode: string | null;
  actions?: ReactNode;
}) {
  const { profile: account } = useSession();
  return (
    <PainterCardBody
      painter={{
        id: profile.userId,
        name: name?.trim() || givenName(account) || profile.name?.trim() || t("painter.nearby.painter"),
        photoUrl: ownPhotoUrl(profile.photoVersion),
        address: address ?? profile.address ?? null,
        rating: profile.rating ?? null,
        ratingCount: profile.ratingCount ?? 0,
        jobsCompleted: profile.jobsCompleted ?? 0,
        certified: Boolean(profile.certified),
        // Not shown on the card; the place is.
        distanceKm: null,
        place,
        pincode,
      }}
      actions={actions}
    />
  );
}
