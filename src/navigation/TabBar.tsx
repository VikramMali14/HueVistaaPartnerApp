import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { Icon, type IconName, Text, useReducedMotion } from "@/components/ui";
import { getLanguage } from "@/i18n";
import { buzz } from "@/lib/haptics";
import { fonts, hairline, lift, useTheme } from "@/theme";

/** A tab's picture: filled when it is the one open, its outline (when it has one) when it isn't. */
export type TabIcon = IconName | { on: IconName; off: IconName };

/** The bar's own height, above the phone's bottom inset. */
export const TAB_BAR_HEIGHT = 68;

/** How far the round button in the middle stands up out of the bar. */
const RISE = 24;
const ROUND = 64;

/**
 * The bottom bar, drawn by the app rather than the navigator. The tab you are on is royal, with its
 * picture filled; the rest are quiet outlines. A side can have one tab it is opened for (`primary`, a
 * painter's Scan): a round marigold button standing up out of the bar, where a thumb falls. A small
 * marigold badge says something is waiting there. Changing tab ticks the phone's haptics, as a choice
 * among a few should.
 */
export function TabBar({
  state,
  descriptors,
  navigation,
  insets,
  icons,
  primary,
}: BottomTabBarProps & { icons: Record<string, TabIcon>; primary?: string }) {
  const { colors, scheme } = useTheme();
  const rise = primary ? RISE : 0;
  return (
    // The strip the round button rises into is part of the bar (Android gives a touch only to what
    // is inside its parent), pulled up over the page, and lets the page's own touches through.
    <View accessibilityRole="tablist" pointerEvents="box-none" style={{ marginTop: -rise, height: TAB_BAR_HEIGHT + rise + insets.bottom }}>
      <View
        pointerEvents="none"
        style={[
          styles.ground,
          { top: rise, backgroundColor: colors.surface, borderTopColor: colors.rule, boxShadow: scheme === "light" ? "0px -6px 20px rgba(11,20,55,.07)" : undefined },
        ]}
      />
      <View pointerEvents="box-none" style={[styles.bar, { paddingTop: rise, paddingBottom: insets.bottom }]}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key]!;
          const focused = state.index === index;
          const picture = icons[route.name] ?? "list";
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) {
              buzz.select();
              navigation.navigate(route.name, route.params);
            }
          };
          return (
            <TabItem
              key={route.key}
              label={options.title ?? route.name}
              icon={typeof picture === "string" ? picture : focused ? picture.on : picture.off}
              focused={focused}
              primary={route.name === primary}
              badge={options.tabBarBadge}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
              testID={options.tabBarButtonTestID ?? `tab-${route.name}`}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  label,
  icon,
  focused,
  primary = false,
  badge,
  onPress,
  onLongPress,
  testID,
}: {
  label: string;
  icon: IconName;
  focused: boolean;
  /** The one thing the side is opened for: always the round marigold button. */
  primary?: boolean;
  badge?: number | string;
  onPress: () => void;
  onLongPress: () => void;
  testID: string;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const on = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    on.set(reduced ? (focused ? 1 : 0) : withTiming(focused ? 1 : 0, { duration: 200 }));
  }, [focused, on, reduced]);
  const pill = useAnimatedStyle(() => ({ opacity: on.get(), transform: [{ scaleX: 0.55 + 0.45 * on.get() }] }));
  const hasBadge = badge !== undefined && badge !== 0 && badge !== "";
  const hindi = getLanguage() === "hi";

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={hasBadge ? `${label}, ${badge}` : label}
      testID={testID}
      style={[styles.item, primary && styles.itemPrimary]}
    >
      {primary ? (
        <View style={[styles.round, { backgroundColor: colors.sun, borderColor: colors.surface, boxShadow: lift.raised }]}>
          <Icon name={icon} size={29} color={colors.sunOn} />
        </View>
      ) : (
        <View style={styles.iconWrap}>
          <Animated.View style={[styles.pill, { backgroundColor: colors.accentWash }, pill]} />
          <Icon name={icon} size={26} color={focused ? colors.accentText : colors.fgMute} />
          {hasBadge ? (
            <View style={[styles.badge, { backgroundColor: colors.sun, borderColor: colors.surface }]} testID={`${testID}-badge`}>
              {typeof badge === "number" && badge > 0 ? (
                <Text style={{ fontFamily: fonts.bold, fontSize: 10.5, lineHeight: 15 }} color={colors.sunOn} maxFontSizeMultiplier={1}>
                  {badge > 9 ? "9+" : String(badge)}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>
      )}
      <Text
        numberOfLines={1}
        // "Customers" is a little wider than a fifth of a small phone.
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.2}
        color={focused ? (primary ? colors.fg : colors.accentText) : colors.fgMute}
        style={{ fontFamily: focused || primary ? fonts.bold : fonts.medium, fontSize: 12, lineHeight: hindi ? 19 : 17 }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ground: { position: "absolute", left: 0, right: 0, bottom: 0, borderTopWidth: hairline },
  bar: { flex: 1, flexDirection: "row" },
  item: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2, height: TAB_BAR_HEIGHT },
  // Reaches up through the strip above the bar, so the whole of the round button can be pressed.
  itemPrimary: { marginTop: -RISE, height: TAB_BAR_HEIGHT + RISE, justifyContent: "flex-end", paddingBottom: 7, gap: 1 },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: "center", justifyContent: "center", borderWidth: 4 },
  iconWrap: { width: 58, height: 34, alignItems: "center", justifyContent: "center" },
  pill: { position: "absolute", width: 58, height: 34, borderRadius: 17 },
  badge: {
    position: "absolute",
    top: 0,
    right: 9,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    paddingHorizontal: 3,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
