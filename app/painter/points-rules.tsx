import { StyleSheet, View } from "react-native";

import { Card, Coin, ColourScreen, IconTile, type IconName, ListGroup, ListRow, SectionHeader, Text } from "@/components/ui";
import { figure, points, rewardTitle, vouchersOf } from "@/features/painter/points";
import { BOARD_DAYS, BOARD_POINTS, BOOK_REFERRAL_POINTS, POINTS_DAYS, ROOM_REFERRAL_POINTS } from "@/features/painter/rates";
import { useCatalogue, useWallet } from "@/features/painter/use-painter";
import { t } from "@/i18n";
import { openWebPage, webPages } from "@/lib/open-web";
import { useTheme, type Hue } from "@/theme";

/**
 * The rules of the points: what earns them, what they buy, and what can't be done with them. Google
 * Play asks an app with a rewards programme to publish its rules inside the app, with the rate points
 * are earned and spent at (docs/play-store.md, "Points and vouchers"). The full terms are on the
 * website, and say the same.
 */
export default function PointsRules() {
  const { space } = useTheme();
  const catalogue = useCatalogue();
  const wallet = useWallet();
  const vouchers = vouchersOf(catalogue.data);
  const days = wallet.data?.validityDays ?? POINTS_DAYS;

  return (
    <ColourScreen hue="points" ghost="points" back="/painter/points" title={t("painter.rules.title")} lede={t("painter.rules.lead")}>
      <ListGroup title={t("painter.rules.earn")}>
        <ListRow icon="scan" hue="points" title={t("painter.rules.board")} tag={<Worth n={BOARD_POINTS} />} testID="rules-board" />
        <ListRow icon="room" hue="customers" title={t("painter.rules.room")} detail={t("painter.rules.certifiedOnly")} tag={<Worth n={ROOM_REFERRAL_POINTS} />} />
        <ListRow icon="paint" hue="estimates" title={t("painter.rules.book")} detail={t("painter.rules.certifiedOnly")} tag={<Worth n={BOOK_REFERRAL_POINTS} />} />
      </ListGroup>

      {vouchers.length > 0 ? (
        <ListGroup title={t("painter.rules.spend")}>
          {vouchers.map((item) => (
            <ListRow key={item.code} icon="voucher" hue="rewards" title={rewardTitle(item.title)} tag={<Worth n={item.pointsCost} />} testID={`rules-${item.code}`} />
          ))}
        </ListGroup>
      ) : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title={t("painter.rules.rules")} />
        <Card>
          <View style={{ gap: space.lg }} testID="points-rules">
            <Rule icon="scan" hue="points" title={t("painter.rules.firstTitle")} body={t("painter.rules.firstBody", { days: BOARD_DAYS })} />
            <Rule icon="cash" hue="customers" title={t("painter.rules.boughtTitle")} body={t("painter.rules.boughtBody")} />
            <Rule icon="phone" hue="team" title={t("painter.rules.numberTitle")} body={t("painter.rules.numberBody")} />
            <Rule icon="voucher" hue="rewards" title={t("painter.rules.sentTitle")} body={t("painter.rules.sentBody")} />
            <Rule icon="expired" hue="sites" title={t("painter.rules.lastTitle", { days })} body={t("painter.rules.lastBody")} />
            <Rule icon="slash" hue="shops" title={t("painter.rules.saleTitle")} body={t("painter.rules.saleBody")} />
            <Rule icon="bell" hue="estimates" title={t("painter.rules.changeTitle")} body={t("painter.rules.changeBody")} />
            <Rule icon="trash" title={t("painter.rules.deleteTitle")} body={t("painter.rules.deleteBody")} />
          </View>
        </Card>
      </View>

      <ListGroup>
        <ListRow icon="website" title={t("painter.rules.terms")} detail={t("painter.rules.termsHint")} onPress={() => void openWebPage(webPages.pointsTerms)} testID="rules-terms" />
      </ListGroup>
    </ColourScreen>
  );
}

/** What it earns or costs: the coin and a number, short enough beside a long line. Read out in words. */
function Worth({ n }: { n: number }) {
  return (
    <View style={styles.worth} accessible accessibilityLabel={points(n)}>
      <Coin size={22} />
      <Text variant="painterStrong">{figure(n)}</Text>
    </View>
  );
}

function Rule({ icon, hue, title, body }: { icon: IconName; hue?: Hue; title: string; body: string }) {
  const { space } = useTheme();
  return (
    <View style={[styles.rule, { gap: space.md }]} accessible accessibilityLabel={`${title}. ${body}`}>
      <IconTile icon={icon} hue={hue} size={42} />
      <View style={styles.words}>
        <Text variant="bodyStrong">{title}</Text>
        <Text variant="small" tone="soft">
          {body}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  worth: { flexDirection: "row", alignItems: "center", gap: 6 },
  rule: { flexDirection: "row", alignItems: "flex-start" },
  words: { flex: 1, gap: 2 },
});
