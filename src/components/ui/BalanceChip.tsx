import { Pressable, StyleSheet } from "react-native";

import { hairline, useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/** "1,250 points" — a balance you can tap through to. */
export function BalanceChip({
  label,
  icon,
  onPress,
  testID,
}: {
  label: string;
  icon: IconName;
  onPress?: () => void;
  testID?: string;
}) {
  const { colors, radius } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : "text"}
      style={({ pressed }) => [
        styles.chip,
        {
          borderRadius: radius.pill,
          borderColor: colors.ruleAccent,
          backgroundColor: pressed ? colors.surfaceSoft : colors.surface,
        },
      ]}
    >
      <Icon name={icon} size={18} color={colors.accentText} />
      <Text variant="smallStrong" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: 42, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 15, borderWidth: hairline },
});
