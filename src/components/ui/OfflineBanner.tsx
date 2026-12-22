import { useNetInfo } from "@react-native-community/netinfo";
import { StyleSheet, View } from "react-native";

import { t } from "@/i18n";
import { useTheme } from "@/theme";

import { Icon } from "./Icon";
import { Text } from "./Text";

/** True once the phone is known to have no connection; `null` means "not known yet", and says nothing. */
export function useOffline(): boolean {
  return useNetInfo().isConnected === false;
}

/**
 * X1: a slim bar while the phone has no connection. Every page has it at its top, in the flow of the
 * page and never over anything: at the foot of a painter's tab it would lie behind the Scan button.
 */
export function OfflineBanner({ under = 0 }: { /** The height of the phone's own status bar, when the page runs up behind it. */ under?: number }) {
  const offline = useOffline();
  const { colors, scheme } = useTheme();
  if (!offline) return null;
  return (
    <View
      style={[styles.bar, { backgroundColor: scheme === "dark" ? colors.surfaceSoft : colors.bgDeep, paddingTop: under + 7 }]}
      accessibilityLiveRegion="polite"
      testID="offline"
    >
      <Icon name="wifi-off" size={17} color={colors.ivory} />
      <Text variant="smallStrong" color={colors.ivory}>
        {t("offline.banner")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 7,
    paddingHorizontal: 16,
  },
});
