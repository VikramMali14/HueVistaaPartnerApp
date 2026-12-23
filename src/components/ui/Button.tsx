import { useEffect } from "react";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";

import { t } from "@/i18n";
import { announce } from "@/lib/announce";
import { useLongWait } from "@/lib/use-long-wait";
import { useTheme, type Hue } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { useTight } from "./use-roomy";

/**
 *   primary   royal, white words: the one thing this screen is for
 *   sun       marigold, ink words: Scan, and spending points
 *   secondary royal, washed out: another thing that can be done here
 *   ghost     words alone, for the way out
 *   danger    red: what can't be undone
 *   whatsapp  WhatsApp's green: opens WhatsApp
 *   paper     white, on a coloured block
 *   glass     see-through, on a coloured block
 */
export type ButtonVariant = "primary" | "sun" | "secondary" | "ghost" | "danger" | "whatsapp" | "paper" | "glass";

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  /** `sm` is for a button inside a card, beside other things. */
  size?: "md" | "sm";
  /** Pressed, and waiting: it turns, and after a while says that the internet is slow. */
  loading?: boolean;
  disabled?: boolean;
  /** A picture before the label. */
  icon?: IconName;
  /** Stretch to the full width (default) or hug the label. */
  block?: boolean;
  /** The coloured block a `glass` button sits on. */
  onHue?: Hue;
  accessibilityHint?: string;
  testID?: string;
}

/**
 * The app's button: a capsule, with the label in heavy type. One `primary` (or `sun`) per screen.
 *
 * Disabled is DRAINED, not just faded: a faded royal button still reads as a live one that does
 * nothing when pressed.
 */
export function Button({
  label,
  onPress,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  icon,
  block = true,
  onHue = "points",
  accessibilityHint,
  testID,
}: ButtonProps) {
  const { colors, hues, radius } = useTheme();
  const inactive = disabled || loading;
  const looks: Record<ButtonVariant, { bg: string; pressed: string; fg: string }> = {
    primary: { bg: colors.accent, pressed: colors.accentDeep, fg: colors.accentOn },
    sun: { bg: colors.sun, pressed: "#f0a500", fg: colors.sunOn },
    secondary: { bg: colors.accentWash, pressed: colors.ruleAccent, fg: colors.accentText },
    ghost: { bg: "transparent", pressed: colors.surfaceSoft, fg: colors.accentText },
    danger: { bg: colors.warmFill, pressed: colors.warmFill, fg: colors.ivory },
    whatsapp: { bg: colors.whatsapp, pressed: "#0b6635", fg: colors.ivory },
    paper: { bg: "#ffffff", pressed: "#e6ebff", fg: "#0b1437" },
    glass: { bg: hues[onHue].blockGlass, pressed: "rgba(255,255,255,.28)", fg: hues[onHue].blockOn },
  };
  const look = looks[variant];
  // Loading keeps the button's own colours (it is busy, not unavailable).
  const drained = disabled && !loading;
  const quiet = variant === "ghost";
  const fg = drained ? colors.fgMute : look.fg;
  const small = size === "sm";
  // Two lines, not an ellipsis, when the phone's text size is turned up, and a third on a small phone.
  const lines = useTight() ? 3 : 2;
  // Said on the button itself: that is where the person is looking, and a sheet covers the page's bar.
  const slow = useLongWait(loading);
  useEffect(() => {
    if (slow) announce(t("offline.slow"));
  }, [slow]);

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={slow ? `${label}. ${t("offline.slow")}` : label}
      accessibilityLiveRegion={slow ? "polite" : "none"}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      hitSlop={small ? 6 : undefined}
      style={({ pressed }) => [
        styles.base,
        block && styles.wide,
        small && styles.small,
        {
          borderRadius: radius.pill,
          backgroundColor: drained ? (quiet ? "transparent" : colors.surfaceSoft) : pressed ? look.pressed : look.bg,
          opacity: drained ? 0.75 : 1,
          alignSelf: block ? "stretch" : "flex-start",
        },
        // An inline ghost button reads as a link: its words line up with the text above
        // it, and the pressed pill reaches a little into the margin instead.
        quiet && !block ? styles.inlineGhost : null,
      ]}
    >
      <View style={styles.row}>
        {loading ? (
          <>
            <ActivityIndicator color={fg} />
            {/* A small button has no room for the words. */}
            {slow && !small ? (
              <Text variant="smallStrong" color={fg} style={styles.label} numberOfLines={lines}>
                {t("offline.slow")}
              </Text>
            ) : null}
          </>
        ) : (
          <>
            {icon ? <Icon name={icon} size={small ? 18 : 21} color={fg} /> : null}
            <Text variant={small ? "smallStrong" : "painterStrong"} color={fg} style={styles.label} numberOfLines={lines}>
              {label}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  inlineGhost: { paddingHorizontal: 12, marginLeft: -12 },
  base: { minHeight: 54, paddingHorizontal: 22, paddingVertical: 8, justifyContent: "center" },
  /** As wide as the page already: a long label needs the room on a 360-wide phone. */
  wide: { paddingHorizontal: 14 },
  small: { minHeight: 42, paddingHorizontal: 16, paddingVertical: 6 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9 },
  label: { textAlign: "center", flexShrink: 1 },
});
