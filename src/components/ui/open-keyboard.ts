import { Keyboard, type TextInput } from "react-native";

/**
 * Gives a field the keyboard, unless it is up for that field already. A field that has the focus does
 * nothing when it is given it again, not even with its keyboard put away: it gives it up first.
 */
export function openKeyboard(field: TextInput | null) {
  if (!field || (field.isFocused() && Keyboard.isVisible())) return;
  field.blur();
  field.focus();
}
