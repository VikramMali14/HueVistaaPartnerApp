import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useTheme, type Palette } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { useReply } from "./Reply";
import { Text } from "./Text";

export type BannerTone = "info" | "success" | "warning" | "danger";

const look: Record<BannerTone, { icon: IconName; ink: keyof Palette; fill: keyof Palette }> = {
  info: { icon: "info", ink: "accentText", fill: "accentWash" },
  success: { icon: "check-circle", ink: "successText", fill: "successWash" },
  warning: { icon: "alert-triangle", ink: "sunText", fill: "warningWash" },
  danger: { icon: "alert-circle", ink: "dangerText", fill: "dangerWash" },
};

export interface BannerProps {
  tone?: BannerTone;
  /** At least one of the two. */
  title?: string;
  message?: string;
  icon?: IconName;
  /** An action under the message — usually a ghost Button. */
  children?: ReactNode;
  /**
   * It answers what was just pressed or typed, so the page brings it into view. One in the `danger` tone does
   * unless told not to: say `false` when it stands on the page from the start.
   */
  reply?: boolean;
  testID?: string;
}

/** A message across a screen: a form's failure, a notice, a warning, on a wash of its colour. */
export function Banner({ tone = "info", title, message, icon, children, reply = tone === "danger", testID }: BannerProps) {
  const { colors, radius } = useTheme();
  const { icon: usual, ink, fill } = look[tone];
  const { whole } = useReply(reply && (message ?? title));
  return (
    <View
      ref={whole}
      testID={testID}
      accessibilityRole={tone === "danger" ? "alert" : "summary"}
      accessibilityLiveRegion="polite"
      // The wash is see-through on a dark page: a panel under it keeps the words off what is behind.
      style={[styles.box, { borderRadius: radius.md, backgroundColor: colors.surface }]}
    >
      <View style={[styles.inner, { backgroundColor: colors[fill] }]}>
        <Icon name={icon ?? usual} size={22} color={colors[ink]} />
        <View style={styles.body}>
          {title ? <Text variant="bodyStrong">{title}</Text> : null}
          {message ? (
            <Text variant="small" tone={tone === "danger" ? "danger" : "default"}>
              {message}
            </Text>
          ) : null}
          {children}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { overflow: "hidden" },
  inner: { flexDirection: "row", gap: 12, padding: 14 },
  body: { flex: 1, gap: 4, justifyContent: "center" },
});
