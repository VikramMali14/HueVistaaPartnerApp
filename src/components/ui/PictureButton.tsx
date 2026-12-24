import { Children, createContext, useContext, type ReactNode } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";

import { hairline, useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Text } from "./Text";
import { useTight } from "./use-roomy";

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

/** Whether the buttons of a group stand under each other, each with the whole width. */
const Stacked = createContext(false);

/**
 * A big button that is a picture first and words under it, for two or three ways to do a thing set
 * side by side: a PDF or a typed code, the camera or a photo already on the phone.
 */
export function PictureButton({ icon, label, onPress, hue = "points", color, busy = false, disabled = false, testID }: PictureButtonProps) {
  const { colors, hues, radius } = useTheme();
  const h = hues[hue];
  const stacked = useContext(Stacked);
  // One word shrinks to its line; it is never broken into two.
  const oneWord = !label.includes(" ");
  return (
    <PressableScale
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || busy, busy }}
      style={[styles.box, stacked ? styles.wide : styles.abreast, { backgroundColor: h.wash, borderColor: colors.ruleAccent, borderRadius: radius.md, opacity: disabled ? 0.5 : 1 }]}
      testID={testID}
    >
      <View style={styles.picture}>{busy ? <ActivityIndicator color={h.ink} /> : <Icon name={icon} size={28} color={color ?? h.ink} />}</View>
      <Text variant="smallStrong" align={stacked ? "left" : "center"} numberOfLines={oneWord ? 1 : undefined} adjustsFontSizeToFit={oneWord} style={stacked ? styles.words : null}>
        {label}
      </Text>
    </PressableScale>
  );
}

/**
 * Two or three of them side by side, as wide as the page. A third of a small phone is too narrow for
 * some words of large text, which would break in two, so there three stand under each other.
 */
export function PictureButtons({ children }: { children: ReactNode }) {
  const { space } = useTheme();
  const stacked = useTight() && Children.toArray(children).length > 2;
  return (
    <Stacked.Provider value={stacked}>
      <View style={[stacked ? null : styles.row, { gap: space.sm }]}>{children}</View>
    </Stacked.Provider>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  box: { alignItems: "center", paddingVertical: 12, borderWidth: hairline },
  abreast: { flex: 1, minHeight: 92, justifyContent: "center", gap: 6, paddingHorizontal: 10 },
  wide: { minHeight: 56, flexDirection: "row", gap: 14, paddingHorizontal: 16 },
  words: { flexShrink: 1 },
  picture: { height: 30, justifyContent: "center" },
});
