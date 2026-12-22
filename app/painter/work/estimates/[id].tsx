import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { workApi, type Estimate, type EstimateStatus } from "@/api/endpoints/work";
import { keys } from "@/api/query-keys";
import { Banner, BigChoice, Button, Card, ColourScreen, ErrorState, Fact, ListGroup, ListRow, SectionHeader, Skeleton, Text, useToast, type BigChoiceTone, type IconName } from "@/components/ui";
import { env } from "@/config/env";
import { useEstimate } from "@/features/work/use-work";
import { estimateStatus, whatsappUrl } from "@/features/work/words";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

const ANSWERS: { status: EstimateStatus; icon: IconName; tone: BigChoiceTone }[] = [
  { status: "OPEN", icon: "clock", tone: "sun" },
  { status: "ACCEPTED", icon: "check", tone: "success" },
  { status: "DECLINED", icon: "x", tone: "danger" },
];
const UNIT: Record<string, string> = { SQ_FT: "sq ft", R_FT: "running ft", PIECE: "pcs", DAY: "days", JOB: "job" };

/**
 * P16 · Estimate. Web reference:
 * HueVistaaPainter app/(app)/(painter)/estimates/[estimateId]/estimate-screen.tsx.
 *
 * One estimate as the customer reads it — or, once it is the final bill, the bill: the total, what
 * the customer said, the rooms and the work line by line. It goes to the customer on WhatsApp, with
 * the link to accept it when there is one; the painter says what the customer answered at the door;
 * it is changed on the painter website.
 */
export default function EstimateScreen() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const { space } = useTheme();
  const estimate = useEstimate(id);
  if (estimate.data) return <Opened e={estimate.data} refetch={() => estimate.refetch()} />;
  return (
    <ColourScreen hue="estimates" ghost="estimate" back="/painter/work/estimates" title={t("work.estimatesLabel")}>
      {estimate.isPending ? (
        <View style={{ gap: space.md }} testID="estimate-loading">
          <Skeleton height={120} radius={20} />
          <Skeleton height={200} radius={20} />
        </View>
      ) : (
        <ErrorState error={estimate.error} onRetry={() => void estimate.refetch()} />
      )}
    </ColourScreen>
  );
}

function Opened({ e, refetch }: { e: Estimate; refetch: () => Promise<unknown> }) {
  const { hues, space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [sending, setSending] = useState<EstimateStatus | null>(null);
  const pull = usePullToRefresh(refetch);
  const h = hues.estimates;
  const billed = e.billNo != null && Boolean(e.billedAt);
  const owed = e.balancePaise ?? e.totalPaise;
  const link = e.shareToken ? `${env.painterOrigin}/e/${e.shareToken}` : null;
  const message = [
    t("work.estimates.message", { n: e.estimateNo, customer: e.customerName, total: formatRupees(billed ? owed : e.totalPaise) }),
    ...e.lines.map((l) => `• ${l.name}: ${formatRupees(l.amountPaise)}`),
    link ? t("work.estimates.linkLine", { link }) : "",
  ]
    .filter(Boolean)
    .join("\n");

  const setStatus = async (status: EstimateStatus) => {
    if (sending || status === e.status) return;
    setSending(status);
    try {
      queryClient.setQueryData(keys.workEstimate(e.id), await workApi.setEstimateStatus(e.id, status));
      void queryClient.invalidateQueries({ queryKey: keys.workEstimates, exact: true }).catch(() => {});
    } catch (err) {
      toast.show(messageFor(err, t("work.estimates.saveFailed")), "error");
    } finally {
      setSending(null);
    }
  };

  return (
    <ColourScreen
      hue="estimates"
      ghost="estimate"
      back="/painter/work/estimates"
      eyebrow={billed ? t("work.estimates.bill", { n: e.billNo! }) : t("work.estimates.number", { n: e.estimateNo })}
      title={e.customerName}
      lede={e.siteAddress}
      head={
        <View accessible>
          <Text variant="figure" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit>
            {formatRupees(billed ? owed : e.totalPaise)}
          </Text>
          <Text variant="small" color={h.blockSoft}>
            {billed ? t("work.estimates.balance") : t("work.estimates.total")}
          </Text>
        </View>
      }
      overlap={
        billed ? undefined : (
          <Card>
            <Text variant="painterStrong">{t("work.estimates.answer")}</Text>
            <View style={[styles.answers, { gap: space.xs }]} accessibilityRole="radiogroup">
              {ANSWERS.map(({ status, icon, tone }) => (
                <BigChoice key={status} icon={icon} tone={tone} label={estimateStatus(status)} selected={e.status === status} busy={sending === status} disabled={sending !== null} onPress={() => void setStatus(status)} testID={`answer-${status}`} />
              ))}
            </View>
          </Card>
        )
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      footer={<Button variant="whatsapp" icon="whatsapp" label={t("work.estimates.sendWhatsApp")} onPress={() => void Linking.openURL(whatsappUrl(message, e.customerPhone))} testID="estimate-whatsapp" />}
    >
      {e.customerAnsweredAt ? (
        <Banner
          tone={e.status === "ACCEPTED" ? "success" : e.status === "DECLINED" ? "danger" : "info"}
          icon="message"
          title={`${t("work.estimates.customerSaid", { name: e.customerName, date: formatServerDate(e.customerAnsweredAt) })}: ${estimateStatus(e.status)}`}
          message={e.customerNote ? t("work.estimates.customerNote", { note: e.customerNote }) : undefined}
          testID="estimate-answer"
        />
      ) : null}

      <ListGroup title={t("work.estimates.work")}>
        {e.lines.map((l, i) => (
          <ListRow
            key={l.id ?? `${l.name}-${i}`}
            icon="roller"
            hue="estimates"
            title={l.name}
            detail={`${l.qty.toLocaleString("en-IN", { maximumFractionDigits: 2 })} ${UNIT[l.unit] ?? ""} · ${l.withMaterial ? t("work.estimates.withMaterial") : t("work.estimates.labourOnly")}`}
            value={formatRupees(l.amountPaise)}
            valueTone="default"
          />
        ))}
      </ListGroup>

      <Card testID="estimate-total">
        {e.discountPaise > 0 ? (
          <>
            <Fact label={t("work.estimates.subtotal")} value={formatRupees(e.subtotalPaise)} />
            <Fact label={t("work.estimates.discount")} value={`− ${formatRupees(e.discountPaise)}`} tone="success" />
          </>
        ) : null}
        <Fact label={t("work.estimates.total")} value={formatRupees(e.totalPaise)} strong />
        {billed ? (
          <>
            <Fact label={t("work.estimates.paid")} value={`− ${formatRupees(e.receivedPaise ?? 0)}`} />
            <Fact label={t("work.estimates.balance")} value={formatRupees(owed)} strong />
          </>
        ) : null}
      </Card>

      {e.rooms.length > 0 ? (
        <ListGroup title={t("work.estimates.rooms")}>
          {e.rooms.map((r, i) => (
            <ListRow
              key={r.id ?? `${r.name}-${i}`}
              icon="room"
              title={r.name}
              detail={t("work.estimates.walls", { walls: Math.round(r.wallsSqFt), ceiling: Math.round(r.ceilingSqFt) })}
            />
          ))}
        </ListGroup>
      ) : null}

      {e.note ? (
        <View style={{ gap: space.xxs }}>
          <SectionHeader title={t("work.estimates.note")} />
          <Text variant="painterBody" tone="soft">
            {e.note}
          </Text>
        </View>
      ) : null}

      <ListGroup>
        {e.customerPhone ? (
          <ListRow icon="phone" hue="customers" title={t("work.estimates.customerMobile", { name: e.customerName })} onPress={() => void Linking.openURL(`tel:${e.customerPhone}`)} testID="estimate-call" />
        ) : null}
        <ListRow icon="edit" hue="estimates" title={t("work.estimates.edit")} onPress={() => void openWebPage(`${env.painterOrigin}/estimates/${e.id}`)} testID="estimate-edit" />
      </ListGroup>
    </ColourScreen>
  );
}

const styles = StyleSheet.create({
  answers: { flexDirection: "row" },
});
