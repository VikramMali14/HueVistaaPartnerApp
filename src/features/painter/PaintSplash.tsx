import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { Coin, useReducedMotion } from "@/components/ui";

/** Each drop: which way it flies (degrees, 0 is up), how far, how big, its colour. */
const DROPS = [
  { turn: -78, far: 108, size: 20, fill: "#f2598d" },
  { turn: -52, far: 122, size: 12, fill: "#1d3bd1" },
  { turn: -30, far: 106, size: 24, fill: "#22b6a6" },
  { turn: -6, far: 126, size: 14, fill: "#fb8049" },
  { turn: 16, far: 104, size: 18, fill: "#ffffff" },
  { turn: 38, far: 124, size: 22, fill: "#5873f6" },
  { turn: 62, far: 108, size: 13, fill: "#35b870" },
  { turn: 84, far: 120, size: 19, fill: "#9166f3" },
  { turn: 112, far: 100, size: 12, fill: "#c92768" },
  { turn: -106, far: 102, size: 14, fill: "#0aa5f3" },
] as const;

const COIN = 118;
const WIDTH = 270;
/** How tall it is at full size, for a page that has to fit it in. */
export const SPLASH_HEIGHT = 250;

/**
 * Points landing: the coin, and paint thrown out from behind it in every colour of the shade card.
 * Under Reduce motion the paint is simply there. `scale` draws the whole of it smaller, for a short
 * phone.
 */
export function PaintSplash({ scale = 1 }: { scale?: number }) {
  const reduced = useReducedMotion();
  const out = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    out.set(reduced ? 1 : withTiming(1, { duration: 620, easing: Easing.out(Easing.back(1.6)) }));
  }, [out, reduced]);
  const coin = useAnimatedStyle(() => ({ transform: [{ scale: 0.5 + out.get() * 0.5 }] }));
  return (
    <View
      style={[styles.box, { width: WIDTH * scale, height: SPLASH_HEIGHT * scale }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      testID="splash"
    >
      {DROPS.map((d) => (
        <Drop key={d.turn} drop={d} out={out} scale={scale} />
      ))}
      <Animated.View style={coin}>
        <Coin size={Math.round(COIN * scale)} />
      </Animated.View>
    </View>
  );
}

function Drop({ drop, out, scale }: { drop: (typeof DROPS)[number]; out: { get: () => number }; scale: number }) {
  const angle = (drop.turn * Math.PI) / 180;
  const x = Math.sin(angle) * drop.far * scale;
  const y = -Math.cos(angle) * drop.far * scale;
  const size = drop.size * scale;
  const fly = useAnimatedStyle(() => {
    const p = out.get();
    return { transform: [{ translateX: x * p }, { translateY: y * p }, { scale: p }] };
  });
  return <Animated.View style={[styles.drop, { width: size, height: size, borderRadius: size / 2, backgroundColor: drop.fill }, fly]} />;
}

const styles = StyleSheet.create({
  box: { alignItems: "center", justifyContent: "center" },
  drop: { position: "absolute" },
});
