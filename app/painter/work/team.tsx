import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { workApi, type CrewDay, type CrewRegister } from "@/api/endpoints/work";
import { keys } from "@/api/query-keys";
import { Avatar, Button, Card, ColourScreen, EmptyState, ErrorState, IconTile, ListGroup, ListRow, Pill, SectionHeader, Skeleton, Text, useToast } from "@/components/ui";
import { env } from "@/config/env";
import { DaySwitch } from "@/features/work/DaySwitch";
import { MarkButtons, MarkCounts, MARKS, type Mark } from "@/features/work/Marks";
import { useRegister, useWages } from "@/features/work/use-work";
import { dayStatus, todayInIndia } from "@/features/work/words";
import { notMarkedLine } from "@/features/work/WorkTiles";
import { t } from "@/i18n";
import { buzz } from "@/lib/haptics";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useTheme } from "@/theme";

/** How many came, came for half a day, or didn't — as marked, or as the day counts by itself. */
function countMarks(members: CrewDay[]): Record<Mark, number> {
  const counts = { PRESENT: 0, HALF_DAY: 0, ABSENT: 0 };
  for (const m of members) for (const mark of MARKS) if (m.status === mark) counts[mark] += 1;
  return counts;
}

/**
 * P14 · Team. Web reference: HueVistaaPainter app/(app)/(painter)/team.
 *
 * Who came today: each person with three big marks, saved as they are pressed, or everyone left
 * marked present in one go. The days before are a press away, for a day that was forgotten. Under
 * it, this month's wages: what each is owed, or the advance they have still to work off.
 */
export default function Team() {
  const { space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const today = todayInIndia();
  const [day, setDay] = useState(today);
  const register = useRegister(day);
  const wages = useWages();
  const [busy, setBusy] = useState<string | null>(null);
  const pull = usePullToRefresh(() => Promise.all([register.refetch(), wages.refetch()]));

  const put = (next: CrewRegister) => queryClient.setQueryData(keys.workRegister(day), next);
  const changed = () => void queryClient.invalidateQueries({ queryKey: keys.workWages }).catch(() => {});

  const mark = async (memberId: string, status: Mark) => {
    const now = register.data;
    if (!now) return;
    buzz.select();
    setBusy(memberId);
    // Shown as tapped at once; put back as it was if it isn't saved.
    put({
      ...now,
      members: now.members.map((m) => (m.memberId === memberId ? { ...m, status, auto: false } : m)),
      notMarked: now.members.filter((m) => m.memberId !== memberId && (m.status == null || m.auto)).length,
    });
    try {
      const saved = await workApi.mark(day, memberId, status);
      queryClient.setQueryData<CrewRegister>(keys.workRegister(day), (cur) =>
        cur ? { ...cur, members: cur.members.map((m) => (m.memberId === memberId ? saved : m)) } : cur,
      );
      changed();
    } catch (err) {
      put(now);
      toast.show(messageFor(err, t("work.team.saveFailed")), "error");
    } finally {
      setBusy(null);
    }
  };

  const markRest = async () => {
    setBusy("rest");
    try {
      put(await workApi.markRest(day, "PRESENT"));
      buzz.success();
      changed();
    } catch (err) {
      toast.show(messageFor(err, t("work.team.saveFailed")), "error");
    } finally {
      setBusy(null);
    }
  };

  const r = register.data;
  const w = wages.data;
  const someone = (r?.members.length ?? 0) > 0;

  let people;
  if (register.isPending) {
    people = (
      <View style={{ gap: space.sm }} testID="team-loading">
        <Skeleton height={148} radius={20} />
        <Skeleton height={148} radius={20} />
      </View>
    );
  } else if (!r) {
    people = <ErrorState error={register.error} onRetry={() => void register.refetch()} />;
  } else if (!someone) {
    people = (
      <EmptyState
        icon="team"
        hue="team"
        title={t("work.team.empty")}
        body={t("work.team.emptyBody")}
        actionLabel={t("work.team.addOnWebsite")}
        onAction={() => void openWebPage(`${env.painterOrigin}/team/people`)}
      />
    );
  } else {
    people = (
      <View style={{ gap: space.sm }}>
        <SectionHeader title={t("work.team.whoCame")} />
        {r.members.map((m) => (
          <Person key={m.memberId} member={m} disabled={busy !== null} onMark={(status) => void mark(m.memberId, status)} />
        ))}
      </View>
    );
  }

  return (
    <ColourScreen
      hue="team"
      ghost="team"
      back="/painter"
      title={t("work.team.title")}
      head={
        <View style={{ gap: space.md }}>
          <DaySwitch day={day} today={today} onChange={setDay} hue="team" />
          {someone && r ? <MarkCounts counts={countMarks(r.members)} hue="team" /> : null}
        </View>
      }
      overlap={
        r && someone ? (
          <Card>
            <View style={[styles.row, { gap: space.sm }]}>
              {r.notMarked > 0 ? <IconTile icon="clock" hue="rewards" size={48} /> : <IconTile icon="check" hue="customers" size={48} solid />}
              <Text variant="painterStrong" style={styles.fill} testID="team-not-marked">
                {r.notMarked === 0 ? t("work.team.allMarked") : notMarkedLine(r.notMarked)}
              </Text>
            </View>
            {r.notMarked > 0 ? (
              <Button icon="present" label={t("work.team.markRest")} loading={busy === "rest"} disabled={busy !== null} onPress={() => void markRest()} testID="mark-rest" />
            ) : null}
          </Card>
        ) : undefined
      }
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {people}

      {w && w.members.length > 0 ? (
        <View style={{ gap: space.sm }} testID="team-wages">
          <SectionHeader title={t("work.team.wagesTitle")} lead={w.totalDuePaise > 0 ? t("work.team.totalDue", { amount: formatRupees(w.totalDuePaise) }) : undefined} />
          <ListGroup>
            {w.members.map((row) => (
              <ListRow
                key={row.memberId}
                lead={<Avatar name={row.name} hue="team" size={40} />}
                title={row.name}
                detail={row.paidDays === 1 ? t("work.team.dayOne") : t("work.team.days", { n: row.paidDays })}
                value={
                  row.balancePaise > 0
                    ? t("work.team.due", { amount: formatRupees(row.balancePaise) })
                    : row.balancePaise < 0
                      ? t("work.team.advanceLeft", { amount: formatRupees(-row.balancePaise) })
                      : t("work.team.settled")
                }
                valueTone={row.balancePaise > 0 ? "default" : row.balancePaise < 0 ? "sun" : "success"}
              />
            ))}
          </ListGroup>
        </View>
      ) : null}

      {someone ? (
        <ListGroup title={t("work.onWebsite")}>
          <ListRow icon="users" hue="team" title={t("work.team.more")} onPress={() => void openWebPage(`${env.painterOrigin}/team/people`)} testID="team-people" />
          <ListRow icon="leave" hue="team" title={t("work.team.moreDay")} onPress={() => void openWebPage(`${env.painterOrigin}/team`)} testID="team-leave" />
        </ListGroup>
      ) : null}
    </ColourScreen>
  );
}

/** One person of the team, and their day. */
function Person({ member: m, disabled, onMark }: { member: CrewDay; disabled: boolean; onMark: (status: Mark) => void }) {
  const { space } = useTheme();
  // Leave, a week off and a holiday are set on the website: none of the three marks is one, so its word stands beside the name.
  const off = m.status && !m.auto && !MARKS.some((s) => s === m.status) ? dayStatus(m.status) : null;
  return (
    <Card testID={`member-${m.memberId}`} style={{ padding: space.md }}>
      <View style={[styles.row, { gap: space.sm }]}>
        <Avatar name={m.name} hue="team" size={46} />
        <View style={styles.fill}>
          <Text variant="painterStrong">{m.name}</Text>
          {m.auto && m.status ? (
            <Text variant="small" tone="mute">
              {t("work.team.counted", { status: dayStatus(m.status) })}
            </Text>
          ) : null}
          {m.siteName ? (
            <Text variant="small" tone="mute">
              {t("work.team.site", { site: m.siteName })}
            </Text>
          ) : null}
        </View>
        {off ? (
          <View>
            <Pill icon="leave" label={off} />
          </View>
        ) : null}
      </View>
      <MarkButtons name={m.name} memberId={m.memberId} value={m.auto ? null : (m.status ?? null)} disabled={disabled} onMark={onMark} />
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1 },
});
