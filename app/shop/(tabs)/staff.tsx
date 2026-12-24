import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { isSwitchedOff, messageFor } from "@/api/errors";
import { shopApi, type AttendanceStatus, type RegisterDay, type StaffDay } from "@/api/endpoints/shop";
import { keys } from "@/api/query-keys";
import { Avatar, Button, Card, Chip, EmptyState, ErrorState, Icon, IconButton, ListGroup, ListRow, Pill, type PillTone, PressableScale, Screen, Skeleton, Switch, Text, useToast } from "@/components/ui";
import { MarkSheet } from "@/features/shop/MarkSheet";
import { PlacesCard } from "@/features/shop/PlacesCard";
import { useShop } from "@/features/shop/ShopContext";
import { ShopGate } from "@/features/shop/ShopGate";
import { ShopHeader } from "@/features/shop/ShopHeader";
import { SwitchedOff } from "@/features/shop/SwitchedOff";
import { TrendsCard } from "@/features/shop/TrendsCard";
import { useRegister } from "@/features/shop/use-shop";
import {
  AUTO_OUT_CHOICES,
  addDays,
  autoOutLabel,
  canDo,
  dayFromToday,
  dayLabel,
  markNotes,
  outFlagged,
  outWhereLabel,
  statusLabel,
  timeLabel,
  whereLabel,
} from "@/features/shop/words";
import { t } from "@/i18n";
import { buzz } from "@/lib/haptics";
import { openWebPage, webPages } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { hairline, useTheme } from "@/theme";

const TONE: Record<AttendanceStatus, PillTone> = {
  PRESENT: "success",
  HALF_DAY: "accent",
  ABSENT: "danger",
  PAID_LEAVE: "plain",
  HALF_PAID_LEAVE: "plain",
  WEEK_OFF: "plain",
  HOLIDAY: "plain",
};

/**
 * The register, for one day: everybody, with how their day stands — marked in from where (the
 * phone, the shop's fingerprint machine, or a request the owner OKed), at what time, late or not —
 * and the owner's mark on it, a tap away. Everybody not marked yet can be marked present at once.
 * Under it, the places staff mark in from, saved from where the owner stands (not on a shop that
 * marks on its machine), and the setup that lives on the website: the machine and the shop's rules,
 * salary, and piece-work rates. The website's attendance page, on the phone.
 *
 * Where the register is TeamVistaa's (it lists `features`), a person's day also says where they went
 * home from, a mark that reached the register late from a phone with no internet, the marks their
 * phone made by itself, and why their overtime waits, or that the register marked them out at closing
 * time; and the owner can let staff phones mark them by themselves, and choose what happens when
 * somebody forgets to mark going home; and, under the day, see who came late or stayed away most these three months.
 */
export default function ShopStaff() {
  const { space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { shop } = useShop();
  const today = dayFromToday(0);
  const [date, setDate] = useState(today);
  const register = useRegister(shop?.id, date);
  const off = !register.data && isSwitchedOff(register.error);
  const pull = usePullToRefresh(() => register.refetch());
  const [open, setOpen] = useState<StaffDay | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const put = (next: RegisterDay) => {
    if (shop) queryClient.setQueryData<RegisterDay>(keys.register(shop.id, date), next);
  };
  /** The shop's settings changed: the day shown keeps its marks, whatever came in meanwhile. */
  const putSettings = (fields: Partial<RegisterDay>) => {
    if (shop) queryClient.setQueryData<RegisterDay>(keys.register(shop.id, date), (cur) => (cur ? { ...cur, ...fields } : cur));
  };
  const putDay = (day: StaffDay) => {
    if (!shop) return;
    queryClient.setQueryData<RegisterDay>(keys.register(shop.id, date), (cur) =>
      cur ? { ...cur, staff: cur.staff.map((d) => (d.staffId === day.staffId ? day : d)) } : cur,
    );
    // The counts are the server's to work out: read the day again behind the change.
    void queryClient.invalidateQueries({ queryKey: keys.register(shop.id, date) });
    void queryClient.invalidateQueries({ queryKey: keys.shopAlerts });
    void queryClient.invalidateQueries({ queryKey: keys.shopTrends(shop.id) });
  };

  const mark = async (status: AttendanceStatus | null) => {
    if (!shop || !open) return;
    setBusy(open.staffId);
    setProblem(null);
    try {
      const day = await shopApi.mark(shop.id, open.staffId, date, status);
      buzz.success();
      putDay(day);
      setOpen(null);
    } catch (err) {
      buzz.warning();
      setProblem(messageFor(err, t("shop.register.markFailed")));
    } finally {
      setBusy(null);
    }
  };

  const markAll = async () => {
    if (!shop) return;
    setBusy("all");
    try {
      put(await shopApi.markMany(shop.id, date, { status: "PRESENT", onlyUnmarked: true }));
      void queryClient.invalidateQueries({ queryKey: keys.shopTrends(shop.id) });
      buzz.success();
      toast.show(t("shop.register.markAllDone"), "success");
    } catch (err) {
      toast.show(messageFor(err, t("shop.register.markFailed")), "error");
    } finally {
      setBusy(null);
    }
  };

  const switcher = (
    <View style={styles.switcher}>
      <IconButton icon="chevron-left" label={t("shop.register.dayBefore")} onPress={() => setDate((d) => addDays(d, -1))} testID="day-before" />
      <IconButton icon="chevron-right" label={t("shop.register.dayAfter")} onPress={() => setDate((d) => addDays(d, 1))} disabled={date >= today} testID="day-after" />
    </View>
  );

  return (
    <Screen scroll edges={["top"]} onRefresh={pull.onRefresh} refreshing={pull.refreshing} contentStyle={{ gap: space.lg, paddingBottom: space.xxl }}>
      <ShopHeader eyebrow={date === today ? t("shop.register.today") : dayLabel(date)} title={t("shop.register.title")} right={off ? undefined : switcher} />
      <ShopGate>
        {(current) => {
          if (register.isPending) {
            return (
              <View style={{ gap: space.sm }} testID="register-loading">
                <Skeleton height={72} radius={16} />
                <Skeleton height={72} radius={16} />
              </View>
            );
          }
          if (off) return <SwitchedOff part="staff" />;
          if (!register.data) {
            return <ErrorState error={register.error} message={t("shop.register.loadFailed")} onRetry={() => void register.refetch()} />;
          }
          const data = register.data;
          const unmarked = data.counts.NOT_MARKED ?? 0;
          return (
            <>
              {data.staff.length === 0 ? (
                <View style={{ gap: space.md }}>
                  <EmptyState icon="users" title={t("shop.today.noStaff")} />
                  <Button variant="secondary" icon="external-link" label={t("shop.today.addStaff")} onPress={() => void openWebPage(webPages.shopStaff)} />
                </View>
              ) : (
                <View style={{ gap: space.sm }}>
                  {data.holiday ? <Pill label={t("shop.register.holiday", { name: data.holiday })} tone="accent" testID="register-holiday" /> : null}
                  {data.attendanceMethod === "MACHINE" ? (
                    <Text variant="small" tone="mute" testID="register-machine">
                      {t("shop.register.machineNote")}
                    </Text>
                  ) : null}
                  <Text variant="small" tone="mute">
                    {data.unmarkedPresent ? t("shop.register.unmarkedPresent") : t("shop.register.unmarkedAbsent")}
                  </Text>
                  {unmarked > 0 ? (
                    <Button icon="check-circle" label={t("shop.register.markAll")} loading={busy === "all"} disabled={busy !== null} onPress={() => void markAll()} testID="mark-all" />
                  ) : null}
                  {data.staff.map((day) => (
                    <StaffRow
                      key={day.staffId}
                      day={day}
                      onPress={() => {
                        setProblem(null);
                        setOpen(day);
                      }}
                    />
                  ))}
                </View>
              )}
              {canDo(data, "TRENDS") && data.staff.length > 0 ? <TrendsCard orgId={current.id} /> : null}
              {data.attendanceMethod !== "MACHINE" ? (
                <PlacesCard
                  places={data.places}
                  staff={data.staff.map((d) => ({ staffId: d.staffId, staffName: d.staffName }))}
                  features={data.features}
                />
              ) : null}
              {canDo(data, "AUTO") && data.attendanceMethod !== "MACHINE" ? (
                <AutoCard
                  orgId={current.id}
                  on={data.autoAttendance === true}
                  hasPlaces={data.places.length > 0}
                  onSaved={(on) => put({ ...data, autoAttendance: on })}
                />
              ) : null}
              {canDo(data, "FORGOT_OUT") ? (
                <ForgotOutCard
                  orgId={current.id}
                  day={data}
                  onSaved={(next) => putSettings({ outReminder: next.outReminder, autoOutAfterMinutes: next.autoOutAfterMinutes })}
                />
              ) : null}
              <ListGroup title={t("shop.register.onWebsite")}>
                <ListRow icon="settings" title={t("shop.register.rulesLink")} onPress={() => void openWebPage(webPages.shopAttendance)} testID="website-rules" />
                <ListRow
                  icon="calendar"
                  title={t("shop.register.monthLink")}
                  detail={canDo(data, "EXPORTS") ? t("shop.register.toKeepExcel") : t("shop.register.toKeep")}
                  onPress={() => void openWebPage(webPages.shopAttendanceMonth)}
                  testID="website-month"
                />
                <ListRow
                  icon="cash"
                  title={t("shop.register.salaryLink")}
                  detail={canDo(data, "EXPORTS") ? t("shop.register.toKeepExcel") : t("shop.register.toKeep")}
                  onPress={() => void openWebPage(webPages.shopSalary)}
                  testID="website-salary"
                />
                <ListRow icon="package" title={t("shop.register.pieceLink")} onPress={() => void openWebPage(webPages.shopPieceWork)} testID="website-piece" />
              </ListGroup>
            </>
          );
        }}
      </ShopGate>
      <MarkSheet day={open} busy={busy !== null} error={problem} onMark={(status) => void mark(status)} onClose={() => setOpen(null)} />
    </Screen>
  );
}

/**
 * Whether staff phones mark them in on reaching the shop's places and out on leaving (TeamVistaa's AUTO). Off until
 * the owner turns it on; then each person still turns it on on their own phone, in the HueVistaa Staff app.
 */
function AutoCard({ orgId, on, hasPlaces, onSaved }: { orgId: string; on: boolean; hasPlaces: boolean; onSaved: (on: boolean) => void }) {
  const { space } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const choose = async (next: boolean) => {
    setBusy(true);
    try {
      const day = await shopApi.saveAutoAttendance(orgId, next);
      buzz.success();
      onSaved(day.autoAttendance === true);
      toast.show(day.autoAttendance ? t("shop.register.autoOn") : t("shop.register.autoOff"), "success");
    } catch (err) {
      buzz.warning();
      toast.show(messageFor(err, t("shop.register.autoFailed")), "error");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card testID="auto-marks" style={{ gap: space.xs }}>
      <Switch
        label={t("shop.register.autoTitle")}
        note={t("shop.register.autoNote")}
        value={on}
        onValueChange={(next) => void choose(next)}
        disabled={busy}
        testID="auto-marks-switch"
      />
      {on && !hasPlaces ? (
        <Text variant="small" tone="danger" testID="auto-marks-no-places">
          {t("shop.register.autoNoPlaces")}
        </Text>
      ) : null}
    </Card>
  );
}

/**
 * Somebody who forgets to mark going home (TeamVistaa's FORGOT_OUT): reminded by the staff app 15 minutes after
 * closing, unless the owner turns that off; and, if they still never mark it, marked out at closing time a while
 * after — 2 hours unless changed, or never. Both go by the shop's closing time, set on the website. The website's
 * card of the same name, on the phone.
 */
function ForgotOutCard({ orgId, day, onSaved }: { orgId: string; day: RegisterDay; onSaved: (next: RegisterDay) => void }) {
  const { space } = useTheme();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const reminds = day.outReminder !== false;
  const after = day.autoOutAfterMinutes ?? 120;
  // A time set some other way is shown among the choices, chosen.
  const choices = AUTO_OUT_CHOICES.includes(after) ? AUTO_OUT_CHOICES : [...AUTO_OUT_CHOICES, after].sort((a, b) => a - b);

  const save = async (body: { outReminder?: boolean; autoOutAfterMinutes?: number }) => {
    setBusy(true);
    try {
      onSaved(await shopApi.saveForgotOut(orgId, body));
      buzz.success();
      toast.show(t("shop.register.forgotSaved"), "success");
    } catch (err) {
      buzz.warning();
      toast.show(messageFor(err, t("shop.register.forgotFailed")), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card testID="forgot-out" style={{ gap: space.sm }}>
      <Text variant="bodyStrong" accessibilityRole="header">
        {t("shop.register.forgotTitle")}
      </Text>
      {!day.shiftEnd ? (
        <Text variant="small" tone="danger" testID="forgot-out-no-closing">
          {t("shop.register.forgotNoClosing")}
        </Text>
      ) : null}
      <Switch
        label={t("shop.register.forgotRemind")}
        note={t("shop.register.forgotRemindNote")}
        value={reminds}
        onValueChange={(next) => void save({ outReminder: next })}
        disabled={busy}
        testID="forgot-out-remind"
      />
      <View style={{ gap: space.xs }}>
        <Text variant="fieldLabel">{t("shop.register.forgotAfter")}</Text>
        <View style={[styles.chips, { gap: space.xs }]}>
          {choices.map((m) => (
            <Chip
              key={m}
              label={autoOutLabel(m)}
              role="radio"
              selected={after === m}
              disabled={busy}
              onPress={() => {
                if (m === after) return;
                buzz.select();
                void save({ autoOutAfterMinutes: m });
              }}
              testID={`forgot-out-after-${m}`}
            />
          ))}
        </View>
      </View>
      <Text variant="small" tone="mute">
        {t("shop.register.forgotNote")}
      </Text>
    </Card>
  );
}

/** One person on the register: their name, how the day stands, and the facts behind it. */
function StaffRow({ day, onPress }: { day: StaffDay; onPress: () => void }) {
  const { colors, radius, space } = useTheme();
  const inAt = timeLabel(day.checkedInAt);
  const outAt = timeLabel(day.checkedOutAt);
  const where = whereLabel(day);
  const facts = [
    inAt ? t("shop.register.in", { time: inAt }) : null,
    outAt ? t("shop.register.out", { time: outAt }) : null,
    day.late && day.lateMinutes ? t("shop.register.late", { n: day.lateMinutes }) : null,
    day.missedOut ? t("shop.register.missedOut") : null,
    where,
  ].filter(Boolean) as string[];
  const outWhere = outAt ? outWhereLabel(day) : null;
  const notes = markNotes(day);
  const held = day.overtimeStatus === "PENDING" && day.overtimeHeld === true;
  const label = day.status ? statusLabel(day.status) : t("shop.register.notMarked");
  const spoken = [...facts, outWhere, ...notes, held ? t("shop.register.overtimeHeld") : null].filter(Boolean) as string[];
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={`${day.staffName}, ${label}${spoken.length ? `. ${spoken.join(", ")}` : ""}`}
      testID={`staff-${day.staffId}`}
      style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.rule, borderRadius: radius.md, gap: space.sm }]}
    >
      <Avatar name={day.staffName} size={40} />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.line}>
          {/* The status goes under a name it has no room beside. */}
          <Text variant="bodyStrong" style={styles.who} numberOfLines={2}>
            {day.staffName}
          </Text>
          {day.status ? (
            <Pill label={label} tone={TONE[day.status]} testID={`status-${day.staffId}`} />
          ) : (
            <Pill label={label} tone="warning" testID={`status-${day.staffId}`} />
          )}
        </View>
        {facts.length > 0 ? (
          <Text variant="small" tone="mute" numberOfLines={2}>
            {facts.join(" · ")}
          </Text>
        ) : null}
        {outWhere ? (
          <Text variant="small" tone={outFlagged(day) ? "danger" : "mute"} numberOfLines={1} testID={`out-where-${day.staffId}`}>
            {outWhere}
          </Text>
        ) : null}
        {notes.map((note) => (
          <Text key={note} variant="caption" tone="mute">
            {note}
          </Text>
        ))}
        {held ? (
          <View style={styles.note} testID={`overtime-held-${day.staffId}`}>
            <Icon name="pause" size={13} color={colors.fgMute} />
            <Text variant="small" tone="soft" style={{ flex: 1 }}>
              {t("shop.register.overtimeHeld")}
            </Text>
          </View>
        ) : null}
        {day.auto ? (
          <Text variant="caption" tone="mute">
            {t("shop.register.byItself")}
          </Text>
        ) : null}
        {day.staffNote?.trim() ? (
          <View style={styles.note}>
            <Icon name="message" size={13} color={colors.fgMute} />
            <Text variant="small" tone="soft" style={{ flex: 1 }} numberOfLines={2}>
              {t("shop.register.note", { note: day.staffNote.trim() })}
            </Text>
          </View>
        ) : null}
        {outWhere && day.outNote?.trim() ? (
          <View style={styles.note}>
            <Icon name="message" size={13} color={colors.fgMute} />
            <Text variant="small" tone="soft" style={{ flex: 1 }} numberOfLines={2}>
              {t("shop.register.outNote", { note: day.outNote.trim() })}
            </Text>
          </View>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: "row", gap: 4 },
  row: { flexDirection: "row", alignItems: "flex-start", padding: 14, borderWidth: hairline },
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 4 },
  who: { flexGrow: 1, flexShrink: 1 },
  note: { flexDirection: "row", alignItems: "center", gap: 6 },
  chips: { flexDirection: "row", flexWrap: "wrap" },
});
