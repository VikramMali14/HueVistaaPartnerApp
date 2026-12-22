import { StyleSheet, View } from "react-native";

import type { DayStatus } from "@/api/endpoints/work";
import { BigChoice, Icon, Text, type BigChoiceTone, type IconName } from "@/components/ui";
import { useTheme, type Hue } from "@/theme";

import { dayStatus } from "./words";

/** The marks a day takes from the phone; leave, a week off and a holiday are set on the website. */
export const MARKS = ["PRESENT", "HALF_DAY", "ABSENT"] as const satisfies readonly DayStatus[];
export type Mark = (typeof MARKS)[number];

const LOOK: Record<Mark, { icon: IconName; tone: BigChoiceTone }> = {
  PRESENT: { icon: "present", tone: "success" },
  HALF_DAY: { icon: "half", tone: "sun" },
  ABSENT: { icon: "absent", tone: "danger" },
};

/** One person's day: ✓ in green, ½ in yellow, ✗ in red, as the painter website has them. One press marks it. */
export function MarkButtons({ name, memberId, value, disabled, onMark }: { name: string; memberId: string; value: DayStatus | null; disabled: boolean; onMark: (status: Mark) => void }) {
  const { space } = useTheme();
  return (
    <View style={[styles.row, { gap: space.xs }]} accessibilityRole="radiogroup">
      {MARKS.map((status) => (
        <BigChoice
          key={status}
          {...LOOK[status]}
          label={dayStatus(status)}
          spoken={`${name}, ${dayStatus(status)}`}
          selected={value === status}
          disabled={disabled}
          onPress={() => onMark(status)}
          testID={`mark-${memberId}-${status}`}
        />
      ))}
    </View>
  );
}

/** The day in three numbers, on the page's coloured block. */
export function MarkCounts({ counts, hue }: { counts: Record<Mark, number>; hue: Hue }) {
  const { hues, radius, space } = useTheme();
  const h = hues[hue];
  return (
    <View style={[styles.row, { gap: space.xs }]} testID="team-counts">
      {MARKS.map((status) => (
        <View key={status} accessible accessibilityLabel={`${dayStatus(status)}: ${counts[status]}`} style={[styles.count, { backgroundColor: h.blockGlass, borderRadius: radius.sm }]}>
          <View style={styles.number}>
            <Icon name={LOOK[status].icon} size={19} color={h.blockOn} />
            <Text variant="title1" color={h.blockOn}>
              {counts[status]}
            </Text>
          </View>
          <Text variant="small" align="center" color={h.blockSoft} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {dayStatus(status)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  count: { flex: 1, alignItems: "center", paddingVertical: 8, paddingHorizontal: 6 },
  number: { flexDirection: "row", alignItems: "center", gap: 7 },
});
