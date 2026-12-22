import { View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { useTheme } from "@/theme";

/** A QR's dark squares on a 9 by 9 grid, inside its three corner marks: enough to be known for one. */
const DOTS = [
  [4, 0], [4, 1], [5, 2], [4, 3], [0, 4], [2, 4], [3, 4], [5, 4], [7, 4], [8, 5], [4, 5], [6, 5], [5, 6], [7, 6], [4, 7], [8, 7], [6, 7], [5, 8], [7, 8],
] as const;

/**
 * The last page of a finished colour board, drawn: the room, the colours chosen for it, and the QR
 * ringed in marigold — with the code printed under it. It shows where to point the camera without a
 * word being read.
 */
export function BoardPicture({ width = 190, point = "qr" }: { width?: number; /** What is ringed: the QR, or the code under it. */ point?: "qr" | "code" }) {
  const { colors } = useTheme();
  const cell = 5.4;
  const qr = { x: 128, y: 164 };
  const mark = (x: number, y: number) => (
    <G key={`${x}-${y}`}>
      <Rect x={qr.x + x * cell} y={qr.y + y * cell} width={cell * 3} height={cell * 3} rx={2} fill="#0b1437" />
      <Rect x={qr.x + (x + 0.7) * cell} y={qr.y + (y + 0.7) * cell} width={cell * 1.6} height={cell * 1.6} rx={1} fill="#ffffff" />
      <Rect x={qr.x + (x + 1.1) * cell} y={qr.y + (y + 1.1) * cell} width={cell * 0.8} height={cell * 0.8} fill="#0b1437" />
    </G>
  );
  return (
    <View style={{ width, height: (width * 250) / 210 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width={width} height={(width * 250) / 210} viewBox="0 0 210 250">
        {/* The pages under it */}
        <Rect x={16} y={12} width={184} height={230} rx={10} fill="#c9d3ec" transform="rotate(3 108 127)" />
        <Rect x={12} y={8} width={184} height={234} rx={10} fill="#ffffff" stroke="#d5dcee" strokeWidth={1.5} />
        {/* The room */}
        <Rect x={24} y={20} width={160} height={86} rx={6} fill="#7ec3e8" />
        <Rect x={24} y={86} width={160} height={20} rx={3} fill="#d9b48b" />
        <Rect x={38} y={32} width={34} height={34} rx={2} fill="#ffffff" />
        <Rect x={41} y={35} width={28} height={28} fill="#d8f0ff" />
        <Path d="M55 35v28M41 49h28" stroke="#ffffff" strokeWidth={2.5} />
        <Rect x={92} y={62} width={72} height={26} rx={8} fill="#1f4fdc" />
        <Rect x={86} y={74} width={84} height={18} rx={7} fill="#2b61f0" />
        <Rect x={93} y={91} width={5} height={7} fill="#5b3b1d" />
        <Rect x={158} y={91} width={5} height={7} fill="#5b3b1d" />
        {/* The colours chosen */}
        {["#7ec3e8", "#ffb81c", "#35b870", "#f2598d"].map((shade, i) => (
          <Rect key={shade} x={24 + i * 26} y={118} width={21} height={28} rx={4} fill={shade} />
        ))}
        <Rect x={24} y={166} width={80} height={6} rx={3} fill="#dbe2f2" />
        <Rect x={24} y={180} width={62} height={6} rx={3} fill="#dbe2f2" />
        <Rect x={24} y={194} width={72} height={6} rx={3} fill="#dbe2f2" />
        {/* The QR, and the code under it */}
        {[mark(0, 0), mark(6, 0), mark(0, 6)]}
        {DOTS.map(([x, y]) => (
          <Rect key={`${x}.${y}`} x={qr.x + x * cell} y={qr.y + y * cell} width={cell} height={cell} fill="#0b1437" />
        ))}
        <Rect x={qr.x - 1} y={qr.y + 9 * cell + 7} width={9 * cell + 2} height={6} rx={3} fill="#5a6585" />
        {point === "qr" ? (
          <Rect x={qr.x - 10} y={qr.y - 10} width={9 * cell + 20} height={9 * cell + 20} rx={10} fill="none" stroke={colors.sun} strokeWidth={5} />
        ) : (
          <Rect x={qr.x - 11} y={qr.y + 9 * cell} width={9 * cell + 22} height={20} rx={10} fill="none" stroke={colors.sun} strokeWidth={5} />
        )}
        <Circle cx={qr.x + 9 * cell + 9} cy={point === "qr" ? qr.y - 9 : qr.y + 9 * cell + 1} r={9} fill={colors.sun} />
        <Path d={`M${qr.x + 9 * cell + 5} ${(point === "qr" ? qr.y - 9 : qr.y + 9 * cell + 1) + 0.5}l3 3 5.5-6`} stroke="#0b1437" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </Svg>
    </View>
  );
}
