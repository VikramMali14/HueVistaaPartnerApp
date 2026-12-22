import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/theme";

import { useReducedMotion } from "./use-reduced-motion";

/** How far along something is, from nothing (0) to all of it (1): points towards a voucher, a job's price collected. */
export function ProgressBar({
  value,
  color,
  track,
  height = 10,
  label,
}: {
  value: number;
  color?: string;
  track?: string;
  height?: number;
  /** Said by the screen reader. The words beside the bar say the same to everybody else. */
  label?: string;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const share = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  const grown = useSharedValue(reduced ? share : 0);
  useEffect(() => {
    grown.set(reduced ? share : withTiming(share, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [grown, reduced, share]);
  const fill = useAnimatedStyle(() => ({ width: `${grown.get() * 100}%` }));
  return (
    <View
      accessible={Boolean(label)}
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(share * 100) }}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: track ?? colors.surfaceSoft }]}
    >
      <Animated.View style={[styles.fill, { borderRadius: height / 2, backgroundColor: color ?? colors.accent }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  track: { overflow: "hidden", alignSelf: "stretch" },
  fill: { height: "100%" },
});
