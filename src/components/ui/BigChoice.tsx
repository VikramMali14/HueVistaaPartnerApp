import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { useTheme, type Palette } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type BigChoiceTone = "success" | "sun" | "danger" | "accent";

const LOOK: Record<BigChoiceTone, { fill: keyof Palette; on: keyof Palette; wash: keyof Palette; ink: keyof Palette }> = {
  success: { fill: "success", on: "ivory", wash: "successWash", ink: "successText" },
  sun: { fill: "sun", on: "sunOn", wash: "warningWash", ink: "sunText" },
  danger: { fill: "danger", on: "ivory", wash: "dangerWash", ink: "dangerText" },
  accent: { fill: "accent", on: "accentOn", wash: "accentWash", ink: "accentText" },
};

export interface BigChoiceProps {
  icon: IconName;
  label: string;
  tone: BigChoiceTone;
  /** The one chosen. An answer that is given once and done with (`role="button"`) never is. */
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
  /** Its answer is being sent: a spinner in the picture's place. */
  busy?: boolean;
  role?: "radio" | "button";
  /** Said by the screen reader, when the label alone doesn't say whose it is. */
  spoken?: string;
  testID?: string;
}

/**
 * One of two or three choices side by side, each a big picture with its word and its own colour:
 * came in green, didn't in red. Washed out until it is the one chosen, so it can be pressed by
 * somebody who may not read the word.
 */
export function BigChoice({ icon, label, tone, selected = false, onPress, disabled = false, busy = false, role = "radio", spoken, testID }: BigChoiceProps) {
  const { colors, radius } = useTheme();
  const look = LOOK[tone];
  const ink = colors[selected ? look.on : look.ink];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole={role}
      accessibilityLabel={spoken ?? label}
      accessibilityState={role === "radio" ? { checked: selected, disabled, busy } : { disabled, busy }}
      style={({ pressed }) => [styles.box, { borderRadius: radius.sm, backgroundColor: colors[selected ? look.fill : look.wash], opacity: pressed ? 0.6 : 1 }]}
      testID={testID}
    >
      <View style={styles.picture}>{busy ? <ActivityIndicator size="small" color={ink} /> : <Icon name={icon} size={26} color={ink} />}</View>
      <Text variant="smallStrong" align="center" color={ink} maxFontSizeMultiplier={1.4} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, minHeight: 68, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 6, paddingVertical: 8 },
  picture: { height: 28, justifyContent: "center" },
});
