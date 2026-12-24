import { StyleSheet, View } from "react-native";

import { useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";

/**
 * A picture on a rounded square in the colour of the part of the app it belongs to. `solid` is the
 * full colour, for the thing itself (a tile on Home); without it, the washed-out one, for a line
 * about it.
 */
export function IconTile({ icon, hue = "plain", size = 44, solid = false }: { icon: IconName; hue?: Hue; size?: number; solid?: boolean }) {
  const { hues } = useTheme();
  const h = hues[hue];
  return (
    <View
      style={[styles.tile, { width: size, height: size, borderRadius: Math.round(size * 0.32), backgroundColor: solid ? h.solid : h.wash }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon name={icon} size={Math.round(size * 0.54)} color={solid ? h.on : h.ink} />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { alignItems: "center", justifyContent: "center" },
});
