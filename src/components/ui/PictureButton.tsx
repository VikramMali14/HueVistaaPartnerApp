import type { ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { hairline, useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";

export interface PictureButtonProps {
  icon: IconName;
  label: string;
  onPress: () => void;
  hue?: Hue;
  /** The picture's own colour, where it has one (a PDF is red everywhere). */
  color?: string;
  busy?: boolean;
  disabled?: boolean;
  testID?: string;
}

/**
 * A big button that is a picture first and words under it, for two or three ways to do a thing set
 * side by side: a PDF or a typed code, the camera or a photo already on the phone.
 */
export function PictureButton({ icon, label, onPress, hue = "points", color, busy = false, disabled = false, testID }: PictureButtonProps) {
  const { colors, hues, radius } = useTheme();
  const h = hues[hue];
  // One word shrinks to its line; it is never broken into two.
  const oneWord = !label.includes(" ");
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[styles.box, { backgroundColor: h.wash, borderColor: colors.ruleAccent, borderRadius: radius.md, opacity: disabled ? 0.5 : 1 }]}
      testID={testID}
    >
      <View style={styles.picture}>{busy ? <ActivityIndicator color={h.ink} /> : <Icon name={icon} size={28} color={color ?? h.ink} />}</View>
      <Text variant="smallStrong" align="center" numberOfLines={oneWord ? 1 : undefined} adjustsFontSizeToFit={oneWord}>
        {label}
      </Text>
    </PressableScale>
  );
}

/** Two or three of them side by side, as wide as the page. */
export function PictureButtons({ children }: { children: ReactNode }) {
  const { space } = useTheme();
  return <View style={[styles.row, { gap: space.sm }]}>{children}</View>;
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  box: { flex: 1, minHeight: 92, alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 12, borderWidth: hairline },
  picture: { height: 30, justifyContent: "center" },
});
