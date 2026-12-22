import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";

import type { SiteSummary } from "@/api/endpoints/work";
import { Card, ColourScreen, EmptyState, ErrorState, Icon, IconTile, ListGroup, ListRow, SectionHeader, Skeleton, Text } from "@/components/ui";
import { env } from "@/config/env";
import { Collected } from "@/features/work/Collected";
import { useSites } from "@/features/work/use-work";
import { siteMoneyLine } from "@/features/work/words";
import { t } from "@/i18n";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/**
 * P17 · Sites. Web reference: HueVistaaPainter app/(app)/(painter)/sites.
 *
 * The jobs going on, each with how much of its price has come in, then the ones finished.
 */
export default function Sites() {
  const router = useRouter();
  const { colors, space } = useTheme();
  const sites = useSites();
  const pull = usePullToRefresh(() => sites.refetch());
  const list = sites.data?.sites ?? [];
  const going = list.filter((s) => s.status === "ACTIVE");
  const done = list.filter((s) => s.status !== "ACTIVE");
  const open = (s: SiteSummary) => router.push({ pathname: "/painter/work/sites/[id]", params: { id: s.id } });
  const where = (s: SiteSummary) => [s.customerName, s.address].filter(Boolean).join(" · ");

  let body;
  if (sites.isPending) {
    body = (
      <View style={{ gap: space.sm }} testID="sites-loading">
        <Skeleton height={136} radius={20} />
        <Skeleton height={136} radius={20} />
      </View>
    );
  } else if (!sites.data) {
    body = <ErrorState error={sites.error} onRetry={() => void sites.refetch()} />;
  } else if (list.length === 0) {
    body = (
      <EmptyState
        icon="site"
        hue="sites"
        title={t("work.sites.empty")}
        body={t("work.sites.emptyBody")}
        actionLabel={t("work.sites.open")}
        onAction={() => void openWebPage(`${env.painterOrigin}/sites`)}
      />
    );
  } else {
    body = (
      <>
        {going.length > 0 ? (
          <View style={{ gap: space.sm }}>
            <SectionHeader title={t("work.sites.going")} />
            {going.map((s) => (
              <Card key={s.id} onPress={() => open(s)} accessibilityLabel={`${s.name}. ${siteMoneyLine(s)}`} style={{ gap: space.sm }} testID={`site-${s.id}`}>
                <View style={[styles.row, { gap: space.sm }]}>
                  <IconTile icon="site" hue="sites" size={46} />
                  <View style={styles.fill}>
                    <Text variant="painterStrong">{s.name}</Text>
                    {where(s) ? (
                      <Text variant="small" tone="mute">
                        {where(s)}
                      </Text>
                    ) : null}
                  </View>
                  <Icon name="chevron-right" size={22} color={colors.fgMute} />
                </View>
                <Collected site={s} />
              </Card>
            ))}
          </View>
        ) : null}
        {done.length > 0 ? (
          <ListGroup title={t("work.sites.finished")}>
            {done.map((s) => (
              <ListRow key={s.id} icon="check" hue="customers" title={s.name} detail={[where(s), siteMoneyLine(s)].filter(Boolean).join("\n")} onPress={() => open(s)} spoken={`${s.name}. ${siteMoneyLine(s)}`} testID={`site-${s.id}`} />
            ))}
          </ListGroup>
        ) : null}
        <ListGroup title={t("work.onWebsite")}>
          <ListRow icon="site" hue="sites" title={t("work.sites.more")} onPress={() => void openWebPage(`${env.painterOrigin}/sites`)} testID="sites-website" />
        </ListGroup>
      </>
    );
  }

  return (
    <ColourScreen
      hue="sites"
      ghost="site"
      back="/painter"
      title={t("work.sites.title")}
      lede={going.length > 0 ? t(going.length === 1 ? "work.sites.goingOne" : "work.sites.goingMany", { n: going.length }) : t("work.sitesHint")}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {body}
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1 },
});
