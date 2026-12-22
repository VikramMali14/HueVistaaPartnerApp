import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { Icon, PressableScale, Text, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { hairline, useTheme } from "@/theme";

/** The two ways round the camera, side by side: the board's PDF (P7), and typing its code (P8). */
export function ScanWays() {
  const router = useRouter();
  const { space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.sm }]}>
      <Way icon="pdf" label={t("painter.scan.pdf")} onPress={() => router.push("/painter/upload-board")} testID="scan-pdf" />
      <Way icon="keyboard" label={t("painter.scan.type")} onPress={() => router.push("/painter/type-code")} testID="scan-type" />
    </View>
  );
}

function Way({ icon, label, onPress, testID }: { icon: IconName; label: string; onPress: () => void; testID: string }) {
  const { colors, hues, radius } = useTheme();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={label} style={[styles.way, { backgroundColor: hues.points.wash, borderColor: colors.ruleAccent, borderRadius: radius.md }]} testID={testID}>
      <Icon name={icon} size={28} color={icon === "pdf" ? colors.dangerText : colors.accentText} />
      <Text variant="smallStrong" align="center">
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  way: { flex: 1, minHeight: 88, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 12, borderWidth: hairline },
});
