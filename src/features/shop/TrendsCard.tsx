import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { AttendanceTrendMonth } from "@/api/endpoints/shop";
import { Button, Card, Segmented, Skeleton, Text } from "@/components/ui";
import { useShopTrends } from "@/features/shop/use-shop";
import { durationLabel } from "@/features/shop/words";
import { t } from "@/i18n";
import { monthName } from "@/lib/dates";
import { openWebPage, webPages } from "@/lib/open-web";
import { hairline, useTheme } from "@/theme";

export type TrendMeasure = "late" | "absent";

/** "Nov" from "2026-11"; the month as written when it can't be read. */
export function trendMonthLabel(month: string): string {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  return m ? monthName(Number(m[2]) - 1) : month;
}

function count(m: AttendanceTrendMonth, measure: TrendMeasure): number {
  return measure === "late" ? m.late : m.absent;
}

/** One month of a row, said aloud: "Nov: 4 days late", "Dec so far: absent 1 of 6 days", "Oct: not on the staff". */
function cellWords(m: AttendanceTrendMonth, last: boolean, measure: TrendMeasure): string {
  const month = last ? `${trendMonthLabel(m.month)} ${t("shop.trends.soFar")}` : trendMonthLabel(m.month);
  if (!m.worked) return t("shop.trends.cellNotHere", { month });
  if (measure === "absent") return t("shop.trends.cellAbsent", { month, n: m.absent, days: m.workDays });
  return m.late === 1 ? t("shop.trends.cellLateOne", { month }) : t("shop.trends.cellLate", { month, n: m.late });
}

/** A person's row, or everybody's, said aloud as one: the name, then each month. */
export function rowWords(name: string, cells: AttendanceTrendMonth[], measure: TrendMeasure, ownTiming = false): string {
  const months = measure === "late" && ownTiming ? [t("shop.trends.neverLate")] : cells.map((m, i) => cellWords(m, i === cells.length - 1, measure));
  return [name, ...months].join(". ");
}

/** The minutes late over the months shown, in words, where there were any. */
function lateInAll(cells: AttendanceTrendMonth[]): string | null {
  const minutes = cells.reduce((sum, m) => sum + (m.worked ? m.lateMinutes : 0), 0);
  return minutes > 0 ? t("shop.trends.lateInAll", { time: durationLabel(minutes * 60_000) }) : null;
}

/**
 * Coming late and staying away (TeamVistaa's TRENDS), on the phone: the last three months — this one so far — for
 * everybody together and then each person, whoever had most first. Counted as the register counts the month. The
 * website's table, with 6 or 12 months and each cell shaded, is a tap away.
 */
export function TrendsCard({ orgId }: { orgId: string }) {
  const { space } = useTheme();
  const trends = useShopTrends(orgId);
  const [measure, setMeasure] = useState<TrendMeasure>("late");
  const data = trends.data;
  const people = (data?.staff ?? [])
    .map((p) => ({ ...p, total: p.months.reduce((sum, m) => sum + (m.worked ? count(m, measure) : 0), 0) }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));

  return (
    <Card testID="trends" style={{ gap: space.sm }}>
      <Text variant="bodyStrong" accessibilityRole="header">
        {t("shop.trends.title")}
      </Text>
      <Segmented
        options={[
          { value: "late", label: t("shop.trends.late") },
          { value: "absent", label: t("shop.trends.absent") },
        ]}
        value={measure}
        onChange={setMeasure}
        accessibilityLabel={t("shop.trends.count")}
      />
      <Text variant="small" tone="mute">
        {measure === "late" ? t("shop.trends.lateNote") : t("shop.trends.absentNote")}
      </Text>
      {trends.isPending ? (
        <Skeleton height={132} radius={12} />
      ) : !data ? (
        <View style={{ gap: space.xs, alignItems: "flex-start" }}>
          <Text variant="small" tone="danger" testID="trends-failed">
            {t("shop.trends.loadFailed")}
          </Text>
          <Button label={t("common.retry")} variant="secondary" block={false} onPress={() => void trends.refetch()} testID="trends-retry" />
        </View>
      ) : data.staff.length === 0 ? (
        <Text variant="small" tone="mute" testID="trends-nobody">
          {t("shop.trends.nobody")}
        </Text>
      ) : (
        <View>
          {/* Each row says its months aloud; the heading row is for the eye. */}
          <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.name} />
            {data.months.map((m, i) => (
              <View key={m} style={styles.cell}>
                <Text variant="small" tone="soft">
                  {trendMonthLabel(m)}
                </Text>
                {i === data.months.length - 1 ? (
                  <Text variant="caption" tone="mute">
                    {t("shop.trends.soFar")}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
          <TrendRow
            name={t("shop.trends.everybody")}
            notes={[measure === "late" ? lateInAll(data.shop) : null]}
            cells={data.shop}
            measure={measure}
            testID="trends-everybody"
          />
          {people.map((p) => (
            <TrendRow
              key={p.staffId}
              name={p.name}
              notes={[
                p.current ? null : t("shop.trends.left"),
                p.ownTiming ? t("shop.trends.ownTiming") : null,
                measure === "late" && !p.ownTiming ? lateInAll(p.months) : null,
              ]}
              cells={p.months}
              measure={measure}
              ownTiming={p.ownTiming}
              testID={`trends-${p.staffId}`}
            />
          ))}
        </View>
      )}
      <Button
        label={t("shop.trends.more")}
        variant="ghost"
        icon="external-link"
        block={false}
        onPress={() => void openWebPage(webPages.shopAttendanceMonth)}
        testID="trends-website"
      />
    </Card>
  );
}

/** One row: the name (with what to know about them) and a number for each month — a dash where it doesn't apply. */
function TrendRow({
  name,
  notes,
  cells,
  measure,
  ownTiming = false,
  testID,
}: {
  name: string;
  notes: (string | null)[];
  cells: AttendanceTrendMonth[];
  measure: TrendMeasure;
  ownTiming?: boolean;
  testID: string;
}) {
  const { colors } = useTheme();
  const shown = notes.filter(Boolean) as string[];
  return (
    <View accessible accessibilityLabel={rowWords(name, cells, measure, ownTiming)} style={[styles.row, styles.body, { borderTopColor: colors.rule }]} testID={testID}>
      <View style={styles.name}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        {shown.length > 0 ? (
          <Text variant="caption" tone="mute" numberOfLines={2}>
            {shown.join(" · ")}
          </Text>
        ) : null}
      </View>
      {cells.map((m) => {
        const n = count(m, measure);
        const dash = !m.worked || (measure === "late" && ownTiming);
        return (
          <View key={m.month} style={styles.cell}>
            {dash ? (
              <Text tone="mute">—</Text>
            ) : (
              <Text variant={n > 0 ? "bodyStrong" : "body"} tone={n > 0 ? "default" : "mute"}>
                {n}
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minHeight: 44, paddingVertical: 6 },
  body: { borderTopWidth: hairline },
  name: { flex: 1, minWidth: 0, paddingRight: 8, gap: 2 },
  cell: { width: 56, alignItems: "center" },
});
