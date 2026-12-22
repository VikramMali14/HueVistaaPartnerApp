import { useRouter } from "expo-router";

import { ListGroup, ListRow } from "@/components/ui";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";

import { points, referralLine, waitingReferrals } from "./points";
import { useReferrals } from "./use-painter";

/**
 * Points earned with the painter's number and not taken yet. Nobody tells them otherwise: the QR is on
 * the customer's screen, and the painter may not have been there. Nothing at all when none wait, or
 * when they couldn't be read.
 */
export function ReferralsWaiting() {
  const router = useRouter();
  const waiting = waitingReferrals(useReferrals().data);
  if (waiting.length === 0) return null;
  return (
    <ListGroup title={t("painter.referral.waiting")}>
      {waiting.map(({ referral, token }) => (
        <ListRow
          key={referral.id}
          icon="gift"
          hue="rewards"
          title={t("painter.claim.claim", { points: points(referral.points) })}
          detail={referral.claimBy ? `${referralLine(referral)} ${t("painter.referral.takeBy", { date: formatServerDate(referral.claimBy) })}` : referralLine(referral)}
          onPress={() => router.push({ pathname: "/painter/referral/[token]", params: { token } })}
          testID={`referral-${referral.id}`}
        />
      ))}
    </ListGroup>
  );
}
