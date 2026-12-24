import { Pressable, StyleSheet, View } from "react-native";

import { minTouch, useTheme, type Palette } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  /** The chosen option's fill, when it says something by its colour: money in is green. Royal without one. */
  fill?: Extract<keyof Palette, "accent" | "success" | "danger">;
}

export interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** The whole width, shared evenly, for longer labels on a 360 dp phone. */
  compact?: boolean;
}

/** Two or three choices side by side in one capsule, the chosen one filled. */
export function Segmented<T extends string>({ options, value, onChange, accessibilityLabel, compact = false }: SegmentedProps<T>) {
  const { colors, radius } = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.wrap, compact && styles.wrapCompact, { borderRadius: radius.sm + 4, backgroundColor: colors.surfaceSoft }]}
    >
      {options.map((option) => {
        const on = option.value === value;
        const ink = on ? colors.ivory : colors.fgSoft;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={option.label}
            style={[
              styles.item,
              compact && styles.itemCompact,
              { borderRadius: radius.sm, backgroundColor: on ? colors[option.fill ?? "accent"] : "transparent" },
            ]}
          >
            {option.icon ? <Icon name={option.icon} size={18} color={ink} /> : null}
            <Text variant="smallStrong" align={compact ? "center" : undefined} color={ink} style={styles.label}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // A label with too little room wraps rather than running out of the capsule.
  wrap: { flexDirection: "row", alignSelf: "flex-start", maxWidth: "100%", padding: 4, gap: 4 },
  item: { flexShrink: 1, minHeight: minTouch - 4, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  wrapCompact: { alignSelf: "stretch" },
  itemCompact: { flex: 1, paddingHorizontal: 6 },
  label: { flexShrink: 1 },
});
