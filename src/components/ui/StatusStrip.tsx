import { LinearGradient } from "expo-linear-gradient";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

/**
 * Behind the phone's clock and battery, on a page that starts with a block of colour: the top of that
 * same block, held still. The page scrolls away under it; without it the page's words would run
 * through the clock, white on white. At rest it can't be told from the block, being drawn as tall
 * (`block`) and cut off at the status bar.
 */
export function StatusStrip({ colors, block }: { colors: readonly [string, string, ...string[]]; block: number }) {
  const { top } = useSafeAreaInsets();
  if (!top || !block) return null;
  return (
    <View style={[styles.strip, { height: top }]} pointerEvents="none" testID="status-strip">
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: block }} />
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
});
