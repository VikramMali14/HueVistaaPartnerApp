import type { ReactNode } from "react";
import { Pressable, Switch as RNSwitch, StyleSheet, View } from "react-native";

import { useTheme } from "@/theme";

import { Text } from "./Text";
import { useTight } from "./use-roomy";

export interface SwitchProps {
  label: string;
  /** What being on or off means, under the label. */
  note?: string | null;
  /** What the switch does, for the screen reader, where the label says how things stand instead. */
  spoken?: string;
  /** Before the words: the picture of what is on or off. With very little room it makes way for them. */
  lead?: ReactNode;
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

/**
 * A labelled on/off row (docs/02 `Switch`): the label and its note on the left, the switch
 * on the right, green when on. The whole row is one switch to a screen reader. The words turn it as
 * well: the switch alone is smaller than a thumb.
 */
export function Switch({ label, note, spoken, lead, value, onValueChange, disabled, testID }: SwitchProps) {
  const { colors, space } = useTheme();
  const tight = useTight();
  return (
    <View style={[styles.row, { gap: space.md }]}>
      <Pressable accessible={false} focusable={false} disabled={disabled} onPress={() => onValueChange(!value)} style={[styles.row, styles.fill, { gap: space.md }]}>
        {tight ? null : lead}
        <View style={[styles.fill, { gap: 2 }]}>
          <Text variant="painterStrong">{label}</Text>
          {note ? (
            <Text variant="small" tone="soft">
              {note}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <RNSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={spoken ?? label}
        accessibilityState={{ disabled: Boolean(disabled), checked: value }}
        accessibilityHint={(spoken ? [label, note].filter(Boolean).join(". ") : note) || undefined}
        trackColor={{ true: colors.success, false: colors.ruleStrong }}
        thumbColor={colors.ivory}
        // A switch that can't be moved yet is faded; what it is about stays readable.
        style={disabled && !value ? styles.off : undefined}
        {...{ activeThumbColor: colors.ivory }}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minHeight: 48 },
  fill: { flex: 1 },
  off: { opacity: 0.45 },
});
