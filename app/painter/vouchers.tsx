import { useRouter } from "expo-router";
import { View } from "react-native";

import type { Redemption } from "@/api/endpoints/rewards";
import { ColourScreen, EmptyState, ErrorState, Icon, ListGroup, ListRow, Pill, PressableScale, SectionHeader, Skeleton, Text, Ticket } from "@/components/ui";
import { points, redemptionStatus, rewardTitle, voucherWorth } from "@/features/painter/points";
import { useRedemptions } from "@/features/painter/use-painter";
import { VoucherCode } from "@/features/painter/VoucherCode";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/**
 * P10 · My vouchers. Web reference: HueVistaaPainter
 * app/(app)/(painter)/rewards/collect/collect-screen.tsx.
 *
 * What's on its way first, each a ticket with its code (it's what the team asks for), then what's
 * settled: delivered, or refunded with the team's reason and the points that went back. Each opens
 * P11. The server's REJECTED is "Refunded" here: the points came back.
 */
export default function Vouchers() {
  const router = useRouter();
  const { hues, space } = useTheme();
  const redemptions = useRedemptions();
  const pull = usePullToRefresh(() => redemptions.refetch());
  const list = redemptions.data ?? [];
  const pending = list.filter((r) => r.status === "PENDING");
  const settled = list.filter((r) => r.status !== "PENDING");
  const open = (r: Redemption) => router.push({ pathname: "/painter/voucher/[id]", params: { id: r.id } });

  let body;
  if (redemptions.isPending) {
    body = (
      <View style={{ gap: space.md }} testID="vouchers-loading">
        <Skeleton height={128} radius={20} />
        <Skeleton height={64} radius={20} />
      </View>
    );
  } else if (redemptions.isError && !redemptions.data) {
    body = <ErrorState error={redemptions.error} onRetry={() => void redemptions.refetch()} />;
  } else if (list.length === 0) {
    body = (
      <EmptyState icon="voucher" hue="rewards" title={t("painter.vouchers.emptyTitle")} body={t("painter.vouchers.empty")} actionLabel={t("painter.vouchers.openCatalogue")} onAction={() => router.replace("/painter/rewards")} />
    );
  } else {
    body = (
      <>
        {pending.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <SectionHeader title={t("painter.vouchers.onTheirWay")} />
            {pending.map((r) => (
              <PressableScale key={r.id} pressedScale={0.985} onPress={() => open(r)} accessibilityLabel={`${rewardTitle(r.itemTitle)}, ${redemptionStatus(r.status)}`} testID={`voucher-${r.id}`}>
                <Ticket
                  stubWidth={104}
                  stub={
                    <>
                      <Text variant="title2" color={hues.rewards.on} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
                        {voucherWorth(r.itemTitle) ?? ""}
                      </Text>
                      <Icon name="truck" size={26} color={hues.rewards.on} />
                    </>
                  }
                >
                  <Pill label={redemptionStatus(r.status)} tone="warning" icon="truck" />
                  <View>
                    <Text variant="smallStrong" tone="soft">
                      {rewardTitle(r.itemTitle)}
                    </Text>
                    <VoucherCode code={r.voucherCode} size="medium" />
                  </View>
                  <Text variant="small" tone="mute">
                    {t("painter.vouchers.redeemedOn", { date: formatServerDate(r.requestedAt) })}
                  </Text>
                </Ticket>
              </PressableScale>
            ))}
          </View>
        ) : null}
        {settled.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <SectionHeader title={t("painter.vouchers.settled")} />
            <ListGroup>
              {settled.map((r) => (
                <ListRow
                  key={r.id}
                  icon={r.status === "FULFILLED" ? "check-circle" : "history"}
                  hue={r.status === "FULFILLED" ? "customers" : "plain"}
                  title={rewardTitle(r.itemTitle)}
                  detail={
                    r.status === "REJECTED"
                      ? r.rejectionReason?.trim()
                        ? t("painter.vouchers.refundedLine", { reason: r.rejectionReason.trim(), points: points(r.pointsSpent) })
                        : t("painter.vouchers.refundedPlain", { points: points(r.pointsSpent) })
                      : `${formatServerDate(r.handledAt ?? r.requestedAt)} · ${r.voucherCode}`
                  }
                  value={redemptionStatus(r.status)}
                  valueTone={r.status === "FULFILLED" ? "success" : undefined}
                  onPress={() => open(r)}
                  testID={`voucher-${r.id}`}
                />
              ))}
            </ListGroup>
          </View>
        ) : null}
      </>
    );
  }

  return (
    <ColourScreen hue="rewards" ghost="voucher" back="/painter/rewards" title={t("painter.vouchers.title")} lede={t("painter.vouchers.lead")} onRefresh={pull.onRefresh} refreshing={pull.refreshing}>
      {body}
    </ColourScreen>
  );
}
