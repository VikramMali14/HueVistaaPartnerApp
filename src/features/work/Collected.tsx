import { StyleSheet, View } from "react-native";

import type { SiteSummary } from "@/api/endpoints/work";
import { ProgressBar, Text } from "@/components/ui";
import { t } from "@/i18n";
import { formatRupees } from "@/lib/money";
import { useTheme } from "@/theme";

/**
 * How much of a job's price has come in: a bar, and under it what came of how much, with what is
 * still to collect. A job with no price yet has only what came in.
 */
export function Collected({ site }: { site: Pick<SiteSummary, "agreedPaise" | "receivedPaise" | "dueFromCustomerPaise"> }) {
  const { colors } = useTheme();
  const got = site.receivedPaise ?? 0;
  const agreed = site.agreedPaise ?? 0;
  if (agreed <= 0) {
    return (
      <Text variant="small" tone="soft">
        {t("work.sites.collectedNoPrice", { got: formatRupees(got) })}
      </Text>
    );
  }
  const due = site.dueFromCustomerPaise ?? agreed - got;
  const line = t("work.sites.collected", { got: formatRupees(got), agreed: formatRupees(agreed) });
  return (
    <View style={styles.wrap}>
      <ProgressBar value={got / agreed} color={colors.success} label={line} />
      <View style={styles.row}>
        <Text variant="small" tone="mute" style={styles.fill}>
          {line}
        </Text>
        <Text variant="smallStrong" tone={due > 0 ? "warm" : "success"} align="right" style={styles.due}>
          {due > 0 ? t("work.sites.toCollect", { amount: formatRupees(due) }) : t("work.sites.paidUp")}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 7, alignSelf: "stretch" },
  row: { flexDirection: "row", gap: 10 },
  fill: { flex: 1 },
  due: { flexShrink: 1, maxWidth: "55%" },
});
