import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, View } from "react-native";

import { Button, Text, useToast } from "@/components/ui";
import { t } from "@/i18n";
import { fonts, useTheme } from "@/theme";

/** Copies a voucher's code: said, and felt lightly. */
function useCopyCode(code: string) {
  const toast = useToast();
  return async () => {
    await Clipboard.setStringAsync(code).catch(() => {});
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toast.show(t("painter.voucher.copied"), "success");
  };
}

/** The code's figures: tabular, widely tracked, never broken across two lines. A screen reader spells it out. */
function Figures({ code, size }: { code: string; size: "large" | "medium" }) {
  const big = size === "large";
  return (
    <Text
      // Large, but no larger than the whole code needs on a 360 dp phone: half a code is no use to anybody.
      style={[styles.code, { fontSize: big ? 25 : 19, lineHeight: big ? 38 : 29, letterSpacing: big ? 1.6 : 1.2, textAlign: big ? "center" : "left" }]}
      numberOfLines={1}
      adjustsFontSizeToFit
      maxFontSizeMultiplier={1.3}
      accessibilityLabel={`${t("painter.voucher.code")}: ${code.split("").join(" ")}`}
    >
      {code}
    </Text>
  );
}

/**
 * A voucher's code. `medium` is the plain figures, for a list of vouchers. `large` is for the voucher's
 * own page: big enough to read out at arm's length, on a panel that copies it when pressed, with a
 * button that says so.
 */
export function VoucherCode({ code, size = "large" }: { code: string; size?: "large" | "medium" }) {
  const { colors, radius, space } = useTheme();
  const copy = useCopyCode(code);
  if (size === "medium") return <Figures code={code} size="medium" />;
  return (
    <View style={{ gap: space.sm, alignSelf: "stretch" }}>
      <Pressable
        onPress={() => void copy()}
        accessibilityRole="button"
        accessibilityLabel={`${t("painter.voucher.code")}: ${code.split("").join(" ")}`}
        accessibilityHint={t("painter.voucher.copy")}
        style={({ pressed }) => [styles.panel, { backgroundColor: pressed ? colors.surfaceSoft : colors.bg, borderColor: colors.ruleStrong, borderRadius: radius.sm }]}
        testID="voucher-code"
      >
        <Figures code={code} size="large" />
      </Pressable>
      <Button variant="secondary" size="sm" icon="copy" label={t("painter.voucher.copy")} onPress={() => void copy()} testID="voucher-copy" />
    </View>
  );
}

const styles = StyleSheet.create({
  code: { fontFamily: fonts.bold, fontVariant: ["tabular-nums"] },
  panel: { borderWidth: 1.5, borderStyle: "dashed", paddingVertical: 14, paddingHorizontal: 8 },
});
