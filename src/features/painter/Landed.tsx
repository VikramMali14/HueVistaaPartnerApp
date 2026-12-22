import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button, CountUp, Text } from "@/components/ui";
import { t } from "@/i18n";
import { announce } from "@/lib/announce";
import { useTheme } from "@/theme";

import { PaintSplash } from "./PaintSplash";
import { nextReward, points } from "./points";
import { useCatalogue } from "./use-painter";
import { VoucherTicket } from "./VoucherTicket";

/**
 * The points are the painter's, from a board or a referral: the whole page in marigold, the coin in
 * a splash of paint, the points counted up, and the voucher they go towards. Felt as well as seen,
 * and said once.
 */
export function Landed({ awarded, balance, onScanAnother, onDone }: { awarded: number; balance: number; onScanAnother: () => void; onDone: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, hues, radius, space } = useTheme();
  const h = hues.rewards;
  const reward = nextReward(useCatalogue().data);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    announce(t("painter.claim.newBalance", { points: points(balance) }));
  }, [balance]);

  return (
    <View style={styles.fill} testID="claim-landed" accessibilityLiveRegion="polite">
      <StatusBar style="dark" />
      <LinearGradient colors={h.block} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
        <ScrollView contentContainerStyle={[styles.landed, { paddingTop: insets.top + space.md, paddingHorizontal: space.gutter, paddingBottom: space.lg }]}>
          <PaintSplash />
          <Text variant="title1" color={h.blockOn} align="center" accessibilityRole="header">
            {t("painter.claim.landed")}
          </Text>
          <CountUp value={awarded} from={0} variant="figure" color={h.blockOn} format={(n) => `+${Math.round(n).toLocaleString("en-IN")}`} style={styles.big} />
          <Text variant="painterStrong" color={h.blockSoft} align="center">
            {t("painter.claim.newBalance", { points: points(balance) })}
          </Text>
        </ScrollView>
      </LinearGradient>
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.gutter, paddingBottom: insets.bottom + space.sm, gap: space.xs }}>
        {reward ? (
          <View style={{ marginBottom: space.xs }}>
            <VoucherTicket item={reward} onPress={() => router.replace({ pathname: "/painter/reward/[code]", params: { code: reward.code } })} testID="claim-next-reward" />
          </View>
        ) : (
          <Button variant="secondary" icon="voucher" label={t("painter.claim.seeWhatItBuys")} onPress={() => router.replace("/painter/rewards")} />
        )}
        <Button label={t("painter.claim.scanAnother")} icon="scan" onPress={onScanAnother} testID="claim-scan-another" />
        <Button variant="ghost" label={t("painter.claim.done")} onPress={onDone} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  landed: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  big: { fontSize: 68, lineHeight: 84 },
});
