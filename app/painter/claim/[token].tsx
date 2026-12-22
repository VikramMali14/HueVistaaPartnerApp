import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { isApiError, messageFor } from "@/api/errors";
import { rewardsApi, type RewardClaim, type RewardClaimedBy, type RewardScan } from "@/api/endpoints/rewards";
import { claimChanges, keys } from "@/api/query-keys";
import { Banner, Button, Card, Coin, ColourScreen, CountUp, Fact, IconTile, Skeleton, Text } from "@/components/ui";
import { PaintSplash } from "@/features/painter/PaintSplash";
import { claimLanded, nextReward, points } from "@/features/painter/points";
import { rewardTokenFrom } from "@/features/painter/reward-token";
import { useCatalogue } from "@/features/painter/use-painter";
import { VoucherTicket } from "@/features/painter/VoucherTicket";
import { t } from "@/i18n";
import { announce } from "@/lib/announce";
import { formatServerDate } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

/**
 * P6 · Claim a board. Web reference: HueVistaaPainter components/app/claim-panel.tsx.
 *
 * What the board is worth to this painter (it reserves nothing), and Claim. A board pays
 * once — to whoever scans it first, a painter or the shop — so a board somebody already took
 * says who, when and for how many points, in the painter's language ("Scanned by"). Any other
 * reason it can't pay is the server's own sentence — expired, not a bought room, not
 * finished. Claimed: the coin lands in a splash of paint and the points count up, with the new
 * balance, felt and said — and the voucher they go towards.
 *
 * Claiming has no request key: asked twice, the second is refused with the words used when
 * another painter won. So a claim that got no answer is never simply asked again — the
 * board and the wallet are read, and a board-scan credit of these points made since the ask
 * is this claim, landed.
 */
export default function ClaimBoard() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { hues, space } = useTheme();
  const { token: raw } = useLocalSearchParams<{ token: string }>();
  const token = rewardTokenFrom(typeof raw === "string" ? raw : "") ?? "";
  const scan = useQuery({
    queryKey: keys.boardScan(token),
    queryFn: () => rewardsApi.scan(token),
    enabled: Boolean(token),
    staleTime: 0,
    // A refusal is an answer: only a lost connection is worth asking again.
    retry: (failures, err) => !(isApiError(err) && err.kind === "http" && err.status < 500) && failures < 2,
  });
  const claiming = useSubmit();
  const [claimed, setClaimed] = useState<RewardClaim | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Claimed: felt as well as seen, and said (once).
  useEffect(() => {
    if (!claimed) return;
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    announce(t("painter.claim.newBalance", { points: points(claimed.balance) }));
  }, [claimed]);

  const scanAnother = () => {
    const to = "/painter/scan" as Href;
    if (router.canDismiss()) router.dismissTo(to);
    else router.replace(to);
  };
  const done = () => {
    const to = "/painter" as Href;
    if (router.canDismiss()) router.dismissTo(to);
    else router.replace(to);
  };

  const claim = (board: RewardScan) =>
    void claiming.run(async () => {
      setClaimError(null);
      const askedAt = Date.now();
      try {
        const result = await rewardsApi.claim(token);
        setClaimed(result);
      } catch (err) {
        if (isApiError(err) && err.kind === "http" && err.status < 500) {
          // Refused: the board as it stands now says why (once — not again in a banner,
          // unless it still looks claimable, when the refusal's own sentence is the news).
          const now = await scan.refetch();
          if (!now.data || now.data.claimable) setClaimError(messageFor(err));
          return;
        }
        // No answer: did it land? Never asked again blind.
        try {
          const [wallet, now] = await Promise.all([
            queryClient.fetchQuery({ queryKey: keys.painterWallet, queryFn: rewardsApi.wallet, staleTime: 0 }),
            queryClient.fetchQuery({ queryKey: keys.boardScan(token), queryFn: () => rewardsApi.scan(token), staleTime: 0 }),
          ]);
          // A board that still reads as claimable hasn't paid this painter, whatever else
          // landed meanwhile (another board's points look the same in the statement) — nor
          // has a board the server says somebody ELSE took.
          const someoneElse = now.claimedBy != null && !now.claimedBy.yours;
          const landed = now.claimable || someoneElse ? null : claimLanded(wallet, board.points, askedAt);
          if (landed) {
            setClaimed({ projectId: board.projectId, role: "PAINTER", pointsAwarded: landed.points, balance: wallet.balance, claimedAt: landed.createdAt });
            return;
          }
          // The server names this painter as the one who took it: it landed, even if the
          // statement has not caught up yet.
          if (now.claimedBy?.yours) {
            setClaimed({
              projectId: board.projectId,
              role: "PAINTER",
              pointsAwarded: now.claimedBy.points,
              balance: wallet.balance,
              claimedAt: now.claimedBy.claimedAt ?? new Date().toISOString(),
            });
            return;
          }
          if (now.claimable) setClaimError(t("painter.claim.unanswered"));
        } catch {
          setClaimError(t("painter.claim.unansweredUnknown"));
        }
      } finally {
        for (const key of claimChanges) void queryClient.invalidateQueries({ queryKey: key }).catch(() => {});
      }
    });

  if (claimed) return <Landed claimed={claimed} onScanAnother={scanAnother} onDone={done} />;

  if (!token) {
    return (
      <ColourScreen
        hue="plain"
        ghost="scan"
        back="/painter/scan"
        title={t("painter.claim.badLink")}
        footer={<Button variant="sun" icon="scan" label={t("painter.claim.openScanner")} onPress={scanAnother} />}
      >
        <Text variant="painterBody" tone="soft">
          {t("painter.scan.where")}
        </Text>
      </ColourScreen>
    );
  }

  const board = scan.data;
  if (scan.isPending) {
    return (
      <ColourScreen hue="points" ghost="scan" back="/painter/scan" title={t("painter.claim.eyebrow")}>
        <View style={{ gap: space.md }} testID="claim-loading">
          <Skeleton height={28} width="70%" />
          <Skeleton height={140} radius={20} />
        </View>
      </ColourScreen>
    );
  }
  if (!board) {
    // "That code isn't one of ours." — or no connection, with Retry.
    const refused = isApiError(scan.error) && scan.error.kind === "http" && scan.error.status < 500;
    return (
      <ColourScreen
        hue="plain"
        ghost={refused ? "scan" : "cloud-off"}
        back="/painter/scan"
        title={t("painter.claim.eyebrow")}
        footer={
          <>
            {refused ? null : <Button label={t("common.retry")} onPress={() => void scan.refetch()} />}
            <Button variant={refused ? "sun" : "ghost"} icon={refused ? "scan" : undefined} label={t("painter.claim.scanAnother")} onPress={scanAnother} />
          </>
        }
      >
        <Banner tone={refused ? "warning" : "danger"} message={messageFor(scan.error, t("painter.claim.readFailed"))} testID="claim-read-failed" />
      </ColourScreen>
    );
  }

  if (board.claimable) {
    return (
      <ColourScreen
        hue="rewards"
        back="/painter/scan"
        eyebrow={t("painter.claim.eyebrow")}
        title={t("painter.claim.worth", { points: points(board.points) })}
        head={
          <View style={[styles.row, { gap: space.md }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <Coin size={72} />
            <Text variant="figure" color={hues.rewards.blockOn} style={styles.worth}>
              {`+${board.points.toLocaleString("en-IN")}`}
            </Text>
          </View>
        }
        footer={
          <>
            <Button label={t("painter.claim.claim", { points: points(board.points) })} onPress={() => claim(board)} loading={claiming.busy} testID="claim-go" />
            <Button variant="ghost" label={t("painter.claim.notNow")} onPress={scanAnother} disabled={claiming.busy} />
          </>
        }
      >
        {claimError ? <Banner tone="danger" message={claimError} testID="claim-error" /> : null}
        <View style={{ gap: space.md }} testID="claim-preview">
          <Text variant="painterBody" tone="soft" testID="claim-reason">
            {t("painter.claim.worthBody")}
          </Text>
          <Card>
            <Fact label={t("painter.claim.scannedBy")} value={scannedBy(board)} />
            {board.expiresAt ? <Fact label={t("painter.claim.until")} value={formatServerDate(board.expiresAt)} /> : null}
          </Card>
        </View>
      </ColourScreen>
    );
  }

  const taken = Boolean(board.claimedBy) || board.painterClaimed || board.retailerClaimed;
  const byShop = board.claimedBy ? board.claimedBy.role === "RETAILER" : board.retailerClaimed;
  return (
    <ColourScreen
      hue="plain"
      ghost="scan"
      back="/painter/scan"
      eyebrow={t("painter.claim.eyebrow")}
      title={t("painter.claim.nothing")}
      footer={<Button variant="sun" label={t("painter.claim.scanAnother")} icon="scan" onPress={scanAnother} testID="claim-scan-another" />}
    >
      {claimError ? <Banner tone="danger" message={claimError} testID="claim-error" /> : null}
      <View style={{ gap: space.md }} testID="claim-preview">
        {taken ? (
          <Card>
            <View style={[styles.row, { gap: space.md }]}>
              <IconTile icon={byShop ? "shop" : "brush"} hue={byShop ? "shops" : "points"} size={52} solid />
              <View style={styles.fill}>
                <Text variant="small" tone="mute">
                  {t("painter.claim.scannedBy")}
                </Text>
                <Text variant="painterStrong">{scannedBy(board)}</Text>
              </View>
            </View>
          </Card>
        ) : null}
        <Text variant="painterBody" tone="soft" testID="claim-reason">
          {takenText(board)}
        </Text>
        {taken && !board.claimedBy?.yours ? (
          <Text variant="small" tone="mute">
            {t("painter.claim.tip")}
          </Text>
        ) : null}
      </View>
    </ColourScreen>
  );
}

/** The points are the painter's: the whole page in marigold, the coin in a splash of paint, and what they go towards. */
function Landed({ claimed, onScanAnother, onDone }: { claimed: RewardClaim; onScanAnother: () => void; onDone: () => void }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, hues, radius, space } = useTheme();
  const h = hues.rewards;
  const reward = nextReward(useCatalogue().data);
  return (
    <View style={styles.fill} testID="claim-landed" accessibilityLiveRegion="polite">
      <StatusBar style="dark" />
      <LinearGradient colors={h.block} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
        <ScrollView contentContainerStyle={[styles.landed, { paddingTop: insets.top + space.md, paddingHorizontal: space.gutter, paddingBottom: space.lg }]}>
          <PaintSplash />
          <Text variant="title1" color={h.blockOn} align="center" accessibilityRole="header">
            {t("painter.claim.landed")}
          </Text>
          <CountUp value={claimed.pointsAwarded} from={0} variant="figure" color={h.blockOn} format={(n) => `+${Math.round(n).toLocaleString("en-IN")}`} style={styles.big} />
          <Text variant="painterStrong" color={h.blockSoft} align="center">
            {t("painter.claim.newBalance", { points: points(claimed.balance) })}
          </Text>
        </ScrollView>
      </LinearGradient>
      <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.gutter, paddingBottom: insets.bottom + space.sm, gap: space.xs }}>
        {reward ? (
          <View style={{ marginBottom: space.xs }}>
            <VoucherTicket item={reward} onPress={() => router.replace({ pathname: "/painter/reward/[code]", params: { code: reward.code } })} testID="claim-next-reward" />
          </View>
        ) : (
          <Button variant="secondary" icon="voucher" label={t("painter.claim.seeWhatItBuys")} onPress={() => router.replace("/painter/rewards")} />
        )}
        <Button label={t("painter.claim.scanAnother")} icon="scan" onPress={onScanAnother} testID="claim-scan-another" />
        <Button variant="ghost" label={t("painter.claim.done")} onPress={onDone} />
      </View>
    </View>
  );
}

/**
 * Who took a board, as a name: "Ramesh Kumar (painter)", "Sharma Paints (shop)". A board pays
 * once — to whoever scans it first — so this is the line a painter looks for.
 */
function claimant(by: RewardClaimedBy): string {
  const name = by.name?.trim();
  const person = by.person?.trim();
  if (by.role !== "RETAILER") return name ? t("painter.claim.painterNamed", { name }) : t("painter.claim.aPainter");
  if (!name) return person ? t("painter.claim.personAtShop", { person, name: t("painter.claim.aShop") }) : t("painter.claim.aShop");
  return person ? t("painter.claim.personAtShop", { person, name }) : t("painter.claim.shopNamed", { name });
}

/** The "Scanned by" line: who, or nobody yet. An older server only says which side. */
function scannedBy(board: RewardScan): string {
  if (board.claimedBy) return board.claimedBy.yours ? t("painter.claim.you") : claimant(board.claimedBy);
  if (board.painterClaimed) return t("painter.claim.aPainter");
  if (board.retailerClaimed) return t("painter.claim.aShop");
  return t("painter.claim.nobodyYet");
}

/**
 * Why a board can't be claimed. When somebody has taken it, said in the painter's language —
 * who, when, and for how many points; otherwise the server's own sentence.
 */
function takenText(board: RewardScan): string {
  const by = board.claimedBy;
  if (by?.claimedAt) {
    const date = formatServerDate(by.claimedAt);
    return by.yours
      ? t("painter.claim.takenByYou", { date, points: points(by.points) })
      : t("painter.claim.takenByOther", { who: claimant(by), date, points: points(by.points) });
  }
  return board.reason ?? "";
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  worth: { fontSize: 60, lineHeight: 76 },
  landed: { flexGrow: 1, alignItems: "center", justifyContent: "center" },
  big: { fontSize: 68, lineHeight: 84 },
});
