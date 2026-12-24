import { Pressable, StyleSheet, View } from "react-native";

import { Icon, Text, type IconName } from "@/components/ui";
import { t } from "@/i18n";
import { addDays, formatDay } from "@/lib/dates";
import { minTouch, useTheme, type Hue } from "@/theme";

/** The day a register is for, with the day before and the day after a press away. Never a day still to come. */
export function DaySwitch({ day, today, onChange, hue }: { day: string; today: string; onChange: (day: string) => void; hue: Hue }) {
  const { hues, space } = useTheme();
  const h = hues[hue];
  const name = day === today ? t("work.team.today") : day === addDays(today, -1) ? t("work.team.yesterday") : null;
  return (
    <View style={[styles.row, { gap: space.sm }]}>
      <Step icon="chevron-left" label={t("work.team.prevDay")} onPress={() => onChange(addDays(day, -1))} hue={hue} testID="day-before" />
      <View style={styles.day} accessible accessibilityLiveRegion="polite" testID="day-shown">
        <Text variant="title3" align="center" color={h.blockOn}>
          {name ?? formatDay(day)}
        </Text>
        {name ? (
          <Text variant="small" align="center" color={h.blockSoft}>
            {formatDay(day)}
          </Text>
        ) : null}
      </View>
      <Step icon="chevron-right" label={t("work.team.nextDay")} onPress={() => onChange(addDays(day, 1))} disabled={day >= today} hue={hue} testID="day-after" />
    </View>
  );
}

function Step({ icon, label, onPress, disabled = false, hue, testID }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; hue: Hue; testID: string }) {
  const { hues } = useTheme();
  const h = hues[hue];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={4}
      style={({ pressed }) => [styles.step, { backgroundColor: h.blockGlass, opacity: disabled ? 0.35 : pressed ? 0.6 : 1 }]}
      testID={testID}
    >
      <Icon name={icon} size={28} color={h.blockOn} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  // The two lines' height, so the page doesn't jump when a day has only its date.
  day: { flex: 1, minHeight: 50, justifyContent: "center" },
  step: { width: minTouch, height: minTouch, borderRadius: minTouch / 2, alignItems: "center", justifyContent: "center" },
});
