import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";

import { Icon, PressableScale, Text, type IconName } from "@/components/ui";
import { lift, useTheme, type Hue } from "@/theme";

/**
 * One of the painter's books on Home, in its own colour: attendance, estimates, sites, shops. The
 * line under the name says how it stands now, and a marigold count says something there is waiting.
 */
export function WorkTile({ hue, icon, title, line, count, onPress, testID }: { hue: Hue; icon: IconName; title: string; line: string; count?: number; onPress: () => void; testID?: string }) {
  const { colors, hues, radius, scheme, space } = useTheme();
  const h = hues[hue];
  const [, mid, light] = h.block;
  return (
    <PressableScale
      onPress={onPress}
      pressedScale={0.96}
      accessibilityLabel={`${title}. ${line}`}
      style={[styles.tile, { borderRadius: radius.md, boxShadow: scheme === "light" ? lift.card : undefined }]}
      testID={testID}
    >
      <LinearGradient colors={[light, mid]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.fill, { borderRadius: radius.md, padding: space.md }]}>
        <View style={styles.ghost} pointerEvents="none">
          <Icon name={icon} size={92} color={h.blockGlass} />
        </View>
        <View style={[styles.picture, { backgroundColor: h.blockGlass, borderRadius: radius.sm }]}>
          <Icon name={icon} size={27} color={h.blockOn} />
        </View>
        {count ? (
          <View style={[styles.count, { backgroundColor: colors.sun }]}>
            <Text variant="smallStrong" color={colors.sunOn} maxFontSizeMultiplier={1.2}>
              {count > 99 ? "99+" : String(count)}
            </Text>
          </View>
        ) : null}
        <View style={styles.words}>
          <Text variant="painterStrong" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit>
            {title}
          </Text>
          <Text variant="small" color={h.blockSoft} numberOfLines={4}>
            {line}
          </Text>
        </View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1 },
  fill: { flex: 1, minHeight: 142, overflow: "hidden", gap: 10 },
  ghost: { position: "absolute", right: -22, bottom: -20 },
  picture: { width: 46, height: 46, alignItems: "center", justifyContent: "center" },
  count: { position: "absolute", top: 12, right: 12, minWidth: 28, height: 28, borderRadius: 14, paddingHorizontal: 7, alignItems: "center", justifyContent: "center" },
  // From the top, so the names of two side by side are level when only one has a second line.
  words: { gap: 1 },
});
