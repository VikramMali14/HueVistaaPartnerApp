import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { workApi, type CommissionEntry, type CommissionKhata } from "@/api/endpoints/work";
import { keys } from "@/api/query-keys";
import { Card, ColourScreen, ConfirmSheet, CountUp, ErrorState, ListGroup, ListRow, PictureButton, PictureButtons, Pill, SectionHeader, Skeleton, Text, useToast, type PillTone } from "@/components/ui";
import { env } from "@/config/env";
import { PaymentCard } from "@/features/work/PaymentCard";
import { useKhata } from "@/features/work/use-work";
import { rollingRupees, shopTerms } from "@/features/work/words";
import { t, type MessageKey } from "@/i18n";
import { formatDate, serverMoment } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

const WEEK = 7 * 24 * 60 * 60 * 1000;

const ENTRY: Record<CommissionEntry["status"], { word: MessageKey; tone: PillTone }> = {
  PENDING: { word: "work.shops.claimWaiting", tone: "warning" },
  APPROVED: { word: "work.shops.claimAccepted", tone: "success" },
  PARTLY_APPROVED: { word: "work.shops.claimPartly", tone: "success" },
  REJECTED: { word: "work.shops.claimRefused", tone: "danger" },
  CANCELLED: { word: "work.shops.claimWithdrawn", tone: "plain" },
  REVERSED: { word: "work.shops.claimReversed", tone: "plain" },
};

/**
 * P20 · A shop's khata. Web reference:
 * HueVistaaPainter app/(app)/(painter)/shops/[linkId]/khata-screen.tsx.
 *
 * What the shop owes and since when; calling it, reminding it once a week, and sending it a claim;
 * each payment it wrote down, which the painter says arrived or didn't; and the claims and sales in
 * the khata. A claim, with its photos, is sent on the painter website.
 */
export default function Khata() {
  const { linkId = "" } = useLocalSearchParams<{ linkId: string }>();
  const { space } = useTheme();
  const khata = useKhata(linkId);
  if (khata.data) return <Opened k={khata.data} linkId={linkId} refetch={() => khata.refetch()} />;
  return (
    <ColourScreen hue="shops" ghost="shop" back="/painter/work/shops" title={t("work.shopsLabel")}>
      {khata.isPending ? (
        <View style={{ gap: space.md }} testID="khata-loading">
          <Skeleton height={96} radius={20} />
          <Skeleton height={180} radius={20} />
        </View>
      ) : (
        <ErrorState error={khata.error} onRetry={() => void khata.refetch()} />
      )}
    </ColourScreen>
  );
}

function Opened({ k, linkId, refetch }: { k: CommissionKhata; linkId: string; refetch: () => Promise<unknown> }) {
  const { hues, space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const pull = usePullToRefresh(refetch);
  const [busy, setBusy] = useState<string | null>(null);
  const [reminding, setReminding] = useState(false);
  // When the khata was read: a reminder sent in the week before it waits out the week.
  const [readAt] = useState(() => Date.now());
  const h = hues.shops;
  const shop = k.shop;
  const remindedAt = serverMoment(shop.duesRemindedAt);
  const remindedLately = Number.isFinite(remindedAt) && remindedAt > readAt - WEEK;
  const owed = k.balancePaise > 0;

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.workKhata(linkId) }),
      queryClient.invalidateQueries({ queryKey: keys.workShops, exact: true }),
    ]).catch(() => {});
  };

  /** Do it, say so, and read the khata again. False when it wasn't done. */
  const act = async (key: string, work: () => Promise<unknown>, done: string, failed: MessageKey): Promise<boolean> => {
    setBusy(key);
    try {
      await work();
      toast.show(done, "success");
      await refresh();
      return true;
    } catch (err) {
      toast.show(messageFor(err, t(failed)), "error");
      return false;
    } finally {
      setBusy(null);
    }
  };

  // The sheet goes as soon as the shop's answer is in: what is said about it comes under an open one.
  const remind = () =>
    act(
      "remind",
      () => workApi.remind(linkId).finally(() => setReminding(false)),
      t("work.shops.reminded", { shop: shop.shopName }),
      "work.shops.remindFailed",
    );

  const canClaim = shop.status === "ACTIVE";
  const canRemind = owed && !remindedLately;

  return (
    <ColourScreen
      hue="shops"
      ghost="shop"
      back="/painter/work/shops"
      title={shop.shopName}
      lede={[shop.place, shopTerms(shop)].filter(Boolean).join("\n")}
      head={
        <View testID="khata-balance">
          <Text variant="label" color={h.blockSoft}>
            {t("work.shops.dueToYou")}
          </Text>
          <CountUp value={Math.max(0, k.balancePaise)} format={rollingRupees} variant="figure" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit />
          {owed && shop.owedSince ? (
            <Text variant="small" color={h.blockSoft}>
              {t("work.shops.owedSince", { date: formatDate(shop.owedSince) })}
            </Text>
          ) : null}
          {k.balancePaise < 0 ? (
            <Text variant="small" color={h.blockSoft}>
              {t("work.shops.ahead", { amount: formatRupees(-k.balancePaise) })}
            </Text>
          ) : null}
        </View>
      }
      overlap={
        shop.shopPhone || canRemind || canClaim || (owed && remindedLately) ? (
          <Card style={{ padding: space.sm }}>
            <PictureButtons>
              {shop.shopPhone ? <PictureButton icon="phone" hue="customers" label={t("work.shops.callShort")} onPress={() => void Linking.openURL(`tel:${shop.shopPhone}`)} testID="khata-call" /> : null}
              {canRemind ? <PictureButton icon="bell" hue="rewards" label={t("work.shops.remindShort")} onPress={() => setReminding(true)} disabled={busy !== null} testID="khata-remind" /> : null}
              {canClaim ? <PictureButton icon="bill" hue="shops" label={t("work.shops.sendClaim")} onPress={() => void openWebPage(`${env.painterOrigin}/shops/${linkId}/claim`)} testID="khata-claim" /> : null}
            </PictureButtons>
            {owed && remindedLately ? (
              <Text variant="small" tone="mute" align="center" testID="khata-reminded">
                {t("work.shops.remindedOn", { date: formatDate(shop.duesRemindedAt) })}
              </Text>
            ) : null}
          </Card>
        ) : undefined
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {k.payments.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader title={t("work.shops.paymentsTitle")} />
          {k.payments.map((p) => (
            <PaymentCard
              key={p.id}
              payment={p}
              shopName={shop.shopName}
              busy={busy}
              onReceived={() => void act(p.id, () => workApi.received(p.id), t("work.shops.confirmed"), "work.shops.sendFailed")}
              onNotReceived={(note) => act(p.id, () => workApi.notReceived(p.id, note), t("work.shops.saidNot"), "work.shops.sendFailed")}
              onNote={(text) => act(`note-${p.id}`, () => workApi.paymentNote(p.id, text), t("work.shops.sent"), "work.shops.sendFailed")}
            />
          ))}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeader title={t("work.shops.claimsTitle")} />
        {k.entries.length === 0 ? (
          <Text variant="painterBody" tone="soft">
            {t("work.shops.claimsEmpty")}
          </Text>
        ) : (
          <ListGroup>
            {k.entries.map((e) => (
              <ListRow
                key={e.id}
                icon="bill"
                hue="shops"
                title={e.billNo ? t("work.shops.bill", { n: e.billNo }) : t(e.source === "PAINTER_CLAIM" ? "work.shops.yourClaim" : "work.shops.shopSale")}
                detail={[
                  formatDate(e.billDate ?? e.createdAt),
                  e.status === "PARTLY_APPROVED" ? t("work.shops.claimed", { amount: formatRupees(e.claimedPaise) }) : null,
                  e.shopNote,
                ]
                  .filter(Boolean)
                  .join("\n")}
                value={formatRupees(e.approvedPaise ?? e.claimedPaise)}
                valueTone={e.status === "APPROVED" || e.status === "PARTLY_APPROVED" ? "default" : "mute"}
                tag={<Pill label={t(ENTRY[e.status].word)} tone={ENTRY[e.status].tone} />}
              />
            ))}
          </ListGroup>
        )}
      </View>

      <ConfirmSheet
        visible={reminding}
        title={t("work.shops.remindTitle", { shop: shop.shopName })}
        body={t("work.shops.remindHint")}
        confirmLabel={t("work.shops.remindSend")}
        loading={busy === "remind"}
        onConfirm={() => void remind()}
        onCancel={() => setReminding(false)}
        testID="khata-remind-sheet"
      />
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
});
