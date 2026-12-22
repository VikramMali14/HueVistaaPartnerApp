import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { useSession } from "@/auth/session";
import { Banner, Button, Card, ColourScreen, FanDeck, IconTile, ListGroup, ListRow, Pill, SectionHeader, Text } from "@/components/ui";
import { messageFor } from "@/api/errors";
import { givenName } from "@/features/account/display-name";
import { HowItWorks } from "@/features/painter/HowItWorks";
import { PainterAvatar } from "@/features/painter/PainterAvatar";
import { expirySentence, expiryWarning, movementLabel, movementLook, nextReward, points, signedPoints } from "@/features/painter/points";
import { PointsFigure, PointsFigureLoading } from "@/features/painter/PointsFigure";
import { ReferralsWaiting } from "@/features/painter/ReferralsWaiting";
import { ScanCard } from "@/features/painter/ScanCard";
import { useCatalogue, usePainterProfile, useReferrals, useWallet } from "@/features/painter/use-painter";
import { VoucherTicket } from "@/features/painter/VoucherTicket";
import { useWorkBooks } from "@/features/work/use-work-books";
import { WorkTiles } from "@/features/work/WorkTiles";
import { env, paymentsMode } from "@/config/env";
import { t } from "@/i18n";
import { daysUntil, formatServerDate, formatServerDateTime } from "@/lib/dates";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/** How close to the end of a year Home starts asking for the renewal. */
const RENEW_NUDGE_DAYS = 30;

/**
 * P1 · Home. Web reference: HueVistaaPainter app/(app)/(painter)/home/dashboard.tsx.
 *
 * The points on a royal block, with the shade card fanned open behind them; Scan, in marigold, laid
 * over its foot; points a customer's purchase earned and that wait to be taken; the painter's own
 * work, a tile for each book; the next voucher the points buy;
 * whether customers nearby can find them; and the latest movements — or, before the first board, how
 * it works, in three pictures.
 *
 * Only HueVistaa Certified painters are shown to customers, so a painter who isn't — or
 * whose year ends within a month — is told so. The year is bought on the painter website;
 * the card links there only where the app may send somebody to pay on the website
 * (paymentsMode "web"; the Play build's anti-steering rule forbids it).
 */
export default function PainterHome() {
  const router = useRouter();
  const { hues, space } = useTheme();
  const { profile } = useSession();
  const wallet = useWallet();
  const catalogue = useCatalogue();
  const painter = usePainterProfile();
  const referrals = useReferrals();
  const work = useWorkBooks();
  const pull = usePullToRefresh(() => Promise.all([wallet.refetch(), catalogue.refetch(), painter.refetch(), referrals.refetch(), work.refetch()]));

  const h = hues.points;
  const w = wallet.data;
  const warning = expiryWarning(w);
  const reward = nextReward(catalogue.data);
  const recent = (w?.recentActivity ?? []).slice(0, 3);
  const certified = Boolean(painter.data?.certified);
  const certDaysLeft = daysUntil(painter.data?.certifiedUntil);
  const renewSoon = certified && certDaysLeft !== null && certDaysLeft <= RENEW_NUDGE_DAYS;
  const canBuyHere = paymentsMode() === "web";

  return (
    <ColourScreen
      hue="points"
      title={painterGreeting(givenName(profile))}
      right={
        <Pressable onPress={() => router.push("/painter/profile")} accessibilityRole="button" accessibilityLabel={t("painter.yourAccount")} hitSlop={8} testID="painter-avatar">
          <PainterAvatar />
        </Pressable>
      }
      art={
        <View style={styles.deck}>
          <FanDeck width={176} spread="corner" />
        </View>
      }
      head={
        wallet.isPending ? (
          <PointsFigureLoading testID="painter-wallet-loading" />
        ) : !w ? (
          <View style={[styles.clear, { gap: space.sm }]} accessibilityLiveRegion="polite">
            <Text variant="painterStrong" color={h.blockOn}>
              {t("painter.home.walletFailed")}
            </Text>
            <Text variant="small" color={h.blockSoft}>
              {messageFor(wallet.error)}
            </Text>
            <Button variant="paper" size="sm" block={false} label={t("common.retry")} onPress={() => void wallet.refetch()} />
          </View>
        ) : (
          <View style={[styles.clear, { gap: space.md }]}>
            <PointsFigure
              label={t("painter.home.balance")}
              value={w.balance}
              note={w.lifetimeEarned > 0 ? t("painter.home.earnedSince", { points: points(w.lifetimeEarned) }) : t("painter.home.startEarning")}
              testID="painter-balance"
            />
            <Button
              variant="paper"
              size="sm"
              block={false}
              icon="voucher"
              label={w.balance > 0 ? t("painter.home.spend") : t("painter.home.seeWhatTheyBuy")}
              onPress={() => router.push("/painter/rewards")}
            />
          </View>
        )
      }
      overlap={<ScanCard onScan={() => router.push("/painter/scan")} onUpload={() => router.push("/painter/upload-board")} />}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {warning ? <Banner tone="warning" icon="expired" message={expirySentence(warning)} testID="painter-expiry" /> : null}

      <ReferralsWaiting />

      <WorkTiles work={work} />

      {reward ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title={t("painter.home.rewardHint")} />
          <VoucherTicket
            item={reward}
            canRedeem={w?.canRedeem}
            onPress={() => router.push({ pathname: "/painter/reward/[code]", params: { code: reward.code } })}
            testID="painter-next-reward"
          />
        </View>
      ) : null}

      {painter.data ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title={t("painter.home.customers")} />
          {!certified || renewSoon ? (
            <Card
              onPress={canBuyHere ? () => void openWebPage(`${env.painterOrigin}/certified`) : undefined}
              accessibilityLabel={certified ? t("painter.home.certRenewTitle") : t("painter.home.certTitle")}
            >
              <View style={[styles.line, { gap: space.md }]} testID="painter-certification">
                <IconTile icon="certified" hue="points" size={50} solid />
                <View style={styles.words}>
                  <Text variant="painterStrong">{certified ? t("painter.home.certRenewTitle") : t("painter.home.certTitle")}</Text>
                  <Text variant="small" tone="soft">
                    {certified ? t("painter.home.certRenewBody", { date: formatServerDate(painter.data.certifiedUntil) }) : t("painter.home.certBody")}
                  </Text>
                  {canBuyHere ? (
                    <Text variant="bodyStrong" tone="accent">
                      {certified ? t("painter.home.certRenewAction") : t("painter.home.certAction")}
                    </Text>
                  ) : null}
                </View>
              </View>
            </Card>
          ) : null}
          {painter.data.listedForCustomers ? (
            <Card onPress={() => router.push("/painter/nearby")} accessibilityLabel={`${t("painter.home.listed")}, ${t("painter.home.listedOn")}`}>
              <View style={[styles.line, { gap: space.md }]} testID="painter-listed">
                <IconTile icon="customers" hue="customers" size={50} solid />
                <Text variant="painterStrong" style={styles.words}>
                  {t("painter.home.listed")}
                </Text>
                <View>
                  <Pill label={t("painter.home.listedOn")} tone="success" icon="check" />
                </View>
              </View>
            </Card>
          ) : (
            <Card onPress={() => router.push("/painter/nearby")} accessibilityLabel={`${t("painter.home.nudgeTitle")}. ${t("painter.home.nudgeBody")}`}>
              <View style={[styles.line, { gap: space.md }]} testID="painter-nudge">
                <IconTile icon="customers" hue="customers" size={50} solid />
                <View style={styles.words}>
                  <Text variant="painterStrong">{t("painter.home.nudgeTitle")}</Text>
                  <Text variant="small" tone="soft">
                    {t("painter.home.nudgeBody")}
                  </Text>
                  <Text variant="bodyStrong" tone="accent">
                    {t("painter.home.nudgeAction")}
                  </Text>
                </View>
              </View>
            </Card>
          )}
        </View>
      ) : null}

      {w && recent.length === 0 ? <HowItWorks /> : null}
      {w && recent.length > 0 ? (
        <View style={{ gap: space.sm }}>
          <SectionHeader title={t("painter.home.recent")} actionLabel={t("painter.home.everything")} onAction={() => router.push("/painter/points")} />
          <ListGroup>
            {recent.map((row) => (
              <ListRow
                key={row.id}
                {...movementLook(row)}
                title={movementLabel(row)}
                detail={formatServerDateTime(row.createdAt)}
                value={signedPoints(row.points)}
                valueTone={row.points >= 0 ? "success" : "default"}
              />
            ))}
          </ListGroup>
        </View>
      ) : null}
    </ColourScreen>
  );
}

/** "Hello, Ramesh" — or "Your account" while the name is still the stand-in one. */
function painterGreeting(name: string | null): string {
  const first = name?.trim().split(/\s+/)[0];
  return first ? t("painter.hello", { name: first }) : t("painter.yourAccount");
}

const styles = StyleSheet.create({
  // Out of the corner, its pin behind the page; the words beside it keep clear.
  deck: { position: "absolute", right: -18, bottom: 60 },
  clear: { paddingRight: 122 },
  line: { flexDirection: "row", alignItems: "center" },
  words: { flex: 1, gap: 2 },
});
