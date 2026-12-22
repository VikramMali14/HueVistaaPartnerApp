import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";

import type { Redemption } from "@/api/endpoints/rewards";
import { BackButton, Banner, Button, Card, ColourScreen, EmptyState, ErrorState, Pill, Screen, Skeleton, Steps, Text } from "@/components/ui";
import { points, redemptionStatus, rewardTitle, voucherWorth } from "@/features/painter/points";
import { displayPhone } from "@/features/painter/redeem";
import { usePainterProfile, useRedemptions } from "@/features/painter/use-painter";
import { VoucherCode } from "@/features/painter/VoucherCode";
import { t } from "@/i18n";
import { announce } from "@/lib/announce";
import { formatServerDate } from "@/lib/dates";
import { lift, useTheme } from "@/theme";

/**
 * P11 · Voucher.
 *
 * What it is worth and its code, large enough to read out at arm's length, then where it stands:
 * redeemed, the team's call, sent. There's no read of one redemption on the server, so it comes from
 * the list (P9 puts a new one there before arriving with `fresh`, which says "Redeemed").
 */
export default function Voucher() {
  const router = useRouter();
  const { colors, hues, radius, scheme, space } = useTheme();
  const { id = "", fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const redemptions = useRedemptions();
  const painter = usePainterProfile();
  const voucher = redemptions.data?.find((r) => r.id === id) ?? null;
  const justRedeemed = fresh === "1";

  useEffect(() => {
    if (!justRedeemed || !voucher) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    announce(`${t("painter.voucher.redeemed")}: ${rewardTitle(voucher.itemTitle)}`);
    // Once, on arrival — not again when the list is read afresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [justRedeemed, voucher?.id]);

  if (!voucher) {
    return (
      <Screen>
        <BackButton fallback="/painter/vouchers" />
        {redemptions.isPending ? (
          <View style={{ gap: space.md, marginTop: space.lg }} testID="voucher-loading">
            <Skeleton height={30} width="60%" />
            <Skeleton height={240} radius={20} />
          </View>
        ) : redemptions.isError && !redemptions.data ? (
          <ErrorState error={redemptions.error} onRetry={() => void redemptions.refetch()} />
        ) : (
          <EmptyState icon="voucher" hue="rewards" title={t("painter.voucher.notFound")} actionLabel={t("painter.voucher.allVouchers")} onAction={() => router.replace("/painter/vouchers")} />
        )}
      </Screen>
    );
  }

  const phone = painter.data?.phoneVerified ? painter.data.phone : null;
  const callLine = phone ? t("painter.voucher.callYou", { phone: displayPhone(phone) }) : t("painter.voucher.callYouPlain");
  const worth = voucherWorth(voucher.itemTitle);

  return (
    <ColourScreen
      hue="rewards"
      ghost={justRedeemed ? "party" : "voucher"}
      back="/painter/vouchers"
      eyebrow={justRedeemed ? t("painter.voucher.redeemed") : null}
      title={rewardTitle(voucher.itemTitle)}
      lede={`${t("painter.vouchers.redeemedOn", { date: formatServerDate(voucher.requestedAt) })} · ${t("painter.voucher.spent", { points: points(voucher.pointsSpent) })}`}
      overlap={
        <View style={{ borderRadius: radius.md, boxShadow: scheme === "light" ? lift.raised : undefined }} testID="voucher-card">
          <View style={[styles.voucher, { backgroundColor: colors.surface, borderRadius: radius.md }]}>
            <View style={[styles.top, { backgroundColor: hues.rewards.wash, paddingHorizontal: space.lg }]}>
              {worth ? (
                <Text variant="figure" color={hues.rewards.ink} numberOfLines={1} adjustsFontSizeToFit style={styles.fill}>
                  {worth}
                </Text>
              ) : (
                <View style={styles.fill} />
              )}
              <Pill
                label={redemptionStatus(voucher.status)}
                icon={voucher.status === "PENDING" ? "truck" : voucher.status === "FULFILLED" ? "check" : "history"}
                tone={voucher.status === "PENDING" ? "warning" : voucher.status === "FULFILLED" ? "success" : "plain"}
              />
            </View>
            <View style={styles.tear} pointerEvents="none">
              <View style={[styles.dots, { borderColor: colors.ruleStrong }]} />
              <View style={[styles.hole, styles.holeLeft, { backgroundColor: colors.bg }]} />
              <View style={[styles.hole, styles.holeRight, { backgroundColor: colors.bg }]} />
            </View>
            <View style={{ padding: space.lg, gap: space.xs }}>
              <Text variant="label" tone="mute" align="center">
                {t("painter.voucher.code")}
              </Text>
              <VoucherCode code={voucher.voucherCode} />
            </View>
          </View>
        </View>
      }
      footer={
        justRedeemed ? (
          <>
            <Button label={t("painter.voucher.allVouchers")} onPress={() => router.replace("/painter/vouchers")} />
            <Button variant="ghost" label={t("painter.voucher.catalogue")} onPress={() => (router.canGoBack() ? router.back() : router.replace("/painter/rewards"))} />
          </>
        ) : null
      }
    >
      <Progress voucher={voucher} callLine={callLine} />
    </ColourScreen>
  );
}

/** Redeemed, the team's call, sent to the mobile — or that the points came back. */
function Progress({ voucher, callLine }: { voucher: Redemption; callLine: string }) {
  if (voucher.status === "REJECTED") {
    const reason = voucher.rejectionReason?.trim();
    return (
      <Banner
        tone="info"
        icon="history"
        title={redemptionStatus(voucher.status)}
        message={reason ? t("painter.vouchers.refundedLine", { reason, points: points(voucher.pointsSpent) }) : t("painter.vouchers.refundedPlain", { points: points(voucher.pointsSpent) })}
        testID="voucher-next"
      />
    );
  }
  const sent = voucher.status === "FULFILLED";
  return (
    <Card>
      <Steps
        steps={[
          { icon: "voucher", title: t("painter.voucher.redeemed"), body: formatServerDate(voucher.requestedAt), state: "done" },
          { icon: "phone", hue: "rewards", title: t("painter.reward.step2"), body: sent ? null : callLine, state: sent ? "done" : "now", testID: sent ? undefined : "voucher-next" },
          {
            icon: "mobile",
            hue: "customers",
            title: t("painter.reward.step3"),
            body: sent ? t("painter.voucher.delivered", { date: formatServerDate(voucher.handledAt ?? voucher.requestedAt) }) : t("painter.reward.step3Body"),
            state: sent ? "done" : "later",
            testID: sent ? "voucher-next" : undefined,
          },
        ]}
      />
    </Card>
  );
}

const HOLE = 22;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  voucher: { overflow: "hidden" },
  top: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 104, paddingVertical: 14 },
  // Laid over the join, so the bites take from both sides of it.
  tear: { height: 0, justifyContent: "center", zIndex: 1 },
  dots: { position: "absolute", left: HOLE / 2 + 6, right: HOLE / 2 + 6, borderTopWidth: 2, borderStyle: "dashed" },
  hole: { position: "absolute", width: HOLE, height: HOLE, borderRadius: HOLE / 2, top: -HOLE / 2 },
  holeLeft: { left: -HOLE / 2 },
  holeRight: { right: -HOLE / 2 },
});
