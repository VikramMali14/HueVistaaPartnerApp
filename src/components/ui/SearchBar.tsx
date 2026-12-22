import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { fonts, minTouch, useTheme } from "@/theme";

import { Icon } from "./Icon";
import { noRing } from "./no-ring";

/**
 * The search a counter types into with a customer waiting: a wide capsule, the glass at the
 * start, a clear button the moment there is something to clear. Its edge turns royal while typing.
 * The label is said to screen readers; the placeholder shows what to type.
 */
export function SearchBar({
  value,
  onChangeText,
  label,
  placeholder,
  clearLabel,
  testID,
}: {
  value: string;
  onChangeText: (text: string) => void;
  label: string;
  placeholder?: string;
  clearLabel: string;
  testID?: string;
}) {
  const { colors, radius, type } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View
      style={[
        styles.wrap,
        {
          borderRadius: radius.pill,
          backgroundColor: colors.surface,
          borderColor: focused ? colors.accentText : colors.ruleStrong,
        },
      ]}
    >
      <Icon name="search" size={23} color={focused ? colors.accentText : colors.fgMute} />
      <TextInput
        testID={testID}
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel={label}
        placeholder={placeholder}
        placeholderTextColor={colors.fgMuteDeep}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        selectionColor={colors.accentSoft}
        style={[styles.input, { color: colors.fg, fontFamily: fonts.medium, fontSize: 16.5, lineHeight: type.body.lineHeight }, noRing]}
      />
      {value ? (
        <Pressable
          onPress={() => onChangeText("")}
          accessibilityRole="button"
          accessibilityLabel={clearLabel}
          hitSlop={10}
          testID={testID ? `${testID}-clear` : undefined}
          style={({ pressed }) => [styles.clear, { backgroundColor: pressed ? colors.ruleStrong : colors.surfaceSoft }]}
        >
          <Icon name="x" size={16} color={colors.fgSoft} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { minHeight: minTouch + 6, flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 18, paddingRight: 8, borderWidth: 1.5 },
  input: { flex: 1, minWidth: 0, paddingVertical: 10 },
  clear: { width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center" },
});
