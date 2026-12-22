import { StyleSheet, View } from "react-native";

import { useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type PillTone = "plain" | "accent" | "success" | "warning" | "danger";

/**
 * A small status word in a capsule — "On its way", "Delivered", "3 days". Never the only way a state
 * is shown: the word carries it, and a picture can go before it.
 */
export function Pill({ label, tone = "plain", icon, testID }: { label: string; tone?: PillTone; icon?: IconName; testID?: string }) {
  const { colors, radius } = useTheme();
  const look: Record<PillTone, { fill: string; ink: string }> = {
    plain: { fill: colors.surfaceSoft, ink: colors.fgSoft },
    accent: { fill: colors.accentWash, ink: colors.accentText },
    success: { fill: colors.successWash, ink: colors.successText },
    warning: { fill: colors.warningWash, ink: colors.sunText },
    danger: { fill: colors.dangerWash, ink: colors.dangerText },
  };
  const { fill, ink } = look[tone];
  return (
    <View style={[styles.pill, { backgroundColor: fill, borderRadius: radius.pill }]} testID={testID}>
      {icon ? <Icon name={icon} size={14} color={ink} /> : null}
      <Text variant="smallStrong" color={ink} maxFontSizeMultiplier={1.4} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 11, paddingVertical: 4, alignSelf: "flex-start" },
});
