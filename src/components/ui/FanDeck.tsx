import { View } from "react-native";
import Svg, { Circle, G, Rect } from "react-native-svg";

/** A paint maker's strips, each four shades of one colour from the pin outwards. */
const STRIPS = [
  ["#ffdbe7", "#ff93b6", "#f2598d", "#c92768"],
  ["#ffe2d2", "#ffb08a", "#fb8049", "#d8560f"],
  ["#fff1c7", "#ffd96d", "#ffb81c", "#e28f00"],
  ["#eaf6cd", "#c4e47d", "#90c945", "#5f9d21"],
  ["#cdf3dc", "#7edaa6", "#35b870", "#158247"],
  ["#c8f3ed", "#71d8cc", "#22b6a6", "#0a8275"],
  ["#d0efff", "#81cffb", "#0aa5f3", "#0679bf"],
  ["#dee4ff", "#98abff", "#5873f6", "#2c48dd"],
  ["#ebe1ff", "#c0a4ff", "#9166f3", "#6737d6"],
] as const;

/** One strip, standing up from the pin: how long, and how wide. */
const LONG = 214;
const WIDE = 50;

/**
 * How the deck is opened. `half`: a half circle with the pin at the middle of its foot, as wide as two
 * strips — a page's own picture. `corner`: a quarter of it, up and to the left, to be tucked into the
 * bottom right of a block with the pin out of sight.
 */
const SPREAD = {
  half: { width: 476, height: 262, pin: { x: 238, y: 238 }, first: -78, step: 19.5 },
  corner: { width: 250, height: 262, pin: { x: 226, y: 238 }, first: -88, step: 11 },
} as const;

/**
 * A painter's shade card, fanned open: the picture this app goes by. It is the tool a painter opens
 * with every customer, and the one thing HueVistaa is about — colour.
 */
export function FanDeck({ width = 220, spread = "half" }: { width?: number; spread?: keyof typeof SPREAD }) {
  const s = SPREAD[spread];
  const height = (width * s.height) / s.width;
  return (
    <View style={{ width, height }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width={width} height={height} viewBox={`0 0 ${s.width} ${s.height}`}>
        {STRIPS.map((shades, i) => (
          // Drawn standing up from the pin, then swung into place.
          <G key={i} transform={`rotate(${s.first + i * s.step} ${s.pin.x} ${s.pin.y})`}>
            <Rect x={s.pin.x - WIDE / 2} y={s.pin.y - LONG} width={WIDE} height={LONG + 20} rx={9} fill="#ffffff" />
            {shades.map((shade, j) => {
              const each = (LONG - 34) / shades.length;
              return <Rect key={shade} x={s.pin.x - WIDE / 2 + 3} y={s.pin.y - 34 - (j + 1) * each + 3} width={WIDE - 6} height={each - 3} rx={j === shades.length - 1 ? 6 : 2} fill={shade} />;
            })}
          </G>
        ))}
        <Circle cx={s.pin.x} cy={s.pin.y - 6} r={9} fill="#dfe5f2" stroke="#9aa6c4" strokeWidth={2.5} />
      </Svg>
    </View>
  );
}
