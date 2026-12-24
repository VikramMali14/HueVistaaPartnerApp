import { StyleSheet, View } from "react-native";

import { useTheme, type Hue } from "@/theme";

import type { IconName } from "./Icon";
import { IconTile } from "./IconTile";
import { Text } from "./Text";

export interface Step {
  icon: IconName;
  hue?: Hue;
  title: string;
  body?: string | null;
  /** Where it stands, when the steps are something that is happening: done, on now, or still to come. */
  state?: "done" | "now" | "later";
  testID?: string;
}

/**
 * Steps down a page, joined by a line: how points are made, what happens to a voucher. A picture for
 * each, so they can be followed without reading. A step that is done carries a tick.
 */
export function Steps({ steps }: { steps: readonly Step[] }) {
  const { colors, space } = useTheme();
  return (
    <View>
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const done = step.state === "done";
        const later = step.state === "later";
        return (
          <View key={step.title} style={[styles.step, { gap: space.md }]} accessible accessibilityLabel={step.body ? `${step.title}. ${step.body}` : step.title}>
            <View style={styles.rail}>
              <IconTile icon={done ? "check" : step.icon} hue={done ? "customers" : later ? "plain" : (step.hue ?? "points")} size={46} solid={!later} />
              {last ? null : <View style={[styles.line, { backgroundColor: done ? colors.success : colors.rule }]} />}
            </View>
            <View style={[styles.words, { paddingBottom: last ? 0 : space.lg, minHeight: 46 }]}>
              <Text variant="painterStrong" tone={later ? "soft" : "default"}>
                {step.title}
              </Text>
              {step.body ? (
                <Text variant="small" tone="soft" testID={step.testID}>
                  {step.body}
                </Text>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  step: { flexDirection: "row" },
  rail: { alignItems: "center" },
  line: { flex: 1, width: 3, borderRadius: 2, marginVertical: 5 },
  words: { flex: 1, gap: 2, justifyContent: "center" },
});
