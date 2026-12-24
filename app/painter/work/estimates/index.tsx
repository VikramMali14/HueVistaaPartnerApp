import { useRouter } from "expo-router";
import { View } from "react-native";

import type { EstimateStatus, EstimateSummary } from "@/api/endpoints/work";
import { Avatar, Button, ColourScreen, EmptyState, ErrorState, ListGroup, ListRow, Pill, Skeleton, type IconName, type PillTone } from "@/components/ui";
import { env } from "@/config/env";
import { useEstimates } from "@/features/work/use-work";
import { estimateStatus } from "@/features/work/words";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

const LOOK: Record<EstimateStatus, { tone: PillTone; icon: IconName }> = {
  OPEN: { tone: "warning", icon: "clock" },
  ACCEPTED: { tone: "success", icon: "check" },
  DECLINED: { tone: "danger", icon: "x" },
};

/**
 * P15 · Estimates. Web reference: HueVistaaPainter app/(app)/(painter)/estimates.
 *
 * The painter's estimates, newest first: the customer, the number and day, the total, and what the
 * customer said to it. A new one is measured and priced on the painter website.
 */
export default function Estimates() {
  const router = useRouter();
  const { space } = useTheme();
  const estimates = useEstimates();
  const pull = usePullToRefresh(() => estimates.refetch());
  const list = estimates.data?.estimates ?? [];
  const waiting = list.filter((e) => e.status === "OPEN").length;
  const newOne = () => void openWebPage(`${env.painterOrigin}/estimates/new`);
  const row = (e: EstimateSummary) => (
    <ListRow
      key={e.id}
      lead={<Avatar name={e.customerName} hue="estimates" size={44} />}
      title={e.customerName}
      detail={`${t("work.estimates.number", { n: e.estimateNo })}\n${formatServerDate(e.createdAt)}`}
      value={formatRupees(e.totalPaise)}
      valueTone="default"
      tag={<Pill label={estimateStatus(e.status)} {...LOOK[e.status]} />}
      spoken={`${e.customerName}, ${formatRupees(e.totalPaise)}, ${estimateStatus(e.status)}`}
      onPress={() => router.push({ pathname: "/painter/work/estimates/[id]", params: { id: e.id } })}
      testID={`estimate-${e.id}`}
    />
  );

  let body;
  if (estimates.isPending) {
    body = (
      <View style={{ gap: space.sm }} testID="estimates-loading">
        <Skeleton height={76} radius={20} />
        <Skeleton height={76} radius={20} />
        <Skeleton height={76} radius={20} />
      </View>
    );
  } else if (!estimates.data) {
    body = <ErrorState error={estimates.error} onRetry={() => void estimates.refetch()} />;
  } else if (list.length === 0) {
    body = <EmptyState icon="estimate" hue="estimates" title={t("work.estimates.empty")} body={t("work.estimates.emptyBody")} actionLabel={t("work.estimates.new")} onAction={newOne} />;
  } else {
    body = <ListGroup>{list.map(row)}</ListGroup>;
  }

  return (
    <ColourScreen
      hue="estimates"
      ghost="estimate"
      back="/painter"
      title={t("work.estimates.title")}
      lede={waiting > 0 ? t(waiting === 1 ? "work.estimates.waitingOne" : "work.estimates.waitingMany", { n: waiting }) : t("work.estimatesHint")}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      footer={list.length > 0 ? <Button icon="plus" label={t("work.estimates.new")} onPress={newOne} testID="estimate-new" /> : undefined}
    >
      {body}
    </ColourScreen>
  );
}
