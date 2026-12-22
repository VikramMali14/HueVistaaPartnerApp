import type { ReactNode } from "react";
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";

import { hairline, lift, useTheme } from "@/theme";

export interface CardProps {
  children: ReactNode;
  onPress?: () => void;
  /** Press and hold. Said to the screen reader as an action. */
  onLongPress?: () => void;
  accessibilityLabel?: string;
  /** What a press and hold does, for the screen reader. */
  accessibilityHint?: string;
  /** A royal edge, for the one card that matters most. */
  lit?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** A white panel, lifted a little off the page. On a dark page a hairline does the lifting. */
export function Card({ children, onPress, onLongPress, accessibilityLabel, accessibilityHint, lit = false, style, testID }: CardProps) {
  const { colors, radius, scheme, space } = useTheme();
  const base: ViewStyle = {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderColor: lit ? colors.accentSoft : colors.rule,
    padding: space.lg,
    boxShadow: scheme === "light" ? lift.card : undefined,
  };

  if (!onPress) return <View style={[styles.card, base, style]} testID={testID}>{children}</View>;

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityActions={onLongPress ? [{ name: "longpress" }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === "longpress" && onLongPress?.()}
      style={({ pressed }) => [styles.card, base, pressed && { backgroundColor: colors.surfaceSoft }, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: hairline, gap: 8 },
});
