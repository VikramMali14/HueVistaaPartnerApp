import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { messageFor } from "@/api/errors";
import { rewardsApi, type Redemption } from "@/api/endpoints/rewards";
import { keys, redeemChanges } from "@/api/query-keys";
import { BackButton, Banner, Button, Card, ColourScreen, ConfirmSheet, EmptyState, ErrorState, Fact, Screen, Skeleton, Steps, Text } from "@/components/ui";
import { points, rewardBody, rewardStatus, rewardTitle, vouchersOf } from "@/features/painter/points";
import { isUnanswered, RequestKey } from "@/features/painter/redeem";
import { useCatalogue, usePainterProfile, useWallet } from "@/features/painter/use-painter";
import { VoucherTicket } from "@/features/painter/VoucherTicket";
import { t } from "@/i18n";
import { useSubmit } from "@/lib/use-submit";
import { displayPhone } from "@/lib/validation";
import { useTheme } from "@/theme";

/**
 * P9 · One voucher. Web reference: HueVistaaPainter app/(app)/(painter)/rewards/redeem-sheet.tsx.
 *
 * What it is worth and what it costs, what is left after, and what happens once it is redeemed: the
 * points come off, the team rings, the voucher comes to the mobile. Redeeming is one request that
 * spends the points; its key is kept for this item until a redemption comes back, so pressing again
 * after an answer that never came is the same redemption, never a second (redeem.ts). Done: P11.
 *
 * Held back, with the reason, when: there's no confirmed mobile (→ S4), the balance is
 * short, it's out of stock, or the account isn't a painter's.
 */
export default function RewardDetail() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { space } = useTheme();
  const { code = "" } = useLocalSearchParams<{ code: string }>();
  const catalogue = useCatalogue();
  const wallet = useWallet();
  const painter = usePainterProfile();
  const redeeming = useSubmit();
  const requestKey = useRef(new RequestKey()).current;
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only what is on offer: a gift the catalogue holds for later isn't, whatever link leads to it.
  const item = vouchersOf(catalogue.data).find((i) => i.code === code) ?? null;
  const phone = painter.data?.phoneVerified ? painter.data.phone : null;
  const phoneKnown = painter.isSuccess;

  if (!item) {
    return (
      <Screen>
        <BackButton fallback="/painter/rewards" />
        {catalogue.isPending ? (
          <View style={{ gap: space.md, marginTop: space.lg }} testID="reward-loading">
            <Skeleton height={30} width="70%" />
            <Skeleton height={128} radius={20} />
          </View>
        ) : catalogue.isError && !catalogue.data ? (
          <ErrorState error={catalogue.error} onRetry={() => void catalogue.refetch()} />
        ) : (
          <EmptyState icon="voucher" hue="rewards" title={t("painter.reward.notFound")} actionLabel={t("painter.reward.back")} onAction={() => router.replace("/painter/rewards")} />
        )}
      </Screen>
    );
  }

  const title = rewardTitle(item.title);
  const balance = wallet.data?.balance;
  const status = rewardStatus(item, wallet.data?.canRedeem);
  // Only once the wallet and profile have answered: never offered on a guess.
  const canPress = item.inStock && item.affordable && wallet.data?.canRedeem === true && phoneKnown && Boolean(phone);

  const redeem = () =>
    void redeeming.run(async () => {
      setError(null);
      let done: Redemption | null = null;
      try {
        done = await rewardsApi.redeem(item.code, requestKey.current());
        requestKey.settled();
      } catch (err) {
        // No answer: it may have gone through. The same key, pressed again, can't spend twice.
        setError(isUnanswered(err) ? t("painter.reward.unanswered") : messageFor(err, t("painter.reward.failed")));
        // A refusal can mean the phone or the stock changed: read them again.
        void painter.refetch();
        void catalogue.refetch();
        return;
      } finally {
        for (const key of redeemChanges) void queryClient.invalidateQueries({ queryKey: key }).catch(() => {});
      }
      // The voucher reads from the list (there's no read of one): put it there first.
      queryClient.setQueryData<Redemption[]>(keys.painterRedemptions, (list) => [done!, ...(list ?? []).filter((r) => r.id !== done!.id)]);
      setConfirming(false);
      router.replace({ pathname: "/painter/voucher/[id]", params: { id: done.id, fresh: "1" } });
    });

  return (
    <ColourScreen
      hue="rewards"
      ghost="voucher"
      back="/painter/rewards"
      title={title}
      lede={rewardBody(item)}
      overlap={<VoucherTicket item={item} canRedeem={wallet.data?.canRedeem} said={t("painter.reward.costs")} testID="reward-facts" />}
      footer={
        <View style={{ gap: space.xs }}>
          {phoneKnown && !phone ? (
            <Banner tone="warning" icon="phone" message={t("painter.reward.noPhone")} testID="reward-no-phone">
              <Button variant="ghost" size="sm" block={false} label={t("painter.rewards.addMobile")} onPress={() => router.push("/mobile-number")} />
            </Banner>
          ) : null}
          <Button
            icon={canPress ? "voucher" : undefined}
            label={canPress ? t("painter.reward.redeem", { points: points(item.pointsCost) }) : status.text}
            onPress={() => {
              setError(null);
              setConfirming(true);
            }}
            disabled={!canPress}
            testID="reward-redeem"
          />
        </View>
      }
    >
      {balance !== undefined || item.stock != null ? (
        <Card>
          {balance !== undefined ? <Fact label={t("painter.rewards.balance")} value={points(balance)} /> : null}
          {balance !== undefined && item.affordable ? <Fact label={t("painter.reward.after")} value={points(balance - item.pointsCost)} /> : null}
          {/* No count is shown for a shelf with no limit: there's nothing to say about it. */}
          {item.stock != null ? <Fact label={t("painter.reward.stock")} value={item.stock > 0 ? t("painter.reward.stockLeft", { n: item.stock }) : t("painter.rewards.outOfStock")} /> : null}
        </Card>
      ) : null}

      <View style={{ gap: space.sm }}>
        <Text variant="title3" accessibilityRole="header">
          {t("painter.reward.nextTitle")}
        </Text>
        <Card>
          <Steps
            steps={[
              { icon: "points", hue: "points", title: t("painter.reward.step1"), body: t("painter.reward.step1Body", { points: points(item.pointsCost) }) },
              { icon: "phone", hue: "customers", title: t("painter.reward.step2"), body: phone ? t("painter.reward.step2Body", { phone: displayPhone(phone) }) : t("painter.reward.step2Plain") },
              { icon: "voucher", hue: "rewards", title: t("painter.reward.step3"), body: t("painter.reward.step3Body") },
            ]}
          />
        </Card>
      </View>

      {error && !confirming ? <Banner tone="danger" message={error} testID="reward-error" /> : null}

      <ConfirmSheet
        visible={confirming}
        title={t("painter.reward.confirmTitle", { title })}
        body={phone ? t("painter.reward.confirmCall", { phone: displayPhone(phone) }) : undefined}
        consequences={[t("painter.reward.confirmSpend", { points: points(item.pointsCost) }), t("painter.reward.confirmFinal")]}
        confirmLabel={t("painter.reward.redeem", { points: points(item.pointsCost) })}
        loading={redeeming.busy}
        error={error}
        onConfirm={redeem}
        onCancel={() => setConfirming(false)}
        testID="redeem-sheet"
      />
    </ColourScreen>
  );
}
