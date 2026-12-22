import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import type { CommissionShop } from "@/api/endpoints/work";
import { Card, ColourScreen, CountUp, EmptyState, ErrorState, Icon, IconTile, ListGroup, ListRow, Pill, Skeleton, Text } from "@/components/ui";
import { env } from "@/config/env";
import { useShops } from "@/features/work/use-work";
import { rollingRupees } from "@/features/work/words";
import { t } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/** "₹1,500 due", "Nothing due", or "₹200 paid ahead". */
function balanceText(paise: number): string {
  if (paise > 0) return t("work.shops.due", { amount: formatRupees(paise) });
  if (paise < 0) return t("work.shops.ahead", { amount: formatRupees(-paise) });
  return t("work.shops.nothingDue");
}

/** Where the shop is, and since when it has owed; or that it is only asking, or has ended it. */
function shopDetail(s: CommissionShop): string {
  const parts: string[] = [];
  if (s.place) parts.push(s.place);
  if (s.status === "REQUESTED") parts.push(t("work.shops.asking"));
  else if (s.status === "LEFT" || s.status === "REMOVED") parts.push(t("work.shops.ended"));
  else if (s.balancePaise > 0 && s.owedSince) parts.push(t("work.shops.owedSince", { date: formatDate(s.owedSince) }));
  return parts.join("\n");
}

/** "2 payments to confirm": what the painter has to answer there. */
function toConfirm(s: CommissionShop): string | null {
  if (s.paymentsWaiting <= 0) return null;
  return s.paymentsWaiting === 1 ? t("work.shops.toConfirmOne") : t("work.shops.toConfirmMany", { n: s.paymentsWaiting });
}

/**
 * P19 · Shops. Web reference: HueVistaaPainter app/(app)/(painter)/shops/shops-screen.tsx.
 *
 * What every shop owes the painter together, then each shop: what it owes and since when, and a
 * payment waiting for the painter to say it arrived. The statement across shops is on the website.
 */
export default function Shops() {
  const router = useRouter();
  const { colors, hues, space } = useTheme();
  const shops = useShops();
  const pull = usePullToRefresh(() => shops.refetch());
  const list = shops.data?.shops ?? [];
  const due = shops.data?.duePaise ?? 0;
  const h = hues.shops;

  let body;
  if (shops.isPending) {
    body = (
      <View style={{ gap: space.sm }} testID="shops-loading">
        <Skeleton height={82} radius={20} />
        <Skeleton height={82} radius={20} />
      </View>
    );
  } else if (!shops.data) {
    body = <ErrorState error={shops.error} onRetry={() => void shops.refetch()} />;
  } else if (list.length === 0) {
    body = <EmptyState icon="shop" hue="shops" title={t("work.shops.empty")} body={t("work.shops.emptyBody")} />;
  } else {
    body = (
      <>
        <View style={{ gap: space.sm }}>
          {list.map((s) => {
            const waiting = toConfirm(s);
            return (
              <Card
                key={s.linkId}
                onPress={() => router.push({ pathname: "/painter/work/shops/[linkId]", params: { linkId: s.linkId } })}
                accessibilityLabel={[s.shopName, balanceText(s.balancePaise), waiting].filter(Boolean).join(", ")}
                style={{ gap: space.sm }}
                testID={`shop-${s.linkId}`}
              >
                <View style={[styles.row, { gap: space.sm }]}>
                  <IconTile icon="shop" hue="shops" size={46} />
                  <View style={styles.fill}>
                    <Text variant="painterStrong">{s.shopName}</Text>
                    {shopDetail(s) ? (
                      <Text variant="small" tone="mute">
                        {shopDetail(s)}
                      </Text>
                    ) : null}
                  </View>
                  <Icon name="chevron-right" size={22} color={colors.fgMute} />
                </View>
                <View style={[styles.row, styles.wrap, { gap: space.xs }]}>
                  <Text variant={s.balancePaise > 0 ? "title3" : "body"} tone={s.balancePaise > 0 ? "default" : "mute"} style={styles.fill}>
                    {balanceText(s.balancePaise)}
                  </Text>
                  {waiting ? <Pill tone="warning" icon="bell" label={waiting} /> : null}
                </View>
              </Card>
            );
          })}
        </View>
        <ListGroup title={t("work.onWebsite")}>
          <ListRow icon="bill" hue="shops" title={t("work.shops.statement")} onPress={() => void openWebPage(`${env.painterOrigin}/shops/statement`)} testID="shops-statement" />
        </ListGroup>
      </>
    );
  }

  return (
    <ColourScreen
      hue="shops"
      ghost="shop"
      back="/painter"
      title={t("work.shops.title")}
      lede={due > 0 ? undefined : list.length > 0 ? t("work.shops.allPaid") : t("work.shopsHint")}
      head={
        due > 0 ? (
          <View testID="shops-due">
            <Text variant="label" color={h.blockSoft}>
              {t("work.shops.dueToYou")}
            </Text>
            <CountUp value={due} format={rollingRupees} variant="figure" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit />
            <Text variant="small" color={h.blockSoft}>
              {t("work.shops.fromAll")}
            </Text>
          </View>
        ) : undefined
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {body}
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  wrap: { flexWrap: "wrap" },
  fill: { flex: 1 },
});
