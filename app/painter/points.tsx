import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Button, Card, Coin, ColourScreen, ErrorState, ListGroup, ListRow, Pill, SectionHeader, Skeleton, Text } from "@/components/ui";
import { HowItWorks } from "@/features/painter/HowItWorks";
import { batchPill, movementLabel, movementLook, pendingLine, points, signedPoints } from "@/features/painter/points";
import { PointsFigure, PointsFigureLoading } from "@/features/painter/PointsFigure";
import { ReferralsWaiting } from "@/features/painter/ReferralsWaiting";
import { useReferrals, useWallet } from "@/features/painter/use-painter";
import { t } from "@/i18n";
import { daysUntil, formatServerDate, formatServerDateTime } from "@/lib/dates";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { hairline, useTheme } from "@/theme";

/**
 * P2 · Points. Web reference: HueVistaaPainter app/(app)/(painter)/wallet/wallet-screen.tsx.
 *
 * The balance and what's been earned in all, rewards still on their way (→ P10), referral points
 * waiting to be taken, the latest movements, each batch with the day it lapses (soonest first, warned
 * when close), where points come from, and the rules (points-rules). Never a ₹ value: points aren't
 * money.
 */
export default function PainterPoints() {
  const router = useRouter();
  const { colors, space } = useTheme();
  const wallet = useWallet();
  const referrals = useReferrals();
  const pull = usePullToRefresh(() => Promise.all([wallet.refetch(), referrals.refetch()]));
  const w = wallet.data;

  let body;
  if (wallet.isPending) {
    body = (
      <View style={{ gap: space.md }} testID="points-loading">
        <Skeleton height={64} radius={20} />
        <Skeleton height={180} radius={20} />
      </View>
    );
  } else if (!w) {
    body = <ErrorState error={wallet.error} onRetry={() => void wallet.refetch()} />;
  } else {
    body = (
      <>
        {w.pendingRedemptions > 0 ? (
          <ListGroup>
            <ListRow
              icon="truck"
              hue="rewards"
              title={pendingLine(w.pendingRedemptions)}
              detail={t("painter.points.pendingBody")}
              onPress={() => router.push("/painter/vouchers")}
              testID="points-pending"
            />
          </ListGroup>
        ) : null}

        <ReferralsWaiting />

        <View style={{ gap: space.sm }}>
          <SectionHeader title={t("painter.points.ledger")} />
          {w.recentActivity.length === 0 ? (
            <Text variant="painterBody" tone="soft">
              {t("painter.points.ledgerEmpty")}
            </Text>
          ) : (
            <>
              <ListGroup>
                {w.recentActivity.map((row) => (
                  <ListRow
                    key={row.id}
                    {...movementLook(row)}
                    title={movementLabel(row)}
                    detail={formatServerDateTime(row.createdAt)}
                    value={signedPoints(row.points)}
                    valueTone={row.points >= 0 ? "success" : "default"}
                  />
                ))}
              </ListGroup>
              {w.recentActivity.length >= 20 ? (
                <Text variant="small" tone="mute">
                  {t("painter.points.ledgerNote")}
                </Text>
              ) : null}
            </>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <SectionHeader title={t("painter.points.batches")} />
          {w.lots.length === 0 ? (
            <Text variant="painterBody" tone="soft">
              {t("painter.points.batchesEmpty")}
            </Text>
          ) : (
            <Card>
              <View style={styles.lots} testID="points-batches">
                {w.lots.map((lot, i) => {
                  const days = daysUntil(lot.expiresAt);
                  const pill = batchPill(lot.expiresAt);
                  const soon = days !== null && days <= w.expiryWarningDays;
                  return (
                    <View
                      key={lot.id}
                      style={[styles.lot, i > 0 && { borderTopWidth: hairline, borderTopColor: colors.rule }]}
                      accessible
                      accessibilityLabel={`${points(lot.pointsRemaining)}, ${formatServerDate(lot.expiresAt)}${pill ? `, ${pill}` : ""}`}
                    >
                      <Coin size={28} />
                      <View style={styles.fill}>
                        <Text variant="bodyStrong">{points(lot.pointsRemaining)}</Text>
                        <Text variant="small" tone="mute">
                          {t("painter.points.useBy", { date: formatServerDate(lot.expiresAt) })}
                        </Text>
                      </View>
                      {pill ? (
                        <View>
                          <Pill label={pill} icon={soon ? "expired" : undefined} tone={soon ? "warning" : "plain"} />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            </Card>
          )}
          <Text variant="small" tone="mute">
            {t("painter.points.batchesNote", { days: w.validityDays })}
          </Text>
        </View>

        <HowItWorks />
        <ListGroup>
          <ListRow icon="document" hue="points" title={t("painter.rules.title")} detail={t("painter.rules.lead")} onPress={() => router.push("/painter/points-rules")} testID="points-rules-link" />
        </ListGroup>
      </>
    );
  }

  return (
    <ColourScreen
      hue="points"
      ghost="points"
      back="/painter"
      title={t("painter.points.title")}
      head={
        wallet.isPending ? (
          <PointsFigureLoading />
        ) : w ? (
          <View style={{ gap: space.md }}>
            <PointsFigure
              label={t("painter.points.spendable")}
              value={w.balance}
              note={w.lifetimeEarned > 0 ? t("painter.home.earnedSince", { points: points(w.lifetimeEarned) }) : t("painter.home.startEarning")}
              testID="points-balance"
            />
            <View style={[styles.buttons, { gap: space.xs }]}>
              <Button variant="paper" size="sm" block={false} icon="voucher" label={w.balance > 0 ? t("painter.home.spend") : t("painter.home.seeWhatTheyBuy")} onPress={() => router.push("/painter/rewards")} />
              <Button variant="glass" size="sm" block={false} icon="scan" label={t("painter.points.earn")} onPress={() => router.push("/painter/scan")} />
            </View>
          </View>
        ) : null
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {body}
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: "row", flexWrap: "wrap" },
  // The rows bring their own space above and below.
  lots: { marginVertical: -8 },
  lot: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  fill: { flex: 1 },
});
