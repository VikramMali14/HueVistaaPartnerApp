import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isRefused, messageFor } from "@/api/errors";
import { rewardsApi, type RewardClaim, type RewardClaimedBy, type RewardScan } from "@/api/endpoints/rewards";
import { mayAskAgain } from "@/api/query-client";
import { claimChanges, keys } from "@/api/query-keys";
import { Banner, Button, Card, Coin, ColourScreen, Fact, IconTile, Skeleton, Text } from "@/components/ui";
import { Landed } from "@/features/painter/Landed";
import { useLeaveClaim } from "@/features/painter/leave-claim";
import { claimLanded, points } from "@/features/painter/points";
import { rewardTokenFrom } from "@/features/painter/reward-token";
import { fromServer, t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

/**
 * P6 · Claim a board. Web reference: HueVistaaPainter components/app/claim-panel.tsx.
 *
 * What the board is worth to this painter (it reserves nothing), and Claim. A board pays
 * once — to whoever scans it first, a painter or the shop — so a board somebody already took
 * says who, when and for how many points, in the painter's language ("Scanned by"). A room bought
 * with a certified painter's number has paid that painter already, so its board says whom the
 * points went to. Any other reason it can't pay is the server's own sentence — expired, not a
 * bought room, not finished. Claimed: `Landed`.
 *
 * Claiming has no request key: asked twice, the second is refused with the words used when
 * another painter won. So a claim that got no answer is never simply asked again — the
 * board and the wallet are read, and a board-scan credit of these points made since the ask
 * is this claim, landed.
 */
export default function ClaimBoard() {
  const { scanAnother, done } = useLeaveClaim();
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
    retry: (failures, err) => !isRefused(err) && mayAskAgain(failures, err),
  });
  const claiming = useSubmit();
  const [claimed, setClaimed] = useState<RewardClaim | null>(null);
  const [claimError, setClaimError] = useState<string | null>(null);

  const claim = (board: RewardScan) =>
    void claiming.run(async () => {
      setClaimError(null);
      const askedAt = Date.now();
      try {
        const result = await rewardsApi.claim(token);
        setClaimed(result);
      } catch (err) {
        if (isRefused(err)) {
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

  if (claimed) return <Landed awarded={claimed.pointsAwarded} balance={claimed.balance} onScanAnother={scanAnother} onDone={done} />;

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
    const refused = isRefused(scan.error);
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
  const yours = Boolean(board.claimedBy?.yours);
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
                  {t(board.paidAtSale ? "painter.claim.pointsWentTo" : "painter.claim.scannedBy")}
                </Text>
                <Text variant="painterStrong">{board.paidAtSale && yours ? t("painter.claim.toYou") : scannedBy(board)}</Text>
              </View>
            </View>
          </Card>
        ) : null}
        <Text variant="painterBody" tone="soft" testID="claim-reason">
          {takenText(board)}
        </Text>
        {taken && !yours ? (
          <Text variant="small" tone="mute">
            {t(board.paidAtSale ? "painter.claim.tipNumber" : "painter.claim.tip")}
          </Text>
        ) : null}
      </View>
    </ColourScreen>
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
    // Nobody scanned this one: the painter whose number the room was bought with had its points then.
    if (board.paidAtSale) {
      return by.yours
        ? t("painter.claim.atSaleToYou", { date, points: points(by.points) })
        : t("painter.claim.atSaleToOther", { who: claimant(by), date, points: points(by.points) });
    }
    return by.yours
      ? t("painter.claim.takenByYou", { date, points: points(by.points) })
      : t("painter.claim.takenByOther", { who: claimant(by), date, points: points(by.points) });
  }
  return fromServer(board.reason ?? "");
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center" },
  worth: { fontSize: 60, lineHeight: 76 },
});
