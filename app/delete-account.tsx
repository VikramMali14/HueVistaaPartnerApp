import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { authApi } from "@/api/endpoints/auth";
import { rewardsApi } from "@/api/endpoints/rewards";
import { messageFor } from "@/api/errors";
import { keys } from "@/api/query-keys";
import { useGuard } from "@/auth/guards";
import { useSession } from "@/auth/session";
import { FormScreen } from "@/components/FormScreen";
import { Banner, Button, Icon, ListGroup, ListRow, Text, useToast, type IconName } from "@/components/ui";
import { points } from "@/features/painter/points";
import { t } from "@/i18n";
import { openWebPage, webPages } from "@/lib/open-web";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

/**
 * Delete my account. Google Play asks for this inside the app, and for the same on a public page
 * (huevistaa.com/legal/delete-account, which the last row opens).
 *
 * It lists exactly what goes — the backend's AuthService#deleteAccount deletes all of it — and a
 * tick box unlocks the button. Change one of the two, change the other, and the page on the
 * website with them: a list that promises more than is done is a false statement to the reader and
 * to Google Play.
 *
 * A shop's account is not deleted from here: the backend refuses anyone who owns one, whose staff,
 * customer codes and payouts would be left without an owner, so the screen says whom to write to.
 */
export default function DeleteAccount() {
  const toast = useToast();
  const { colors, radius, space } = useTheme();
  const { profile, signOut } = useSession();
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { busy, run } = useSubmit();
  const painter = profile?.role === "PAINTER" && !profile.linkedProfile;
  // Read, never waited for: how many points go, and whether a voucher is on its way.
  const wallet = useQuery({ queryKey: keys.painterWallet, queryFn: rewardsApi.wallet, enabled: painter });
  // Outside the two sides' own guards: once the account is gone, this is what leaves the page.
  const blocked = useGuard(() => true);
  if (blocked) return blocked;

  const more = (
    <ListGroup>
      <ListRow icon="website" title={t("deleteAccount.more")} onPress={() => void openWebPage(webPages.deleteAccount)} testID="delete-more" />
    </ListGroup>
  );

  if (!painter) {
    const linked = profile?.role === "PAINTER";
    return (
      <FormScreen
        icon="trash"
        hue="plain"
        title={t("deleteAccount.title")}
        lead={linked ? t("deleteAccount.linkedLead") : t("deleteAccount.shopLead")}
        backFallback="/"
        footer={<Button icon="mail" label={t("deleteAccount.write")} onPress={() => void openWebPage(webPages.contact)} testID="delete-write" />}
      >
        <Text variant="painterBody" testID="delete-not-here">
          {linked ? t("deleteAccount.linkedBody") : t("deleteAccount.shopBody")}
        </Text>
        {more}
      </FormScreen>
    );
  }

  const balance = wallet.data?.balance ?? 0;
  const goes: [IconName, string][] = [
    ["points", balance > 0 ? t("deleteAccount.pointsN", { points: points(balance) }) : t("deleteAccount.points")],
    ["voucher", t("deleteAccount.vouchers")],
    ["user", t("deleteAccount.card")],
    ["team", t("deleteAccount.work")],
    ["home", t("deleteAccount.home")],
    ["message", t("deleteAccount.chats")],
  ];

  const remove = () => {
    if (!understood) return;
    void run(async () => {
      setError(null);
      try {
        await authApi.deleteAccount();
      } catch (err) {
        setError(messageFor(err));
        return;
      }
      toast.show(t("deleteAccount.done"), "success");
      await signOut({ accountGone: true });
    });
  };

  return (
    <FormScreen
      icon="trash"
      hue="plain"
      title={t("deleteAccount.title")}
      lead={t("deleteAccount.lead")}
      backFallback="/painter/profile"
      footer={<Button variant="danger" icon="trash" label={t("deleteAccount.confirm")} onPress={remove} disabled={!understood} loading={busy} testID="delete-confirm" />}
    >
      {(wallet.data?.pendingRedemptions ?? 0) > 0 ? <Banner tone="warning" icon="voucher" message={t("deleteAccount.pending")} testID="delete-pending" /> : null}
      <View style={{ gap: space.md }} testID="delete-goes">
        {goes.map(([icon, line]) => (
          <View key={icon} style={[styles.line, { gap: space.sm }]}>
            <Icon name={icon} size={24} color={colors.dangerText} />
            <Text variant="painterBody" style={styles.fill}>
              {line}
            </Text>
          </View>
        ))}
      </View>
      <Text variant="body" tone="soft">
        {t("deleteAccount.kept")}
      </Text>
      {more}
      <Pressable
        onPress={() => setUnderstood((was) => !was)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: understood }}
        accessibilityLabel={t("deleteAccount.understand")}
        style={[
          styles.line,
          styles.tick,
          { gap: space.sm, padding: space.md, borderRadius: radius.md, borderColor: understood ? colors.dangerText : colors.ruleStrong, backgroundColor: understood ? colors.dangerWash : colors.surface },
        ]}
        testID="delete-understand"
      >
        <View style={[styles.box, { borderRadius: radius.xs, borderColor: understood ? colors.danger : colors.ruleStrong, backgroundColor: understood ? colors.danger : "transparent" }]}>
          {understood ? <Icon name="check" size={18} color={colors.ivory} /> : null}
        </View>
        <Text variant="painterStrong" style={styles.fill}>
          {t("deleteAccount.understand")}
        </Text>
      </Pressable>
      {error ? <Banner tone="danger" message={error} testID="delete-error" /> : null}
    </FormScreen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1 },
  tick: { borderWidth: 1.5, minHeight: 64 },
  box: { width: 28, height: 28, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
