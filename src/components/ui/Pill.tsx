import { StyleSheet, View } from "react-native";

import { useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type PillTone = "plain" | "accent" | "success" | "warning" | "danger";

export interface PillProps {
  label: string;
  tone?: PillTone;
  icon?: IconName;
  /** On a coloured block: see-through, in that block's own words' colour. */
  onHue?: Hue;
  testID?: string;
}

/**
 * A small status word in a capsule — "On its way", "Delivered", "3 days". Never the only way a state
 * is shown: the word carries it, and a picture can go before it.
 */
export function Pill({ label, tone = "plain", icon, onHue, testID }: PillProps) {
  const { colors, hues, radius } = useTheme();
  const look: Record<PillTone, { fill: string; ink: string }> = {
    plain: { fill: colors.surfaceSoft, ink: colors.fgSoft },
    accent: { fill: colors.accentWash, ink: colors.accentText },
    success: { fill: colors.successWash, ink: colors.successText },
    warning: { fill: colors.warningWash, ink: colors.sunText },
    danger: { fill: colors.dangerWash, ink: colors.dangerText },
  };
  const { fill, ink } = onHue ? { fill: hues[onHue].blockGlass, ink: hues[onHue].blockOn } : look[tone];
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
