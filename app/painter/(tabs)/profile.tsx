import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { painterApi } from "@/api/endpoints/painter";
import { keys } from "@/api/query-keys";
import { useSession } from "@/auth/session";
import { Banner, Button, Card, ColourScreen, ErrorState, Icon, ListGroup, ListRow, Pill, Skeleton } from "@/components/ui";
import { paymentsMode } from "@/config/env";
import { givenName } from "@/features/account/display-name";
import { SwitchSides } from "@/features/auth/SwitchSides";
import { ratingLine } from "@/features/nearby/NearbyCards";
import { PainterAvatar } from "@/features/painter/PainterAvatar";
import { displayPhone } from "@/lib/validation";
import { isNoProfile, usePainterProfile } from "@/features/painter/use-painter";
import { SettingsBody } from "@/features/settings/SettingsBody";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { openWebPage, webPages } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

/**
 * Me: the painter's face, name and number on the royal block, and everything about them and their
 * account under it — their card, mobile, certification and reviews; their other work and their own
 * home; the language, help, signing out and deleting the account.
 */
export default function PainterMe() {
  const router = useRouter();
  const { hues } = useTheme();
  const { profile: account } = useSession();
  const painter = usePainterProfile();
  const pull = usePullToRefresh(() => painter.refetch());
  const p = painter.data;
  const h = hues.points;

  const mobile = p?.phoneVerified && p.phone ? displayPhone(p.phone) : null;
  const rated = p?.rating != null && (p.ratingCount ?? 0) > 0 ? ratingLine(p.rating, p.ratingCount ?? 0) : null;

  return (
    <ColourScreen
      hue="points"
      ghost="me"
      title={givenName(account) ?? t("painter.me.add")}
      lede={mobile}
      lead={
        <Pressable onPress={() => router.push("/painter/card")} accessibilityRole="button" accessibilityLabel={t("painter.me.photo")} hitSlop={6} testID="me-photo">
          <PainterAvatar size={84} />
          <View style={[styles.camera, { backgroundColor: hues.rewards.solid, borderColor: h.block[1] }]}>
            <Icon name="camera" size={16} color={hues.rewards.on} />
          </View>
        </Pressable>
      }
      head={
        p?.certified ? <Pill onHue="points" icon="certified" label={t("painter.me.certifiedUntil", { date: formatServerDate(p.certifiedUntil) })} testID="me-certified" /> : undefined
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      overlap={
        p ? (
          <ListGroup>
            <ListRow icon="card" hue="points" title={t("painter.me.card")} detail={t("painter.me.cardHint")} onPress={() => router.push("/painter/card")} testID="profile-card" />
            <ListRow
              icon="phone"
              hue="customers"
              title={t("painter.me.mobile")}
              detail={mobile ?? (p.pendingPhone ? t("painter.me.mobileWaiting") : t("painter.me.mobileNone"))}
              onPress={() => router.push("/mobile-number")}
              testID="profile-mobile"
            />
            <ListRow icon="star" hue="rewards" title={t("painter.me.reviews")} detail={rated ?? t("painter.me.reviewsNone")} onPress={() => router.push("/painter/reviews")} testID="profile-reviews" />
            <ListRow
              icon="customers"
              hue="customers"
              title={t("painter.home.customers")}
              detail={!p.listedForCustomers ? t("painter.nearby.hiddenTitle") : p.certified ? t("painter.nearby.seenTitle") : t("painter.nearby.waitingBody")}
              onPress={() => router.push("/painter/nearby")}
              testID="profile-listing"
            />
          </ListGroup>
        ) : painter.isPending ? (
          <View testID="profile-loading">
            <Skeleton height={256} radius={20} />
          </View>
        ) : isNoProfile(painter.error) ? (
          <SetUp />
        ) : (
          <Card>
            <ErrorState error={painter.error} onRetry={() => void painter.refetch()} />
          </Card>
        )
      }
    >
      {/* A painter's counter, or the shop of the owner whose painter work this is: a tap away. */}
      <SwitchSides />

      {/* A painter's own rooms live on the customer side of this same sign-in. This app is the
          painter's, so it opens that side on the website. That page sells rooms, and Google Play
          lets no app open a page to pay on, so the Play build goes without the row. */}
      {paymentsMode() === "web" ? (
        <ListGroup>
          <ListRow icon="home" hue="sites" title={t("painter.me.ownHome")} detail={t("painter.me.ownHomeHint")} onPress={() => void openWebPage(webPages.ownHome)} testID="painter-own-home" />
        </ListGroup>
      ) : null}

      <SettingsBody />
    </ColourScreen>
  );
}

/** A painter account with no painter profile behind it: one tap makes it (the server lets it be asked twice). */
function SetUp() {
  const queryClient = useQueryClient();
  const { space } = useTheme();
  const { busy, run } = useSubmit();
  const [error, setError] = useState<string | null>(null);
  const setUp = () =>
    void run(async () => {
      setError(null);
      try {
        queryClient.setQueryData(keys.painterProfile, await painterApi.becomePainter());
      } catch (err) {
        setError(messageFor(err));
      }
    });
  return (
    <Card testID="profile-missing">
      <View style={{ gap: space.md }}>
        <Banner tone="info" title={t("painter.me.missingTitle")} message={t("painter.me.missingBody")} />
        {error ? <Banner tone="danger" message={error} /> : null}
        <Button label={t("painter.me.setUp")} loading={busy} onPress={setUp} testID="profile-set-up" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  camera: { position: "absolute", right: -2, bottom: -2, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
