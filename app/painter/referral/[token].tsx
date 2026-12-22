import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isApiError, messageFor } from "@/api/errors";
import { rewardsApi } from "@/api/endpoints/rewards";
import { mayAskAgain } from "@/api/query-client";
import { keys, referralChanges } from "@/api/query-keys";
import { Banner, Button, Card, Coin, ColourScreen, Fact, Skeleton, Text } from "@/components/ui";
import { Landed } from "@/features/painter/Landed";
import { useLeaveClaim } from "@/features/painter/leave-claim";
import { points, referralLine, referralRefusal } from "@/features/painter/points";
import { referralTokenFrom } from "@/features/painter/reward-token";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

/**
 * Referral points: a customer bought the Colour Combination Book with this painter's number. Opened
 * by scanning the QR on the customer's screen, or from the points still waiting on Home and on the
 * points page. Web reference: HueVistaFrontEnd app/rf/[token] (the painter website has none).
 *
 * What it pays and who bought, and Take. Like a board's, the claim has no request key, so one that
 * got no answer isn't asked again: the referral is read, and one that is now taken was taken by this
 * ask — it pays only the painter whose number it was.
 */
export default function ClaimReferral() {
  const { scanAnother, done } = useLeaveClaim();
  const queryClient = useQueryClient();
  const { hues, space } = useTheme();
  const { token: raw } = useLocalSearchParams<{ token: string }>();
  const token = referralTokenFrom(typeof raw === "string" ? raw : "") ?? "";
  const read = useQuery({
    queryKey: keys.referralScan(token),
    queryFn: () => rewardsApi.referral(token),
    enabled: Boolean(token),
    staleTime: 0,
    // A refusal is an answer: only a lost connection is worth asking again.
    retry: (failures, err) => !(isApiError(err) && err.kind === "http" && err.status < 500) && mayAskAgain(failures),
  });
  const claiming = useSubmit();
  const [landed, setLanded] = useState<{ awarded: number; balance: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const referral = read.data;

  const claim = () =>
    void claiming.run(async () => {
      setError(null);
      try {
        const result = await rewardsApi.claimReferral(token);
        setLanded({ awarded: result.pointsAwarded, balance: result.balance });
      } catch (err) {
        if (isApiError(err) && err.kind === "http" && err.status < 500) {
          // Refused: the referral as it stands now says why, unless it still looks takeable.
          const now = await read.refetch();
          if (!now.data || now.data.claimable) setError(messageFor(err));
          return;
        }
        try {
          const now = await rewardsApi.referral(token);
          if (now.status === "CLAIMED") {
            const wallet = await rewardsApi.wallet();
            setLanded({ awarded: now.points, balance: wallet.balance });
          } else {
            setError(t("painter.referral.unanswered"));
          }
        } catch {
          setError(t("painter.referral.unansweredUnknown"));
        }
      } finally {
        for (const key of referralChanges) void queryClient.invalidateQueries({ queryKey: key }).catch(() => {});
      }
    });

  if (landed) return <Landed {...landed} onScanAnother={scanAnother} onDone={done} />;

  if (token && read.isPending) {
    return (
      <ColourScreen hue="points" ghost="scan" back="/painter/scan" title={t("painter.referral.title")}>
        <View style={{ gap: space.md }} testID="referral-loading">
          <Skeleton height={28} width="70%" />
          <Skeleton height={120} radius={20} />
        </View>
      </ColourScreen>
    );
  }

  if (referral?.claimable) {
    return (
      <ColourScreen
        hue="rewards"
        back="/painter/scan"
        eyebrow={t("painter.referral.title")}
        title={t("painter.referral.worth", { points: points(referral.points) })}
        head={
          <View style={[styles.row, { gap: space.md }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Coin size={72} />
            <Text variant="figure" color={hues.rewards.blockOn} style={styles.worth}>
              {`+${referral.points.toLocaleString("en-IN")}`}
            </Text>
          </View>
        }
        footer={
          <>
            <Button label={t("painter.claim.claim", { points: points(referral.points) })} onPress={claim} loading={claiming.busy} testID="referral-go" />
            <Button variant="ghost" label={t("painter.claim.notNow")} onPress={done} disabled={claiming.busy} />
          </>
        }
      >
        {error ? <Banner tone="danger" message={error} testID="referral-error" /> : null}
        <Text variant="painterBody" tone="soft" testID="referral-line">
          {referralLine(referral)}
        </Text>
        <Card>
          {referral.soldAt ? <Fact label={t("painter.referral.sold")} value={formatServerDate(referral.soldAt)} /> : null}
          {referral.claimBy ? <Fact label={t("painter.referral.until")} value={formatServerDate(referral.claimBy)} /> : null}
        </Card>
      </ColourScreen>
    );
  }

  // Not this painter's to take, or no longer; not a referral at all; or no connection.
  const refused = !token || Boolean(referral) || (isApiError(read.error) && read.error.kind === "http" && read.error.status < 500);
  return (
    <ColourScreen
      hue="plain"
      ghost={refused ? "scan" : "cloud-off"}
      back="/painter/scan"
      eyebrow={t("painter.referral.title")}
      title={refused ? t("painter.referral.nothing") : t("painter.claim.readFailed")}
      footer={
        <>
          {refused ? null : <Button label={t("common.retry")} onPress={() => void read.refetch()} />}
          <Button variant={refused ? "sun" : "ghost"} icon="scan" label={t("painter.claim.openScanner")} onPress={scanAnother} />
        </>
      }
    >
      <Text variant="painterBody" tone="soft" testID="referral-reason">
        {referral ? referralRefusal(referral) : token ? messageFor(read.error, t("painter.claim.readFailed")) : t("painter.claim.badLink")}
      </Text>
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  worth: { fontSize: 60, lineHeight: 76 },
});
