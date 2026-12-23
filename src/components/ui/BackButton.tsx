import { useRouter, type Href } from "expo-router";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";

import { t } from "@/i18n";
import { hairline, minTouch, useTheme, type Hue } from "@/theme";

import { Icon } from "./Icon";

/**
 * The back arrow at the top of a pushed screen, in a circle of its own. Goes back when there is
 * somewhere to go back to; otherwise to `fallback` (a screen opened straight from a link has no
 * history). `onHue` draws it see-through, for a coloured block. The keyboard goes first: a page that
 * leaves with its field open can leave the keyboard behind.
 */
export function BackButton({ fallback = "/welcome", onPress, onHue }: { fallback?: Href; onPress?: () => void; onHue?: Hue }) {
  const router = useRouter();
  const { colors, hues } = useTheme();
  const block = onHue ? hues[onHue] : null;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={() => {
          Keyboard.dismiss();
          if (onPress) onPress();
          else if (router.canGoBack()) router.back();
          else router.replace(fallback);
        }}
        accessibilityRole="button"
        accessibilityLabel={t("common.back")}
        hitSlop={8}
        style={({ pressed }) => [
          styles.button,
          block ? { backgroundColor: block.blockGlass } : { backgroundColor: colors.surface, borderColor: colors.rule, borderWidth: hairline },
          pressed && { opacity: 0.6 },
        ]}
      >
        <Icon name="arrow-left" size={24} color={block ? block.blockOn : colors.fg} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", marginTop: 8 },
  button: { width: minTouch - 4, height: minTouch - 4, borderRadius: minTouch / 2, alignItems: "center", justifyContent: "center" },
});
