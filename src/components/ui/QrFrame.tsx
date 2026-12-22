import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { useTheme } from "@/theme";

import { useReducedMotion } from "./use-reduced-motion";

/**
 * The scanner's viewfinder: four marigold corners marking where the QR goes, over the camera, and a
 * line that sweeps between them while it looks. Drawn, not pressed — it lets touches through to the
 * camera, and is hidden from a screen reader (the screen says what to do in words). `dim` while a
 * read is being handled, so it is plain nothing more is being looked for.
 */
export function QrFrame({ dim = false, size = 240 }: { dim?: boolean; size?: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const sweep = useSharedValue(0);
  const still = reduced || dim;
  useEffect(() => {
    sweep.set(0);
    if (!still) sweep.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [still, sweep]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: 14 + sweep.get() * (size - 31) }] }));
  const corner = { borderColor: colors.sun, width: size * 0.2, height: size * 0.2 };
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.frame, { width: size, height: size, opacity: dim ? 0.3 : 1 }]}
      testID="qr-frame"
    >
      <View style={[styles.corner, corner, styles.topLeft]} />
      <View style={[styles.corner, corner, styles.topRight]} />
      <View style={[styles.corner, corner, styles.bottomLeft]} />
      <View style={[styles.corner, corner, styles.bottomRight]} />
      {still ? null : <Animated.View style={[styles.line, { backgroundColor: colors.sun, boxShadow: `0px 0px 14px ${colors.sun}` }, line]} />}
    </View>
  );
}

const W = 6;
const R = 26;
const styles = StyleSheet.create({
  frame: { alignSelf: "center" },
  corner: { position: "absolute" },
  topLeft: { top: 0, left: 0, borderTopWidth: W, borderLeftWidth: W, borderTopLeftRadius: R },
  topRight: { top: 0, right: 0, borderTopWidth: W, borderRightWidth: W, borderTopRightRadius: R },
  bottomLeft: { bottom: 0, left: 0, borderBottomWidth: W, borderLeftWidth: W, borderBottomLeftRadius: R },
  bottomRight: { bottom: 0, right: 0, borderBottomWidth: W, borderRightWidth: W, borderBottomRightRadius: R },
  line: { position: "absolute", top: 0, left: 22, right: 22, height: 3, borderRadius: 2 },
});
