import { useRef, type ReactNode, type RefObject } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

import { hairline, useTheme } from "@/theme";

import { KeyboardRoom } from "./KeyboardRoom";
import { ReplyPage, useReplies } from "./Reply";
import { SignalBar, useSignal } from "./SignalBar";

export interface ScreenProps {
  children: ReactNode;
  /** Scroll the content (forms, long pages). Lists should use their own list instead. */
  scroll?: boolean;
  /** Keep the default side gutter. Turn off for full-bleed screens (camera, canvas). */
  padded?: boolean;
  /** Content pinned to the bottom, above the home indicator — the primary action lives here. */
  footer?: ReactNode;
  /** Which edges get safe-area padding. Tabs handle the bottom themselves. */
  edges?: Edge[];
  /** The deep ground behind the studio canvas instead of the page colour. */
  deep?: boolean;
  /**
   * X1: show the slim bar at the top of the page while there is no connection, or a very
   * slow one. It sits IN the page and pushes the content down, so it never hides a
   * back button. Turn off only for full-bleed canvas screens that show their own.
   */
  signalBar?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Pull to refresh (scrolling pages only). */
  onRefresh?: () => void;
  refreshing?: boolean;
  /** Off while a finger is on something that drags inside the page — a map — so the page holds still. */
  scrollEnabled?: boolean;
  /** How tall the scrolling part is, each time that changes: with the keyboard up it is far shorter. */
  onRoom?: (height: number) => void;
  /** How far down the page has scrolled, and a hold on it to scroll it from outside. */
  onOffset?: (y: number) => void;
  scroller?: RefObject<ScrollView | null>;
}

/** The page: warm background, safe areas, optional scroll, keyboard avoidance. */
export function Screen({
  children,
  scroll = false,
  padded = true,
  footer,
  edges = ["top", "bottom"],
  deep = false,
  signalBar = true,
  contentStyle,
  onRefresh,
  refreshing = false,
  scrollEnabled = true,
  onRoom,
  onOffset,
  scroller,
}: ScreenProps) {
  const { colors, space } = useTheme();
  const signal = useSignal();
  const own = useRef<ScrollView>(null);
  const page = scroller ?? own;
  const replies = useReplies(page);
  const gutter = padded ? { paddingHorizontal: space.gutter } : null;

  const body = scroll ? (
    <ScrollView
      ref={page}
      contentContainerStyle={[styles.scrollContent, gutter, contentStyle]}
      keyboardShouldPersistTaps="handled"
      scrollEnabled={scrollEnabled}
      onLayout={(e) => {
        onRoom?.(e.nativeEvent.layout.height);
        replies.look();
      }}
      onContentSizeChange={replies.look}
      onScrollBeginDrag={replies.forget}
      onScroll={onOffset ? (e) => onOffset(e.nativeEvent.contentOffset.y) : undefined}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.fgMute} colors={[colors.accent]} />
        ) : undefined
      }
    >
      <ReplyPage value={replies.bring}>{children}</ReplyPage>
    </ScrollView>
  ) : (
    <View style={[styles.fill, gutter, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.fill, { backgroundColor: deep ? colors.bgDeep : colors.bg }]}
    >
      <KeyboardRoom style={styles.fill}>
        {signalBar && signal ? <SignalBar signal={signal} /> : null}
        {body}
        {footer ? (
          <View style={[styles.footer, { paddingHorizontal: space.gutter, borderTopColor: colors.rule }]}>
            {footer}
          </View>
        ) : null}
      </KeyboardRoom>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingBottom: 32 },
  footer: { paddingTop: 12, paddingBottom: 8, gap: 8, borderTopWidth: hairline },
});
