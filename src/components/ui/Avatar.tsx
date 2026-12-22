import { StyleSheet, View } from "react-native";

import { fonts, useTheme, type Hue } from "@/theme";

import { Text } from "./Text";

/** "Priya Sharma" → "PS". */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

/** A person's initials in a circle, in the colour of the part of the app they are in. */
export function Avatar({ name, size = 44, hue = "points", solid = false }: { name: string | null | undefined; size?: number; hue?: Hue; solid?: boolean }) {
  const { hues } = useTheme();
  const h = hues[hue];
  return (
    <View
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: solid ? h.solid : h.wash }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text allowFontScaling={false} color={solid ? h.on : h.ink} style={{ fontFamily: fonts.bold, fontSize: size * 0.36, lineHeight: size * 0.54, letterSpacing: 0 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: "center", justifyContent: "center" },
});
