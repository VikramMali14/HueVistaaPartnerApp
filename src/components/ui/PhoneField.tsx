import { forwardRef, useState } from "react";
import { StyleSheet, TextInput, View, type TextInputProps } from "react-native";

import { t } from "@/i18n";
import { formatMobileForDisplay, isIndianMobile, mobileDigits } from "@/lib/validation";
import { fonts, hairline, useTheme } from "@/theme";

import { noRing } from "./no-ring";
import { useReply } from "./Reply";
import { Text } from "./Text";

export interface PhoneFieldProps
  extends Omit<TextInputProps, "style" | "value" | "onChangeText" | "keyboardType"> {
  label: string;
  /** The ten digits, without +91. */
  value: string;
  onChangeDigits: (digits: string) => void;
  hint?: string;
  error?: string | null;
}

/**
 * An Indian mobile number: a fixed +91 in front, the number pad, and the digits grouped
 * 5-5 the way they are read aloud ("98765 43210"). Styled exactly like TextField.
 */
/**
 * The digits after an edit. Deleting the space between the two groups would leave the
 * digits unchanged — the field would seem to ignore the key — so that deletes the digit
 * before the space instead.
 */
export function nextDigits(text: string, previous: string): string {
  const digits = mobileDigits(text).slice(0, 10);
  const deletedTheSpace = digits === previous && text.length < formatMobileForDisplay(previous).length;
  return deletedTheSpace ? previous.slice(0, 4) + previous.slice(5) : digits;
}

export const PhoneField = forwardRef<TextInput, PhoneFieldProps>(function PhoneField(
  { label, value, onChangeDigits, hint, error: given, editable = true, onFocus, onBlur, onSubmitEditing, ...rest },
  ref,
) {
  const { colors, radius } = useTheme();
  const [focused, setFocused] = useState(false);
  // The keyboard's own key was pressed with digits missing: it says so, until the next digit.
  const [unfinished, setUnfinished] = useState(false);
  const error = given ?? (unfinished ? t("validation.mobile") : null);
  const reply = useReply(error, focused);
  const borderColor = error ? colors.dangerText : focused ? colors.accentText : colors.ruleStrong;

  return (
    <View ref={reply.whole} style={styles.wrap}>
      <Text variant="fieldLabel">{label}</Text>
      <View
        ref={reply.least}
        style={[
          styles.box,
          { backgroundColor: colors.surface, borderColor, borderRadius: radius.sm, opacity: editable ? 1 : 0.55 },
        ]}
      >
        <Text style={styles.prefix} tone="soft" accessibilityElementsHidden importantForAccessibility="no">
          +91
        </Text>
        <View style={[styles.divider, { backgroundColor: colors.ruleStrong }]} />
        <TextInput
          ref={ref}
          value={formatMobileForDisplay(value)}
          onChangeText={(text) => {
            setUnfinished(false);
            onChangeDigits(nextDigits(text, value));
          }}
          // The number pad, not the phone pad: +91 is fixed, so only digits are needed.
          // No maxLength — it would cut a pasted "+91 98765 43210" before it is cleaned;
          // mobileDigits() drops the prefix and the slice keeps ten digits.
          keyboardType="number-pad"
          inputMode="numeric"
          textContentType="telephoneNumber"
          autoComplete="tel-national"
          // A number goes off for a code, which is typed next: the keyboard's own key leaves the keyboard up.
          submitBehavior="submit"
          onSubmitEditing={(e) => {
            setUnfinished(!isIndianMobile(value));
            onSubmitEditing?.(e);
          }}
          editable={editable}
          accessibilityLabel={`${label}, ${t("fields.phonePrefixSpoken")}`}
          accessibilityHint={error ?? hint}
          placeholder="98765 43210"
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
          style={[styles.input, { color: colors.fg }, noRing]}
          {...rest}
        />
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

const styles = StyleSheet.create({
  wrap: { gap: 7 },
  box: { minHeight: 60, flexDirection: "row", alignItems: "center", borderWidth: 1.5 },
  prefix: { fontFamily: fonts.bold, fontSize: 19, lineHeight: 28, paddingLeft: 16, paddingRight: 12 },
  divider: { width: hairline, alignSelf: "stretch", marginVertical: 13 },
  input: {
    flex: 1,
    minWidth: 0,
    paddingHorizontal: 13,
    paddingVertical: 12,
    fontFamily: fonts.bold,
    fontSize: 20,
    fontVariant: ["tabular-nums"],
    letterSpacing: 0.6,
  },
});
