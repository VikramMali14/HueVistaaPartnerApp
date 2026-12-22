import { useNetInfo } from "@react-native-community/netinfo";
import { useIsFetching, type Query } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { queryClient } from "@/api/query-client";
import { t } from "@/i18n";
import { useTheme } from "@/theme";

import { Icon } from "./Icon";
import { Text } from "./Text";

/** What is worth saying about the phone's connection: there is none, or it is a slow one. */
export type Signal = "none" | "slow";

/** How long a page is left with nothing to show before the bar says why. */
const SLOW_MS = 6_000;

const NOTHING_YET = { predicate: (query: Query) => query.state.data === undefined };

/** True once something the phone has nothing of yet was asked for a while ago. */
function useSlow(): boolean {
  const waiting = useIsFetching(NOTHING_YET, queryClient) > 0;
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [waiting]);
  return waiting && slow;
}

export function useSignal(): Signal | null {
  // `null` is "not known yet", and says nothing.
  const none = useNetInfo().isConnected === false;
  const slow = useSlow();
  if (none) return "none";
  return slow ? "slow" : null;
}

/**
 * X1: a slim bar while the phone has no connection, or one so slow that the page is still waiting.
 * Every page has it at its top, in the flow of the page and never over anything: at the foot of a
 * painter's tab it would lie behind the Scan button.
 */
export function SignalBar({ signal, under = 0 }: { signal: Signal; /** The height of the phone's own status bar, when the page runs up behind it. */ under?: number }) {
  const { colors, scheme } = useTheme();
  const none = signal === "none";
  return (
    <View
      style={[styles.bar, { backgroundColor: scheme === "dark" ? colors.surfaceSoft : colors.bgDeep, paddingTop: under + 7 }]}
      accessibilityLiveRegion="polite"
      testID={none ? "offline" : "slow"}
    >
      <Icon name={none ? "wifi-off" : "wifi-weak"} size={17} color={colors.ivory} />
      <Text variant="smallStrong" color={colors.ivory}>
        {none ? t("offline.banner") : t("offline.slow")}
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
