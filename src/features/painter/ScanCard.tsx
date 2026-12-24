import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, View } from "react-native";

import { Icon, PressableScale, Text } from "@/components/ui";
import { t } from "@/i18n";
import { lift, useTheme } from "@/theme";

/**
 * The one thing a painter opens the app to do, in marigold: scan a finished board. Under it, on the
 * same card, the way in for a board that came as a PDF on WhatsApp.
 */
export function ScanCard({ onScan, onUpload }: { onScan: () => void; onUpload: () => void }) {
  const { colors, hues, radius, space } = useTheme();
  const h = hues.rewards;
  return (
    <View style={{ borderRadius: radius.md, backgroundColor: colors.surface, boxShadow: lift.raised }}>
      <PressableScale onPress={onScan} accessibilityLabel={`${t("painter.home.scan")}. ${t("painter.home.scanHint")}`} testID="painter-scan" pressedScale={0.985}>
        <LinearGradient colors={h.block} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.scan, { borderRadius: radius.md, padding: space.md, gap: space.md }]}>
          <View style={[styles.picture, { borderRadius: radius.sm + 4 }]}>
            <Icon name="scan" size={34} color={h.blockOn} />
          </View>
          <View style={styles.words}>
            <Text variant="title3" color={h.blockOn}>
              {t("painter.home.scan")}
            </Text>
            <Text variant="small" color={h.blockSoft}>
              {t("painter.home.scanHint")}
            </Text>
          </View>
          <Icon name="arrow-right" size={26} color={h.blockOn} />
        </LinearGradient>
      </PressableScale>
      <Pressable
        onPress={onUpload}
        accessibilityRole="button"
        accessibilityLabel={t("painter.home.upload")}
        style={({ pressed }) => [styles.upload, { paddingHorizontal: space.md, opacity: pressed ? 0.6 : 1 }]}
        testID="painter-upload"
      >
        <Icon name="pdf" size={22} color={colors.dangerText} />
        <Text variant="smallStrong" style={styles.words}>
          {t("painter.home.upload")}
        </Text>
        <Icon name="chevron-right" size={20} color={colors.fgMute} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scan: { flexDirection: "row", alignItems: "center", minHeight: 96 },
  picture: { width: 62, height: 62, backgroundColor: "rgba(255,255,255,.6)", alignItems: "center", justifyContent: "center" },
  words: { flex: 1 },
  upload: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingVertical: 8 },
});
