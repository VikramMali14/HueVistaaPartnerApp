import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { lift, useTheme } from "@/theme";

/**
 * A voucher, drawn as one: a stub torn off a card, with a bite out of the edge at each end of the
 * dotted line. The stub carries what it is worth.
 */
export function Ticket({ stub, stubWidth = 118, faded = false, ground, children }: {
  stub: ReactNode;
  stubWidth?: number;
  /** Not to be had yet: the stub is quiet. */
  faded?: boolean;
  /** What the ticket lies on, showing through the bites. The page, unless it lies on something else. */
  ground?: string;
  children: ReactNode;
}) {
  const { colors, hues, radius, scheme } = useTheme();
  const hole = ground ?? colors.bg;
  return (
    <View style={{ borderRadius: radius.md, boxShadow: scheme === "light" ? lift.card : undefined }}>
      <View style={[styles.ticket, { backgroundColor: colors.surface, borderRadius: radius.md }]}>
        <View style={[styles.stub, { width: stubWidth, backgroundColor: faded ? hues.rewards.wash : hues.rewards.solid }]}>{stub}</View>
        <View style={styles.tear} pointerEvents="none">
          <View style={[styles.dots, { borderColor: faded ? colors.ruleStrong : colors.surface }]} />
          <View style={[styles.hole, styles.holeTop, { backgroundColor: hole }]} />
          <View style={[styles.hole, styles.holeBottom, { backgroundColor: hole }]} />
        </View>
        <View style={styles.body}>{children}</View>
      </View>
    </View>
  );
}

const HOLE = 20;
const styles = StyleSheet.create({
  ticket: { flexDirection: "row", overflow: "hidden", minHeight: 124 },
  stub: { alignItems: "center", justifyContent: "center", paddingVertical: 16, paddingHorizontal: 8, gap: 2 },
  // Laid over the join, so the bites take from both sides of it.
  tear: { width: 0, alignItems: "center", zIndex: 1 },
  dots: { position: "absolute", top: HOLE / 2 + 5, bottom: HOLE / 2 + 5, width: 0, borderLeftWidth: 2.5, borderStyle: "dashed" },
  hole: { position: "absolute", width: HOLE, height: HOLE, borderRadius: HOLE / 2, left: -HOLE / 2 },
  holeTop: { top: -HOLE / 2 },
  holeBottom: { bottom: -HOLE / 2 },
  body: { flex: 1, paddingVertical: 16, paddingLeft: 20, paddingRight: 16, gap: 8, justifyContent: "center" },
});
