import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type TextInput } from "react-native";

import { messageFor } from "@/api/errors";
import { workApi, type SiteBook, type SiteMoneyCategory, type SiteMoneyMode } from "@/api/endpoints/work";
import { keys } from "@/api/query-keys";
import { Banner, BigChoice, Button, Card, Chip, ColourScreen, ErrorState, Fact, ListGroup, ListRow, openKeyboard, SectionHeader, Skeleton, Text, TextField, useToast } from "@/components/ui";
import { env } from "@/config/env";
import { CATEGORY_LOOK, MODE_ICON } from "@/features/work/money-look";
import { useSite } from "@/features/work/use-work";
import { moneyCategory, moneyMode, readRupees } from "@/features/work/words";
import { t } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { buzz } from "@/lib/haptics";
import { formatRupees } from "@/lib/money";
import { openWebPage } from "@/lib/open-web";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

type Way = "IN" | "OUT";
const RECEIVED: readonly SiteMoneyCategory[] = ["ADVANCE", "PART", "FINAL"];
const SPENT: readonly SiteMoneyCategory[] = ["MATERIAL", "LABOUR", "TRANSPORT", "FOOD", "OTHER"];
const MODES: readonly SiteMoneyMode[] = ["CASH", "UPI", "BANK", "OTHER"];

/**
 * P18 · Site. Web reference:
 * HueVistaaPainter app/(app)/(painter)/sites/[siteId]/site-money.tsx.
 *
 * A site's money: what is still to collect, large; money written down as it changes hands, in or
 * out; how the job stands — the price agreed, what came in and went out, the team's days at their
 * pay, what it made; and every line written so far. The material book and its photos are on the
 * painter website.
 */
export default function Site() {
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const { space } = useTheme();
  const book = useSite(id);
  if (book.data) return <Opened book={book.data} refetch={() => book.refetch()} />;
  return (
    <ColourScreen hue="sites" ghost="site" back="/painter/work/sites" title={t("work.sitesLabel")}>
      {book.isPending ? (
        <View style={{ gap: space.md }} testID="site-loading">
          <Skeleton height={110} radius={20} />
          <Skeleton height={220} radius={20} />
        </View>
      ) : (
        <ErrorState error={book.error} onRetry={() => void book.refetch()} />
      )}
    </ColourScreen>
  );
}

function Opened({ book, refetch }: { book: SiteBook; refetch: () => Promise<unknown> }) {
  const { hues } = useTheme();
  const pull = usePullToRefresh(refetch);
  const h = hues.sites;
  const { site, money } = book;
  const agreed = money?.agreedPaise ?? null;
  const profit = money?.profitPaise ?? null;
  const due = money?.dueFromCustomerPaise ?? null;
  // The figure the page is about: what is still to collect, or what has come in when that can't be said.
  const [figure, under] =
    due != null && due > 0 ? [formatRupees(due), t("work.sites.due")] : [formatRupees(money?.receivedPaise ?? 0), due != null ? t("work.sites.paidUp") : t("work.sites.received")];

  return (
    <ColourScreen
      hue="sites"
      ghost="site"
      back="/painter/work/sites"
      title={site.name}
      lede={[site.customerName, site.address].filter(Boolean).join(" · ")}
      head={
        <View accessible testID="site-figure">
          <Text variant="figure" color={h.blockOn} numberOfLines={1} adjustsFontSizeToFit>
            {figure}
          </Text>
          <Text variant="small" color={h.blockSoft}>
            {under}
          </Text>
        </View>
      }
      overlap={<WriteMoney siteId={site.id} />}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      <View style={styles.section}>
        <SectionHeader title={t("work.sites.moneyTitle")} lead={book.teamDays === 1 ? t("work.sites.teamDayOne") : t("work.sites.teamDays", { n: book.teamDays })} />
        <Card testID="site-money" style={styles.facts}>
          {agreed != null ? <Fact label={t("work.sites.agreed")} value={formatRupees(agreed)} /> : null}
          <Fact label={t("work.sites.received")} value={formatRupees(money?.receivedPaise ?? 0)} tone="success" />
          <Fact label={t("work.sites.spent")} value={formatRupees(money?.spentPaise ?? 0)} />
          {agreed != null ? (
            <>
              <Fact label={t("work.sites.labourCost")} value={formatRupees(money?.labourPaise ?? 0)} />
              {profit != null ? <Fact label={profit < 0 ? t("work.sites.loss") : t("work.sites.made")} value={formatRupees(Math.abs(profit))} tone={profit < 0 ? "danger" : "success"} strong /> : null}
              {due != null ? <Fact label={due < 0 ? t("work.sites.overpaid") : t("work.sites.due")} value={formatRupees(Math.abs(due))} strong /> : null}
            </>
          ) : (
            <Text variant="small" tone="mute">
              {t("work.sites.noPrice")}
            </Text>
          )}
        </Card>
      </View>

      <View style={styles.section}>
        <SectionHeader title={t("work.sites.entriesTitle")} />
        {money && money.entries.length > 0 ? (
          <ListGroup>
            {money.entries.map((m) => {
              const came = m.kind === "RECEIVED";
              return (
                <ListRow
                  key={m.id}
                  {...CATEGORY_LOOK[m.category]}
                  title={moneyCategory(m.category)}
                  detail={[formatDate(m.paidOn), m.mode ? moneyMode(m.mode) : null, m.voidedAt ? t("work.sites.undone", { reason: m.voidReason ?? "" }) : m.note].filter(Boolean).join(" · ")}
                  value={`${came ? "+" : "−"} ${formatRupees(m.amountPaise)}`}
                  // An undone line stays written, and quiet.
                  valueTone={m.voidedAt ? undefined : came ? "success" : "danger"}
                />
              );
            })}
          </ListGroup>
        ) : (
          <Text variant="painterBody" tone="soft">
            {t("work.sites.entriesEmpty")}
          </Text>
        )}
      </View>

      <ListGroup title={t("work.onWebsite")}>
        <ListRow icon="site" hue="sites" title={t("work.sites.more")} onPress={() => void openWebPage(`${env.painterOrigin}/sites/${site.id}`)} testID="site-website" />
      </ListGroup>
    </ColourScreen>
  );
}

/** Money received or money spent: two big buttons, and the few things to say about it once one is pressed. */
function WriteMoney({ siteId }: { siteId: string }) {
  const { space } = useTheme();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [way, setWay] = useState<Way | null>(null);
  const [category, setCategory] = useState<SiteMoneyCategory>("ADVANCE");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<SiteMoneyMode>("CASH");
  const [note, setNote] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const amountField = useRef<TextInput>(null);
  const { busy, run } = useSubmit();

  const choose = (next: Way) => {
    if (next === way) return;
    buzz.select();
    setWay(next);
    setCategory(next === "IN" ? "ADVANCE" : "MATERIAL");
    setProblem(null);
    setFailed(null);
  };

  const close = () => {
    setWay(null);
    setAmount("");
    setNote("");
    setProblem(null);
    setFailed(null);
  };

  const save = () => {
    const paise = readRupees(amount);
    if (paise === null) {
      setProblem(t("work.sites.needAmount"));
      openKeyboard(amountField.current);
      return;
    }
    void run(async () => {
      setProblem(null);
      setFailed(null);
      try {
        await workApi.addSiteMoney(siteId, { category, amountPaise: paise, mode, note: note.trim() || undefined });
      } catch (err) {
        setFailed(messageFor(err, t("work.sites.saveFailed")));
        return;
      }
      buzz.success();
      toast.show(t("work.sites.saved"), "success");
      close();
      await queryClient.invalidateQueries({ queryKey: keys.workSites }).catch(() => {});
    });
  };

  return (
    <Card style={{ gap: space.md }} testID="site-write">
      <Text variant="painterStrong">{t("work.sites.writeTitle")}</Text>
      <View style={[styles.row, { gap: space.xs }]} accessibilityRole="radiogroup">
        <BigChoice icon="money-in" tone="success" label={t("work.sites.moneyIn")} selected={way === "IN"} onPress={() => choose("IN")} disabled={busy} testID="site-in" />
        <BigChoice icon="money-out" tone="danger" label={t("work.sites.moneyOut")} selected={way === "OUT"} onPress={() => choose("OUT")} disabled={busy} testID="site-out" />
      </View>
      {way ? (
        <>
          <TextField
            ref={amountField}
            label={t("work.sites.amount")}
            prefix="₹"
            large
            value={amount}
            onChangeText={(next) => {
              setAmount(next);
              setProblem(null);
            }}
            keyboardType="decimal-pad"
            autoFocus
            error={problem}
            testID="site-amount"
          />
          <Choices title={t("work.sites.what")}>
            {(way === "IN" ? RECEIVED : SPENT).map((c) => (
              <Chip key={c} role="radio" icon={way === "OUT" ? CATEGORY_LOOK[c].icon : undefined} label={moneyCategory(c)} selected={category === c} onPress={() => setCategory(c)} testID={`category-${c}`} />
            ))}
          </Choices>
          <Choices title={t("work.sites.how")}>
            {MODES.map((m) => (
              <Chip key={m} role="radio" icon={MODE_ICON[m]} label={moneyMode(m)} selected={mode === m} onPress={() => setMode(m)} testID={`mode-${m}`} />
            ))}
          </Choices>
          <TextField label={t("work.sites.note")} value={note} onChangeText={setNote} maxLength={300} testID="site-note" />
          {failed ? <Banner tone="danger" message={failed} testID="site-problem" /> : null}
          <View style={{ gap: space.xs }}>
            <Button icon="edit" label={t("work.sites.save")} loading={busy} onPress={save} testID="site-save" />
            <Button variant="ghost" label={t("common.cancel")} disabled={busy} onPress={close} testID="site-cancel" />
          </View>
        </>
      ) : null}
    </Card>
  );
}

function Choices({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.choices} accessibilityRole="radiogroup" accessibilityLabel={title}>
      <Text variant="fieldLabel">{title}</Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  facts: { gap: 2 },
  row: { flexDirection: "row" },
  choices: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
