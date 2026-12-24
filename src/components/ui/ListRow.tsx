import { Children, Fragment, type ReactNode } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { hairline, lift, useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { IconTile } from "./IconTile";
import { Text, type TextTone } from "./Text";
import { useRoomy, useTight } from "./use-roomy";

/** A value longer than an amount or a word: "₹800 advance to work off". */
const LONG_VALUE = 12;

export interface ListRowProps {
  title: string;
  /** A second line under the title. */
  detail?: string;
  /** On the right, before the chevron: "Verified", "English", "₹1,500". A long one, with little room, goes under the words. */
  value?: string;
  /** The value's colour. One with a colour is set heavier: an amount, a state worth seeing. */
  valueTone?: TextTone;
  /** On the right, under the value: a status pill. With both, and little room, the two go under the words. */
  tag?: ReactNode;
  icon?: IconName;
  /** The colour of the part of the app the row is about. */
  hue?: Hue;
  /** In place of the icon: a face, a coin. */
  lead?: ReactNode;
  onPress?: () => void;
  /** Press and hold (a hidden extra, like Settings' version opening the live-colour check). */
  onLongPress?: () => void;
  /** `danger` for a destructive row — Delete account, Sign out. */
  tone?: "default" | "danger";
  /** Working on it: a spinner in place of the chevron, and presses ignored. */
  busy?: boolean;
  /** What a screen reader says for a row that is pressed. The title and the value without it. */
  spoken?: string;
  testID?: string;
}

/** One row of a grouped list: a picture, a title (and detail), a value, a chevron. */
export function ListRow({ title, detail, value, valueTone, tag, icon, hue = "plain", lead, onPress, onLongPress, tone = "default", busy = false, spoken, testID }: ListRowProps) {
  const { colors, radius, space } = useTheme();
  const danger = tone === "danger";
  const roomy = useRoomy();
  // With very little room everything does; with a little less than most, two things, or a long one.
  const under = useTight() || (!roomy && Boolean(value && (tag || value.length > LONG_VALUE)));
  const side =
    value || tag ? (
      <View style={under ? styles.under : styles.side}>
        {value ? (
          <Text variant={valueTone ? "bodyStrong" : "small"} tone={valueTone ?? "mute"} numberOfLines={2} style={under ? undefined : styles.value}>
            {value}
          </Text>
        ) : null}
        {tag}
      </View>
    ) : null;
  const body = (
    <>
      {lead ??
        (icon ? (
          danger ? (
            <View style={[styles.dangerTile, { backgroundColor: colors.dangerWash, borderRadius: radius.sm }]}>
              <Icon name={icon} size={21} color={colors.dangerText} />
            </View>
          ) : (
            <IconTile icon={icon} hue={hue} size={40} />
          )
        ) : null)}
      <View style={styles.text}>
        <Text variant="bodyStrong" tone={danger ? "danger" : "default"}>
          {title}
        </Text>
        {detail ? (
          <Text variant="small" tone="mute">
            {detail}
          </Text>
        ) : null}
        {under ? side : null}
      </View>
      {under ? null : side}
      {busy ? (
        <ActivityIndicator size="small" color={colors.fgMute} />
      ) : onPress ? (
        <Icon name="chevron-right" size={22} color={colors.fgMute} />
      ) : null}
    </>
  );

  if (!onPress) {
    return (
      <View testID={testID} style={[styles.row, { paddingHorizontal: space.md, gap: space.sm }]}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={busy ? { busy: true, disabled: true } : undefined}
      accessibilityLabel={spoken ?? (value ? `${title}, ${value}` : title)}
      style={({ pressed }) => [
        styles.row,
        { paddingHorizontal: space.md, gap: space.sm, backgroundColor: pressed ? colors.surfaceSoft : "transparent" },
      ]}
    >
      {body}
    </Pressable>
  );
}

/** Rows on one panel, split by hairlines, with an optional heading above. */
export function ListGroup({ title, children }: { title?: string; children: ReactNode }) {
  const { colors, radius, scheme, space } = useTheme();
  const rows = Children.toArray(children).filter(Boolean);
  return (
    <View style={{ gap: space.xs }}>
      {title ? (
        <Text variant="title3" accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {/* The lift is on a view of its own: the panel clips its rows, and would clip its shadow too. */}
      <View style={{ borderRadius: radius.md, boxShadow: scheme === "light" ? lift.card : undefined }}>
        <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.rule, borderRadius: radius.md }]}>
          {rows.map((row, i) => (
            <Fragment key={i}>
              {i > 0 ? <View style={[styles.rule, { backgroundColor: colors.rule, marginLeft: space.md }]} /> : null}
              {row}
            </Fragment>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 64, flexDirection: "row", alignItems: "center", paddingVertical: 11 },
  dangerTile: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 1 },
  side: { maxWidth: "50%", alignItems: "flex-end", gap: 3 },
  value: { textAlign: "right" },
  under: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 10, rowGap: 4, marginTop: 4 },
  group: { borderWidth: hairline, overflow: "hidden" },
  rule: { height: hairline },
});
