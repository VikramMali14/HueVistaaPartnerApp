import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import { SectionHeader } from "@/components/ui";
import { t } from "@/i18n";
import { formatRupees } from "@/lib/money";
import { useTheme } from "@/theme";

import type { WorkBooks } from "./use-work-books";
import { WorkTile } from "./WorkTile";

/**
 * P13 · The painter's own work on Home: up to four tiles, each saying how it stands today — who isn't
 * marked yet, the estimates waiting for an answer, the sites going on, what the shops owe. Only the
 * books this painter has; nothing at all for one with none.
 */
export function WorkTiles({ work }: { work: WorkBooks }) {
  const router = useRouter();
  const { space } = useTheme();
  const { books, withShops, register, estimates, sites, shops } = work;
  if (!books && !withShops) return null;

  const notMarked = register.data?.notMarked ?? 0;
  const waiting = estimates.data?.estimates.filter((e) => e.status === "OPEN").length ?? 0;
  const going = sites.data?.sites.filter((s) => s.status === "ACTIVE").length ?? 0;
  const due = shops.data?.duePaise ?? 0;
  const toConfirm = shops.data?.shops.reduce((sum, s) => sum + s.paymentsWaiting, 0) ?? 0;

  const team = !register.data || register.data.members.length === 0 ? t("work.teamHint") : notMarked > 0 ? notMarkedLine(notMarked) : t("work.team.allMarked");
  const tiles = [
    books ? <WorkTile key="team" hue="team" icon="team" title={t("work.teamLabel")} line={team} count={notMarked} onPress={() => router.push("/painter/work/team")} testID="work-team" /> : null,
    books ? (
      <WorkTile
        key="estimates"
        hue="estimates"
        icon="estimate"
        title={t("work.estimatesLabel")}
        line={waiting ? t(waiting === 1 ? "work.estimates.waitingOne" : "work.estimates.waitingMany", { n: waiting }) : t("work.estimatesHint")}
        onPress={() => router.push("/painter/work/estimates")}
        testID="work-estimates"
      />
    ) : null,
    books ? (
      <WorkTile
        key="sites"
        hue="sites"
        icon="site"
        title={t("work.sitesLabel")}
        line={going ? t(going === 1 ? "work.sites.goingOne" : "work.sites.goingMany", { n: going }) : t("work.sitesHint")}
        onPress={() => router.push("/painter/work/sites")}
        testID="work-sites"
      />
    ) : null,
    withShops ? (
      <WorkTile
        key="shops"
        hue="shops"
        icon="shop"
        title={t("work.shopsLabel")}
        line={due > 0 ? t("work.shops.dueLine", { amount: formatRupees(due) }) : t("work.shopsHint")}
        count={toConfirm}
        onPress={() => router.push("/painter/work/shops")}
        testID="work-shops"
      />
    ) : null,
  ].filter((tile) => tile !== null);

  // Two to a row. Three leave the last with a row to itself, across the whole width.
  const rows = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={{ gap: space.sm }} testID="painter-work">
      <SectionHeader title={t("work.homeTitle")} />
      {rows.map((row, i) => (
        <View key={i} style={[styles.row, { gap: space.sm }]}>
          {row}
        </View>
      ))}
    </View>
  );
}

/** "1 not marked yet", "3 not marked yet". */
export function notMarkedLine(n: number): string {
  return n === 1 ? t("work.team.notMarkedOne") : t("work.team.notMarkedMany", { n });
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
});
