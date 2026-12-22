import { forwardRef, useState } from "react";
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { t } from "@/i18n";
import { fonts, minTouch, useTheme } from "@/theme";

import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export interface TextFieldProps extends Omit<TextInputProps, "style"> {
  label: string;
  /** Help under the field (hidden while there is an error). */
  hint?: string;
  error?: string | null;
  /** A password: hidden as it is typed, with a Show / Hide switch inside the box. */
  revealable?: boolean;
  /** A picture at the start of the box. */
  icon?: IconName;
  /** Before what is typed: "₹". */
  prefix?: string;
  /** What is typed set large: an amount, a PIN code. */
  large?: boolean;
}

/**
 * One field of a form: its label, a white box with a clear edge that turns royal while it is typed
 * in, and under it the hint, or the error in red.
 */
export const TextField = forwardRef<TextInput, TextFieldProps>(function TextField(
  { label, hint, error, editable = true, revealable = false, secureTextEntry, icon, prefix, large = false, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const borderColor = error ? colors.dangerText : focused ? colors.accentText : colors.ruleStrong;
  // A revealable field is a password field: hidden until "Show", whatever the caller passed.
  const hidden = (revealable || Boolean(secureTextEntry)) && !revealed;

  return (
    <View style={styles.wrap}>
      <Text variant="fieldLabel">{label}</Text>
      <View
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor, borderRadius: radius.sm, opacity: editable ? 1 : 0.55 },
        ]}
      >
        {icon ? <Icon name={icon} size={22} color={focused ? colors.accentText : colors.fgMute} style={styles.icon} /> : null}
        {prefix ? (
          <Text variant={large ? "title2" : "painterStrong"} tone="soft" style={styles.icon} accessibilityElementsHidden importantForAccessibility="no">
            {prefix}
          </Text>
        ) : null}
        <TextInput
          ref={ref}
          editable={editable}
          secureTextEntry={hidden}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          placeholderTextColor={colors.fgMuteDeep}
          selectionColor={colors.accentSoft}
          cursorColor={colors.accentText}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, large && styles.large, { color: colors.fg }, noRing]}
          {...rest}
        />
        {revealable ? (
          <Pressable
            onPress={() => setRevealed((r) => !r)}
            accessibilityRole="button"
            accessibilityLabel={revealed ? `${t("common.hide")} ${label}` : `${t("common.show")} ${label}`}
            hitSlop={6}
            style={styles.reveal}
          >
            <Text variant="smallStrong" tone="accent">
              {revealed ? t("common.hide") : t("common.show")}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text variant="smallStrong" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="small" tone="mute">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

/** The box's own edge shows focus: in the web preview the browser would draw a second ring inside it. */
const noRing = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null;

const styles = StyleSheet.create({
  wrap: { gap: 7 },
  box: { minHeight: 56, flexDirection: "row", alignItems: "center", borderWidth: 1.5 },
  icon: { marginLeft: 14 },
  input: {
    flex: 1,
    // On the web an input has a width of its own, and won't give it up without this.
    minWidth: 0,
    minHeight: 53,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  large: { fontFamily: fonts.bold, fontSize: 24, fontVariant: ["tabular-nums"], paddingVertical: 8 },
  reveal: { minWidth: minTouch, minHeight: minTouch, paddingHorizontal: 14, justifyContent: "center" },
});
