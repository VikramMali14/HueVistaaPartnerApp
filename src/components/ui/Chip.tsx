import { Pressable, StyleSheet } from "react-native";

import { hairline, useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export interface ChipProps {
  label: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
  icon?: IconName;
  /** "radio" when it is one choice of a set: read as checked or not, not as a button. */
  role?: "button" | "radio";
  /** Read after the label (e.g. what the choice does). */
  accessibilityHint?: string;
  testID?: string;
}

/** One choice of a few, in a capsule: royal when it is the chosen one. */
export function Chip({ label, selected, onPress, disabled, icon, role = "button", accessibilityHint, testID }: ChipProps) {
  const { colors, radius } = useTheme();
  const ink = selected ? colors.accentOn : colors.fgSoft;
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole={role}
      accessibilityState={role === "radio" ? { checked: selected, disabled: Boolean(disabled) } : { selected, disabled: Boolean(disabled) }}
      accessibilityHint={accessibilityHint}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderRadius: radius.pill,
          backgroundColor: selected ? colors.accent : pressed ? colors.surfaceSoft : colors.surface,
          borderColor: selected ? colors.accent : colors.ruleStrong,
          opacity: disabled && !selected ? 0.5 : 1,
        },
      ]}
    >
      {icon ? <Icon name={icon} size={17} color={ink} /> : null}
      <Text variant="smallStrong" color={ink} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: 42, paddingHorizontal: 15, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderWidth: hairline },
});
