import { LinearGradient } from "expo-linear-gradient";
import { useIsFocused, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BrandLockup, Button, FanDeck, Icon, IconTile, ListGroup, ListRow, StatusStrip, Text, useReducedMotion, type IconName } from "@/components/ui";
import { getLanguage, t } from "@/i18n";
import { chooseLanguage } from "@/i18n/language";
import { buzz } from "@/lib/haptics";
import { openWebPage, webPages } from "@/lib/open-web";
import { hairline, minTouch, useTheme, type Hue } from "@/theme";

/**
 * Welcome. The shade card fanned open on a royal block, then who the app is for — a painter, a paint
 * shop — each with what it holds, and one way in. Nobody chooses a side here: the account they sign
 * in to decides it. The language switch is at the top, before any reading.
 */
export default function Welcome() {
  const router = useRouter();
  const { colors, hues, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const enter = (i: number) => (reduced ? undefined : FadeInDown.delay(80 + i * 90).duration(420));
  const block = hues.points;
  const [tall, setTall] = useState(0);
  // The logo and the switch share a line. Short of width the switch goes without its picture, its own
  // word is sign enough, and then the logo is smaller too.
  const tight = width < 400;
  const narrow = width < 380;
  // The deck has the block to itself: nearly a phone's width, and never so tall it pushes the words off.
  const deck = Math.min(width * 0.94, height * 0.52, 460);

  return (
    <View style={[styles.fill, { backgroundColor: colors.bg }]}>
      {focused ? <StatusBar style="light" /> : null}
      <ScrollView style={styles.fill} contentContainerStyle={styles.scroll} bounces={false}>
        <LinearGradient
          colors={block.block}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          onLayout={(e) => setTall(e.nativeEvent.layout.height)}
          style={{ paddingTop: insets.top + space.sm, paddingBottom: 28 + space.md }}
        >
          <View style={[styles.top, { paddingHorizontal: space.gutter }]}>
            <BrandLockup size={narrow ? "xs" : "sm"} plate />
            <Pressable
              onPress={() => {
                buzz.select();
                void chooseLanguage(getLanguage() === "hi" ? "en" : "hi");
              }}
              accessibilityRole="button"
              accessibilityLabel={t("auth.welcome.otherLanguageLabel")}
              testID="welcome-language"
              hitSlop={6}
              style={({ pressed }) => [styles.language, { borderRadius: radius.pill, backgroundColor: block.blockGlass, opacity: pressed ? 0.6 : 1 }]}
            >
              {tight ? null : <Icon name="language" size={19} color={block.blockOn} />}
              <Text variant="smallStrong" color={block.blockOn}>
                {t("auth.welcome.otherLanguage")}
              </Text>
            </Pressable>
          </View>
          <Animated.View entering={enter(0)} style={styles.deck}>
            <FanDeck width={deck} />
          </Animated.View>
        </LinearGradient>

        <View style={[styles.page, { backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.gutter, paddingTop: space.xl, gap: space.lg }]}>
          <Animated.View entering={enter(1)}>
            <Text variant="display" accessibilityRole="header">
              {t("auth.welcome.headline")}
            </Text>
          </Animated.View>
          <Animated.View entering={enter(2)} style={{ gap: space.md }}>
            <SideRow icon="paint" hue="rewards" title={t("auth.welcome.painterTitle")} body={t("auth.welcome.painterBody")} />
            <SideRow icon="shop" hue="shops" title={t("auth.welcome.shopTitle")} body={t("auth.welcome.shopBody")} />
          </Animated.View>
          <ListGroup>
            <ListRow icon="edit" hue="points" title={t("auth.welcome.joinPainter")} detail={t("auth.welcome.joinPainterHint")} onPress={() => void openWebPage(webPages.painterJoin)} testID="welcome-join" />
          </ListGroup>
          <Text variant="small" tone="mute">
            {t("auth.welcome.notHere")}
          </Text>
        </View>
      </ScrollView>
      <StatusStrip colors={block.block} block={tall} />
      <View style={[styles.footer, { paddingHorizontal: space.gutter, paddingBottom: insets.bottom + space.sm, backgroundColor: colors.surface, borderTopColor: colors.rule }]}>
        <Button label={t("auth.welcome.mobile")} icon="mobile" onPress={() => router.push("/phone")} testID="welcome-mobile" />
        <Button variant="ghost" label={t("auth.welcome.email")} onPress={() => router.push("/email")} testID="welcome-email" />
      </View>
    </View>
  );
}

/** One of the two businesses the app is for: its picture, its name, what it holds. */
function SideRow({ icon, hue, title, body }: { icon: IconName; hue: Hue; title: string; body: string }) {
  return (
    <View style={styles.side} accessible accessibilityLabel={`${title}. ${body}`}>
      <IconTile icon={icon} hue={hue} size={52} solid />
      <View style={styles.fill}>
        <Text variant="painterStrong">{title}</Text>
        <Text variant="small" tone="soft">
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scroll: { flexGrow: 1 },
  top: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12 },
  language: { minHeight: minTouch - 4, flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 15 },
  deck: { alignItems: "center", marginTop: 22 },
  page: { flexGrow: 1, marginTop: -28 },
  side: { flexDirection: "row", alignItems: "center", gap: 14 },
  footer: { paddingTop: 12, gap: 4, borderTopWidth: hairline },
});
