import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { useSession } from "@/auth/session";
import { ConfirmSheet, ListGroup, ListRow, Segmented, Text } from "@/components/ui";
import { t } from "@/i18n";
import { chooseLanguage, languageChoice, type LanguageChoice } from "@/i18n/language";
import { buzz } from "@/lib/haptics";
import { openWebPage, webPages } from "@/lib/open-web";
import { useTheme } from "@/theme";

/**
 * What both sides share at the bottom of their account: the language (the screen redraws in
 * place), help and the legal pages on the website, signing out after a question, deleting the
 * account, and the version.
 */
export function SettingsBody() {
  const router = useRouter();
  const { space } = useTheme();
  const { signOut } = useSession();
  const [language, setLanguage] = useState<LanguageChoice>(languageChoice());
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const version = Constants.expoConfig?.version ?? "";

  return (
    <View style={{ gap: space.xl }}>
      <View style={{ gap: space.xs }}>
        <Text variant="title3" accessibilityRole="header">
          {t("settings.language")}
        </Text>
        <Segmented<LanguageChoice>
          options={[
            { value: "hi", label: t("settings.hindi") },
            { value: "en", label: t("settings.english") },
            { value: "phone", label: t("settings.languagePhone") },
          ]}
          value={language}
          onChange={(next) => {
            buzz.select();
            setLanguage(next);
            void chooseLanguage(next);
          }}
          accessibilityLabel={t("settings.language")}
          compact
        />
      </View>

      <ListGroup title={t("settings.about")}>
        <ListRow icon="help" title={t("settings.help")} detail={t("settings.helpHint")} onPress={() => void openWebPage(webPages.contact)} testID="settings-help" />
        <ListRow icon="privacy" title={t("settings.privacy")} onPress={() => void openWebPage(webPages.privacy)} testID="settings-privacy" />
        <ListRow icon="document" title={t("settings.terms")} onPress={() => void openWebPage(webPages.terms)} testID="settings-terms" />
      </ListGroup>

      <ListGroup title={t("settings.account")}>
        <ListRow icon="log-out" title={t("common.signOut")} onPress={() => setLeaving(true)} testID="settings-sign-out" />
        <ListRow icon="trash" title={t("settings.deleteAccount")} tone="danger" onPress={() => router.push("/delete-account")} testID="settings-delete-account" />
      </ListGroup>

      {version ? (
        <Text variant="caption" tone="mute" align="center">
          {`${t("common.appName")} · ${t("settings.version", { version })}`}
        </Text>
      ) : null}

      <ConfirmSheet
        visible={leaving}
        title={t("settings.signOutTitle")}
        body={t("settings.signOutBody")}
        confirmLabel={t("common.signOut")}
        loading={busy}
        onConfirm={() => {
          setBusy(true);
          void signOut().finally(() => setBusy(false));
        }}
        onCancel={() => setLeaving(false)}
        testID="sign-out-sheet"
      />
    </View>
  );
}
