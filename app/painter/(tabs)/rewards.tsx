import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Banner, Button, Card, ColourScreen, EmptyState, ErrorState, IconTile, ListGroup, ListRow, SectionHeader, Skeleton, Text } from "@/components/ui";
import { pendingLine, vouchersOf } from "@/features/painter/points";
import { PointsFigure, PointsFigureLoading } from "@/features/painter/PointsFigure";
import { useCatalogue, usePainterProfile, useWallet } from "@/features/painter/use-painter";
import { VoucherTicket } from "@/features/painter/VoucherTicket";
import { t } from "@/i18n";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/**
 * P4 · Rewards. Web reference: HueVistaaPainter app/(app)/(painter)/rewards/rewards-screen.tsx.
 *
 * The balance, anything already on its way, and the cash vouchers, each a ticket priced against the
 * balance by the server: ready, how many points to go, or out of stock. The catalogue's gifts aren't
 * on offer yet (see `isRedeemableNow`), and the page says they are coming. A painter without a
 * confirmed mobile is told before choosing: the team rings it to deliver. Each ticket opens P9.
 */
export default function PainterRewards() {
  const router = useRouter();
  const { space } = useTheme();
  const catalogue = useCatalogue();
  const wallet = useWallet();
  const painter = usePainterProfile();
  const pull = usePullToRefresh(() => Promise.all([catalogue.refetch(), wallet.refetch(), painter.refetch()]));

  const vouchers = vouchersOf(catalogue.data);
  const w = wallet.data;
  const noPhone = painter.data ? !(painter.data.phoneVerified && painter.data.phone) : false;

  let list;
  if (catalogue.isPending) {
    list = (
      <View style={{ gap: space.sm }} testID="rewards-loading">
        {[0, 1].map((i) => (
          <Skeleton key={i} height={128} radius={20} />
        ))}
      </View>
    );
  } else if (catalogue.isError && !catalogue.data) {
    list = <ErrorState error={catalogue.error} onRetry={() => void catalogue.refetch()} />;
  } else if (vouchers.length === 0) {
    list = <EmptyState icon="voucher" hue="rewards" title={t("painter.rewards.empty")} />;
  } else {
    list = (
      <View style={{ gap: space.md }}>
        {vouchers.map((item) => (
          <VoucherTicket
            key={item.code}
            item={item}
            canRedeem={w?.canRedeem}
            onPress={() => router.push({ pathname: "/painter/reward/[code]", params: { code: item.code } })}
            testID={`reward-${item.code}`}
          />
        ))}
      </View>
    );
  }

  return (
    <ColourScreen
      hue="rewards"
      ghost="gift"
      title={t("painter.rewards.title")}
      lede={t("painter.rewards.lead")}
      head={
        wallet.isPending ? (
          <PointsFigureLoading hue="rewards" />
        ) : w ? (
          <PointsFigure hue="rewards" label={t("painter.rewards.balance")} value={w.balance} testID="rewards-balance" />
        ) : null
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {noPhone ? (
        <Banner tone="warning" icon="phone" message={t("painter.rewards.noPhone")} testID="rewards-no-phone">
          <Button variant="ghost" size="sm" block={false} label={t("painter.rewards.addMobile")} onPress={() => router.push("/mobile-number")} />
        </Banner>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title={t("painter.rewards.vouchers")} />
        {list}
      </View>

      <ListGroup>
        <ListRow
          icon={w && w.pendingRedemptions > 0 ? "truck" : "list"}
          hue="rewards"
          title={t("painter.points.vouchers")}
          detail={w && w.pendingRedemptions > 0 ? pendingLine(w.pendingRedemptions) : t("painter.rewards.redeemed")}
          onPress={() => router.push("/painter/vouchers")}
          testID="rewards-vouchers"
        />
        <ListRow icon="history" hue="points" title={t("painter.points.title")} detail={t("painter.rewards.pointsHint")} onPress={() => router.push("/painter/points")} testID="rewards-points" />
        <ListRow icon="document" hue="points" title={t("painter.rules.title")} detail={t("painter.rules.lead")} onPress={() => router.push("/painter/points-rules")} testID="rewards-rules" />
      </ListGroup>

      <Card>
        <View style={styles.gifts}>
          <IconTile icon="tools" hue="team" size={48} />
          <IconTile icon="helmet" hue="sites" size={48} />
          <IconTile icon="package" hue="estimates" size={48} />
          <IconTile icon="gift" hue="shops" size={48} />
        </View>
        <Text variant="painterStrong">{t("painter.rewards.soonTitle")}</Text>
        <Text variant="small" tone="soft">
          {t("painter.rewards.soonBody")}
        </Text>
      </Card>
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  gifts: { flexDirection: "row", gap: 10, marginBottom: 6 },
});
