import { StyleSheet, View } from "react-native";

import { Coin, CountUp, Skeleton, Text } from "@/components/ui";
import { useTheme, type Hue } from "@/theme";

/**
 * The painter's points, large, on a coloured block: the gold coin, the figure counting up as it
 * grows, and a line under it. Never a ₹ figure: points aren't money.
 */
export function PointsFigure({ label, value, note, hue = "points", testID }: { label: string; value: number; note?: string | null; hue?: Hue; testID?: string }) {
  const { hues } = useTheme();
  const h = hues[hue];
  return (
    <View style={styles.wrap} testID={testID}>
      <Text variant="label" color={h.blockSoft}>
        {label}
      </Text>
      <View style={styles.row}>
        <Coin size={44} />
        <CountUp value={value} variant="figure" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit style={styles.figure} />
      </View>
      {note ? (
        <Text variant="small" color={h.blockSoft}>
          {note}
        </Text>
      ) : null}
    </View>
  );
}

/** The same while the points are on their way. */
export function PointsFigureLoading({ hue = "points", testID }: { hue?: Hue; testID?: string }) {
  const { hues } = useTheme();
  const on = { backgroundColor: hues[hue].blockGlass };
  return (
    <View style={styles.loading} testID={testID}>
      <Skeleton width="32%" height={14} style={on} />
      <Skeleton width="52%" height={46} style={on} />
      <Skeleton width="64%" height={14} style={on} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: 11 },
  figure: { flexShrink: 1, fontVariant: ["tabular-nums"] },
  loading: { gap: 10 },
});
