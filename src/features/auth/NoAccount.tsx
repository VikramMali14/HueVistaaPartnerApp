import { Banner, Button } from "@/components/ui";
import { t } from "@/i18n";
import { openWebPage, webPages } from "@/lib/open-web";

/** No shop and no painter behind a mobile number. Accounts are made on the websites. */
export function NoAccountNotice() {
  return <Banner tone="warning" message={t("auth.noAccount.message")} testID="no-account" />;
}

interface WayProps {
  /** The website is open over the app: what the person finds under it when they come back. */
  onOpened: () => void;
}

/** The way on, in the place of the page's own button: most people who open this app are painters. */
export function JoinAsPainter({ onOpened }: WayProps) {
  return (
    <Button
      icon="paint"
      label={t("auth.noAccount.painter")}
      onPress={() => {
        void openWebPage(webPages.painterJoin);
        onOpened();
      }}
      testID="no-account-painter"
    />
  );
}

/** The other way on, under it. */
export function OpenShopAccount({ onOpened }: WayProps) {
  return (
    <Button
      variant="ghost"
      icon="shop"
      label={t("auth.noAccount.shop")}
      onPress={() => {
        void openWebPage(webPages.shopTrial);
        onOpened();
      }}
      testID="no-account-shop"
    />
  );
}
