import { StyleSheet, View } from "react-native";

import { Text, type TextTone } from "./Text";

/** A label and what it is, on one line: "Price agreed … ₹85,000". Read out as one. */
export function Fact({ label, value, strong = false, tone, testID }: { label: string; value: string; strong?: boolean; tone?: TextTone; testID?: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`} testID={testID}>
      <Text variant={strong ? "painterStrong" : "body"} tone={strong ? "default" : "soft"} style={styles.label}>
        {label}
      </Text>
      <Text variant={strong ? "title3" : "bodyStrong"} tone={tone ?? "default"} style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 34 },
  label: { flex: 1 },
  value: { textAlign: "right", flexShrink: 1, maxWidth: "62%" },
});
