import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Animated, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";

import { useTheme } from "@/theme";

import { noRing } from "./no-ring";
import { useReply } from "./Reply";
import { Text } from "./Text";
import { useReducedMotion } from "./use-reduced-motion";

export interface CodeInputHandle {
  /** Gives the boxes the keyboard, if it isn't theirs already. */
  focus(): void;
  clear(): void;
  /** A small horizontal shake — "that code isn't right". Skipped under Reduce motion. */
  shake(): void;
}

export interface CodeInputProps {
  /** Digits typed so far. */
  value: string;
  onChange: (digits: string) => void;
  /** Called once all boxes are filled. */
  onComplete?: (code: string) => void;
  length?: number;
  label: string;
  error?: string | null;
  /** False while a code is being checked: nothing typed is taken, and the keyboard stays for the next try. */
  editable?: boolean;
  autoFocus?: boolean;
  testID?: string;
  /**
   * Letters and numbers rather than digits — a shop's 8-character code (C30). `clean`
   * turns whatever was typed or pasted into the code.
   */
  alphanumeric?: { clean: (text: string) => string };
}

/** A field that has the focus already does nothing when it is given it again: it gives it up first. */
function openKeyboard(field: TextInput | null) {
  if (!field || (field.isFocused() && Keyboard.isVisible())) return;
  field.blur();
  field.focus();
}

/**
 * The boxes for a texted or emailed code (A4, A7, A8).
 *
 * One real TextInput sits invisibly over the boxes and does all the work, so paste,
 * the keyboard's suggestion strip and SMS autofill (`sms-otp` / `oneTimeCode`) fill every
 * box at once. The boxes only draw what it holds.
 */
export const CodeInput = forwardRef<CodeInputHandle, CodeInputProps>(function CodeInput(
  { value, onChange, onComplete, length = 6, label, error, editable = true, autoFocus = true, testID, alphanumeric },
  ref,
) {
  const { colors, radius } = useTheme();
  const reduced = useReducedMotion();
  const input = useRef<TextInput>(null);
  const [offset] = useState(() => new Animated.Value(0));
  const [focused, setFocused] = useState(false);
  const reply = useReply(error);

  useImperativeHandle(ref, () => ({
    focus: () => openKeyboard(input.current),
    clear: () => onChange(""),
    shake: () => {
      if (reduced) return;
      const step = (to: number) => Animated.timing(offset, { toValue: to, duration: 50, useNativeDriver: true });
      Animated.sequence([step(-8), step(8), step(-6), step(6), step(0)]).start();
    },
  }));

  // The field asks for its keyboard as its page comes in (autoFocus, below). Asked for from here instead,
  // phones up to Android 8 put it away again. In a sheet that can be too early: this makes sure of it.
  useEffect(() => {
    if (!autoFocus) return;
    const id = setTimeout(() => openKeyboard(input.current), 900);
    return () => clearTimeout(id);
  }, [autoFocus]);

  const change = (text: string) => {
    if (!editable) return;
    const digits = alphanumeric ? alphanumeric.clean(text).slice(0, length) : text.replace(/\D/g, "").slice(0, length);
    onChange(digits);
    if (digits.length === length) onComplete?.(digits);
  };

  const active = Math.min(value.length, length - 1);

  return (
    <View ref={reply.whole} style={styles.wrap}>
      <Text variant="fieldLabel">{label}</Text>
      <Pressable ref={reply.least} onPress={() => openKeyboard(input.current)} accessible={false}>
        <Animated.View
          style={[styles.row, { transform: [{ translateX: offset }] }]}
          // The field over them holds the same digits, and says them.
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {Array.from({ length }, (_, i) => {
            const isActive = focused && editable && i === active;
            const borderColor = error ? colors.dangerText : isActive ? colors.accentText : colors.ruleStrong;
            return (
              <View
                key={i}
                style={[
                  styles.box,
                  {
                    borderColor,
                    borderRadius: radius.sm,
                    backgroundColor: colors.surface,
                    opacity: editable ? 1 : 0.55,
                  },
                ]}
              >
                <Text variant="code" style={styles.digit}>
                  {value[i] ?? ""}
                </Text>
              </View>
            );
          })}
        </Animated.View>
        <TextInput
          ref={input}
          testID={testID}
          value={value}
          onChangeText={change}
          autoFocus={autoFocus}
          // Never `editable={false}`, nor `disabled` here, which does the same on Android: a phone takes the
          // keyboard from a field that is switched off, and doesn't bring it back.
          accessibilityState={{ busy: !editable }}
          {...(alphanumeric
            ? {
                keyboardType: "default" as const,
                autoCapitalize: "characters" as const,
                autoCorrect: false,
                spellCheck: false,
                autoComplete: "off" as const,
                textContentType: "none" as const,
              }
            : {
                keyboardType: "number-pad" as const,
                inputMode: "numeric" as const,
                textContentType: "oneTimeCode" as const,
                autoComplete: "sms-otp" as const,
              })}
          // No maxLength: it would cut a pasted "123 456" or "Your code is 123456" before
          // change() picks the digits out of it.
          caretHidden
          accessibilityLabel={label}
          accessibilityHint={error ?? undefined}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.hidden, noRing]}
        />
      </Pressable>
      {error ? (
        <Text variant="smallStrong" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 7 },
  row: { flexDirection: "row", gap: 8 },
  box: {
    flex: 1,
    maxWidth: 58,
    height: 62,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
  digit: { fontSize: 25, lineHeight: 36, letterSpacing: 0 },
  // Covers the boxes so a tap lands in it, and nothing of it shows. Never opacity 0: a phone takes that
  // for a field nobody can see, so it doesn't offer the texted code, and a screen reader misses it.
  hidden: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, color: "transparent", fontSize: 1 },
});
