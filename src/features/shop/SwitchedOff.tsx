import { StyleSheet, View } from "react-native";

import { Button, IconTile, type IconName, Text } from "@/components/ui";
import { t } from "@/i18n";
import { openWebPage, webPages } from "@/lib/open-web";

/** The parts of the shop's side the HueVistaa team switches on, one tab each. */
export type SwitchedOffPart = "today" | "staff" | "asks" | "prices";

const PICTURE: Record<SwitchedOffPart, IconName> = { today: "sun", staff: "users", asks: "message", prices: "tag" };

/**
 * A tab whose part of HueVistaa isn't switched on for this shop yet: what will be here, who switches
 * it on, and a way to ask. Not an error with Try again: trying again changes nothing until the
 * HueVistaa team has done their side.
 */
export function SwitchedOff({ part }: { part: SwitchedOffPart }) {
  return (
    <View style={styles.center} testID={`off-${part}`}>
      <IconTile icon={PICTURE[part]} hue="points" size={84} />
      <Text variant="title3" align="center" accessibilityRole="header">
        {t(`shop.off.${part}Title`)}
      </Text>
      <Text tone="soft" align="center">
        {t(`shop.off.${part}Body`)}
      </Text>
      <View style={styles.actions}>
        <Button label={t("shop.off.ask")} icon="mail" onPress={() => void openWebPage(webPages.contact)} testID="off-ask" />
        {part === "today" ? (
          <Button variant="secondary" icon="external-link" label={t("shop.me.website")} onPress={() => void openWebPage(webPages.shopDashboard)} testID="off-website" />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14, padding: 24 },
  actions: { alignSelf: "stretch", gap: 10, paddingTop: 8 },
});
