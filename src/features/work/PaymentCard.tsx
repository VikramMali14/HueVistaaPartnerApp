import { useState } from "react";
import { StyleSheet, View } from "react-native";

import type { CommissionPayment } from "@/api/endpoints/work";
import { Banner, BigChoice, Button, Card, IconTile, Pill, Text, TextField, useRoomy, type IconName } from "@/components/ui";
import { t, type MessageKey } from "@/i18n";
import { formatDate } from "@/lib/dates";
import { formatRupees } from "@/lib/money";
import { useTheme } from "@/theme";

const MODE: Record<CommissionPayment["mode"], { word: MessageKey; icon: IconName }> = {
  UPI: { word: "work.shops.upi", icon: "mobile" },
  CASH: { word: "work.shops.cashMode", icon: "cash" },
  BANK: { word: "work.shops.bankMode", icon: "bank" },
  OTHER: { word: "work.shops.otherMode", icon: "rupee" },
};

/**
 * One payment the shop wrote down, and the painter's answer to it: it arrived, or it didn't and what
 * they checked — then the talk about it with the shop, until it turns up.
 */
export function PaymentCard({
  payment: p,
  shopName,
  busy,
  onReceived,
  onNotReceived,
  onNote,
}: {
  payment: CommissionPayment;
  shopName: string;
  /** What is being sent now: this payment's id, `note-` and its id, or something else on the page. */
  busy: string | null;
  onReceived: () => void;
  onNotReceived: (note?: string) => Promise<boolean>;
  onNote: (text: string) => Promise<boolean>;
}) {
  const { hues, colors, radius, space } = useTheme();
  const [asking, setAsking] = useState(false);
  const [checked, setChecked] = useState("");
  const [reply, setReply] = useState("");
  const open = !p.undoneAt && p.painterStatus !== "RECEIVED";
  const disputed = p.painterStatus === "NOT_RECEIVED" && !p.undoneAt;
  const notes = p.notes ?? [];
  // Beside the amount; under it where there is little room, or the amount would be broken in two.
  const roomy = useRoomy();
  const answer = p.undoneAt ? null : p.painterStatus === "RECEIVED" ? (
    <Pill label={t("work.shops.gotIt")} tone="success" icon="check" />
  ) : p.painterStatus === "NOT_RECEIVED" ? (
    <Pill label={t("work.shops.notArrived")} tone="danger" icon="x" />
  ) : null;

  return (
    <Card testID={`payment-${p.id}`} lit={open && !disputed} style={{ gap: space.sm }}>
      <View style={[styles.row, { gap: space.sm }]}>
        <IconTile icon={MODE[p.mode].icon} hue="shops" size={46} />
        <View style={styles.fill} testID="payment-words">
          <Text variant="title2" style={p.undoneAt ? styles.struck : null}>
            {formatRupees(p.amountPaise)}
          </Text>
          <Text variant="small" tone="mute">
            {t("work.shops.paymentLine", { mode: t(MODE[p.mode].word), date: formatDate(p.paidOn) })}
          </Text>
          {p.reference ? (
            <Text variant="small" tone="mute">
              {t("work.shops.utr", { ref: p.reference })}
            </Text>
          ) : null}
          {!roomy && answer ? <View style={styles.under}>{answer}</View> : null}
        </View>
        {roomy && answer ? <View>{answer}</View> : null}
      </View>
      {p.note ? <Text variant="small">{p.note}</Text> : null}
      {p.undoneAt ? (
        <Text variant="small" tone="soft">
          {t("work.shops.undoneByShop", { reason: p.undoneReason ?? "" })}
        </Text>
      ) : null}

      {notes.length > 0 ? (
        <View style={{ gap: space.xs }} accessibilityLabel={t("work.shops.talkTitle")}>
          {notes.map((n) => {
            const mine = n.author === "PAINTER";
            return (
              <View
                key={n.id}
                style={[styles.note, { borderRadius: radius.sm, backgroundColor: mine ? hues.points.wash : colors.surfaceSoft, alignSelf: mine ? "flex-end" : "flex-start" }]}
              >
                <Text variant="caption" tone="mute">
                  {mine ? t("work.shops.you") : shopName}
                  {n.createdAt ? ` · ${formatDate(n.createdAt)}` : ""}
                </Text>
                <Text variant="body">{n.text}</Text>
                {n.reference ? <Text variant="bodyStrong">{t("work.shops.utr", { ref: n.reference })}</Text> : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {open && !asking ? (
        <>
          {disputed ? null : <Text variant="painterStrong">{t("work.shops.waitingTitle")}</Text>}
          <View style={[styles.row, { gap: space.xs }]}>
            <BigChoice
              role="button"
              icon="check"
              tone="success"
              label={disputed ? t("work.shops.arrivedAfterAll") : t("work.shops.gotIt")}
              busy={busy === p.id}
              disabled={busy !== null}
              onPress={onReceived}
              testID={`received-${p.id}`}
            />
            {p.painterStatus === "WAITING" ? (
              <BigChoice role="button" icon="x" tone="danger" label={t("work.shops.notArrived")} disabled={busy !== null} onPress={() => setAsking(true)} testID={`not-received-${p.id}`} />
            ) : null}
          </View>
        </>
      ) : null}

      {asking ? (
        <View style={{ gap: space.sm }}>
          <Banner tone="warning" title={t("work.shops.notArrivedTitle", { shop: shopName })} message={t("work.shops.notArrivedBody")} />
          <TextField label={t("work.shops.notArrivedNote")} value={checked} onChangeText={setChecked} maxLength={500} testID={`checked-${p.id}`} />
          <View style={{ gap: space.xs }}>
            <Button
              icon="send"
              label={t("work.shops.notArrivedSend")}
              loading={busy === p.id}
              disabled={busy !== null}
              onPress={() =>
                void onNotReceived(checked.trim() || undefined).then((sent) => {
                  if (!sent) return;
                  setAsking(false);
                  setChecked("");
                })
              }
              testID={`tell-shop-${p.id}`}
            />
            <Button variant="ghost" label={t("common.cancel")} disabled={busy !== null} onPress={() => setAsking(false)} />
          </View>
        </View>
      ) : null}

      {disputed ? (
        <View style={{ gap: space.xs }}>
          <TextField label={t("work.shops.writeLabel")} value={reply} onChangeText={setReply} maxLength={500} testID={`reply-${p.id}`} />
          <Button
            variant="secondary"
            icon="send"
            label={t("work.shops.send")}
            loading={busy === `note-${p.id}`}
            disabled={busy !== null || !reply.trim()}
            onPress={() => void onNote(reply.trim()).then((sent) => (sent ? setReply("") : undefined))}
            testID={`send-note-${p.id}`}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1 },
  under: { alignItems: "flex-start", marginTop: 4 },
  struck: { textDecorationLine: "line-through" },
  note: { paddingHorizontal: 13, paddingVertical: 9, maxWidth: "90%", gap: 2 },
});
