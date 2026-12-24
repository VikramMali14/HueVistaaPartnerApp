import Svg, { Path } from "react-native-svg";

import { MARK_BOX, MARK_PATHS, viewBoxOf, type ArtRole } from "@/lib/brand-art";
import { light, useTheme, type Palette } from "@/theme";

/** The palette token that paints each of the artwork's roles. */
const FILL: Readonly<Record<ArtRole, keyof Palette>> = {
  sky: "mark",
  royal: "markDeep",
  navy: "markEdge",
  silver: "markSilver",
};

/**
 * The HueVistaa mark: an H with its left leg in sky and its right in royal, and a silver swoosh
 * sweeping up through it — the website's mark, from the same paths (`@/lib/brand-art`). It is wider
 * than tall, because the swoosh overhangs both legs: `height` sets the size, and the width follows.
 * `onWhite` keeps the logo's own colours where it sits on white, whatever the page behind it.
 */
export function BrandMark({ height = 28, onWhite = false }: { height?: number; onWhite?: boolean }) {
  const { colors: themed } = useTheme();
  const colors = onWhite ? light : themed;
  return (
    <Svg
      viewBox={viewBoxOf(MARK_BOX)}
      height={height}
      width={Math.round((height * MARK_BOX.width) / MARK_BOX.height)}
      accessibilityRole="image"
      accessibilityLabel="HueVistaa"
    >
      {MARK_PATHS.map((p, i) => (
        <Path key={i} fill={colors[FILL[p.role]]} d={p.d} />
      ))}
    </Svg>
  );
}
