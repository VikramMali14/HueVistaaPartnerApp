import { Tabs } from "expo-router/js-tabs";

import { t } from "@/i18n";
import { useLanguage } from "@/i18n/language";
import { TabBar, type TabIcon } from "@/navigation/TabBar";

const ICONS: Record<string, TabIcon> = {
  index: { on: "home", off: "home-off" },
  rewards: { on: "gift", off: "gift-off" },
  scan: "scan",
  nearby: { on: "customers", off: "customers-off" },
  profile: { on: "me", off: "me-off" },
};

/**
 * Painter tabs: Home · Rewards · Scan · Customers · Me. Scan stands up out of the middle of the bar,
 * round and in marigold: it is the one thing a painter opens the app to do.
 */
export default function PainterTabs() {
  // The tabs' names are read here: a change of language draws them again.
  useLanguage();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} icons={ICONS} primary="scan" />}>
      <Tabs.Screen name="index" options={{ title: t("tabs.home") }} />
      <Tabs.Screen name="rewards" options={{ title: t("tabs.rewards") }} />
      <Tabs.Screen name="scan" options={{ title: t("tabs.scan") }} />
      <Tabs.Screen name="nearby" options={{ title: t("tabs.customers") }} />
      <Tabs.Screen name="profile" options={{ title: t("tabs.me") }} />
    </Tabs>
  );
}
