import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useRef, useState, type ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { hairline, scanRise, useTheme, type Hue } from "@/theme";

import { BackButton } from "./BackButton";
import { Icon, type IconName } from "./Icon";
import { KeyboardRoom } from "./KeyboardRoom";
import { ReplyPage, useReplies } from "./Reply";
import { SignalBar, useSignal } from "./SignalBar";
import { StatusStrip } from "./StatusStrip";
import { Text } from "./Text";
import { useReducedMotion } from "./use-reduced-motion";

export interface ColourScreenProps {
  /** The part of the app this page belongs to: its block is that colour. */
  hue: Hue;
  title: string;
  /** A small line over the title. */
  eyebrow?: string | null;
  /** A line under it. */
  lede?: string | null;
  /** A pushed page: the back arrow, and where it goes when there is no history. Leave out on a tab. */
  back?: Href;
  /** Before the title: whose page it is. */
  lead?: ReactNode;
  /** One control at the top right. */
  right?: ReactNode;
  /** The part's picture, large and faint in the block's corner. */
  ghost?: IconName;
  /** A drawing of its own in the block, in place of `ghost`. */
  art?: ReactNode;
  /** In the block, under the title: the one figure this page is about. */
  head?: ReactNode;
  /** The first thing on the page, laid half over the block's foot. */
  overlap?: ReactNode;
  children?: ReactNode;
  /** Pinned to the bottom — the main action. Not on a tab: the bar and its round button are there. */
  footer?: ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/** How far the page comes up over the foot of the block, with its corners rounded. */
const LAP = 28;
/** How much further `overlap` comes up over it. */
const LAID = 52;

/**
 * A page of one part of the app: a deep block of that part's colour at the top — behind the phone's
 * own status bar — with the title and the figure that matters, and the rest on the page under it.
 * Attendance is teal and estimates are violet everywhere, so somebody who reads slowly still knows
 * where they are.
 */
export function ColourScreen({
  hue,
  title,
  eyebrow,
  lede,
  back,
  lead,
  right,
  ghost,
  art,
  head,
  overlap,
  children,
  footer,
  onRefresh,
  refreshing = false,
  contentStyle,
  testID,
}: ColourScreenProps) {
  const { colors, hues, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // A tab stays mounted behind the others: only the page being looked at says how the status bar is drawn.
  const focused = useIsFocused();
  const h = hues[hue];
  const tab = back === undefined;
  const signal = useSignal();
  // The bar about the connection, when there is one, is what runs up behind the status bar.
  const under = signal ? 0 : insets.top;
  const [block, setBlock] = useState(0);
  const page = useRef<ScrollView>(null);
  const foot = tab || footer ? 0 : insets.bottom;
  const replies = useReplies(page, { top: under, bottom: tab ? scanRise : foot });

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]} testID={testID}>
      {focused ? <StatusBar style={signal || h.blockOn === "#ffffff" ? "light" : "dark"} /> : null}
      <KeyboardRoom style={styles.fill}>
        {signal ? <SignalBar signal={signal} under={insets.top} /> : null}
        <ScrollView
          ref={page}
          style={styles.fill}
          contentContainerStyle={[styles.scroll, { paddingBottom: foot + space.xl }]}
          keyboardShouldPersistTaps="handled"
          onLayout={replies.look}
          onContentSizeChange={replies.look}
          onScrollBeginDrag={replies.forget}
          refreshControl={
            onRefresh ? (
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={h.blockOn} colors={[colors.accent]} progressViewOffset={under} />
            ) : undefined
          }
        >
          {/* Pulled down on an iPhone, the page shows what is above the block: more of the block. */}
          <View style={[styles.above, { backgroundColor: h.block[0] }]} />
          <LinearGradient
            colors={h.block}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            onLayout={(e) => setBlock(e.nativeEvent.layout.height)}
            style={{ paddingTop: under + (tab || signal ? space.sm : 0), paddingHorizontal: space.gutter, paddingBottom: LAP + (overlap ? LAID + space.md : space.lg), overflow: "hidden" }}
          >
            {art ? (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                {art}
              </View>
            ) : ghost ? (
              <View style={[styles.ghost, { top: under + (tab ? 6 : 24) }]} pointerEvents="none">
                <Icon name={ghost} size={132} color={h.blockGlass} />
              </View>
            ) : null}
            {back !== undefined ? (
              <View style={styles.bar}>
                <BackButton fallback={back} onHue={hue} />
                {right}
              </View>
            ) : null}
            <View style={[styles.titleRow, { marginTop: tab ? space.xxs : space.sm }]}>
              {lead}
              <View style={styles.title}>
                {eyebrow ? (
                  <Text variant="label" color={h.blockSoft}>
                    {eyebrow}
                  </Text>
                ) : null}
                <Text variant="title1" color={h.blockOn} accessibilityRole="header">
                  {title}
                </Text>
                {lede ? (
                  <Text variant="body" color={h.blockSoft}>
                    {lede}
                  </Text>
                ) : null}
              </View>
              {tab ? right : null}
            </View>
            {head ? <View style={{ marginTop: space.md }}>{head}</View> : null}
          </LinearGradient>
          <View
            style={[
              styles.page,
              { backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: space.gutter, paddingTop: overlap ? 0 : space.xl, gap: space.xl },
              contentStyle,
            ]}
          >
            <ReplyPage value={replies.bring}>
              {overlap ? (
                <Animated.View entering={reduced ? undefined : FadeInDown.duration(360)} style={{ marginTop: -LAID }}>
                  {overlap}
                </Animated.View>
              ) : null}
              {children}
            </ReplyPage>
          </View>
        </ScrollView>
        {signal ? null : <StatusStrip colors={h.block} block={block} />}
        {footer ? (
          <View
            style={[
              styles.footer,
              { paddingHorizontal: space.gutter, paddingBottom: insets.bottom + space.sm, borderTopColor: colors.rule, backgroundColor: colors.surface },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardRoom>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  above: { position: "absolute", left: 0, right: 0, top: -600, height: 600 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  ghost: { position: "absolute", right: -34 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  title: { flex: 1, gap: 1 },
  page: { flexGrow: 1, marginTop: -LAP },
  footer: { paddingTop: 12, gap: 8, borderTopWidth: hairline },
});
