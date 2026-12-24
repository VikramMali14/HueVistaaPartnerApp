import { StyleSheet, View } from "react-native";

import type { RewardItem } from "@/api/endpoints/rewards";
import { Coin, Icon, PressableScale, ProgressBar, Text, Ticket } from "@/components/ui";
import { t } from "@/i18n";
import { useTheme } from "@/theme";

import { points, rewardStatus, rewardTitle, shareOf, voucherWorth } from "./points";

export interface VoucherTicketProps {
  item: RewardItem;
  /** Whether this account may redeem at all, once the wallet has said. */
  canRedeem?: boolean;
  /** In place of the voucher's name: a sentence about it. */
  said?: string;
  /** Leave out on the voucher's own page: it is what the page is about, not a way to it. */
  onPress?: () => void;
  testID?: string;
}

/**
 * A cash voucher on offer, drawn as a ticket: what it is worth on the stub, what it costs, and either
 * that it can be had now or how far the painter's points have come towards it.
 */
export function VoucherTicket({ item, canRedeem, said, onPress, testID }: VoucherTicketProps) {
  const { colors, hues, radius } = useTheme();
  const status = rewardStatus(item, canRedeem);
  const ready = item.inStock && item.affordable && canRedeem !== false;
  const ink = ready ? hues.rewards.on : hues.rewards.ink;
  const title = rewardTitle(item.title);

  const ticket = (
    <Ticket
      faded={!ready}
      stubWidth={112}
      stub={
        <>
          <Text variant="title1" color={ink} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
            {voucherWorth(item.title) ?? ""}
          </Text>
          <Icon name="voucher" size={24} color={ink} />
        </>
      }
    >
      <Text variant="painterStrong">{said ?? title}</Text>
      <View style={styles.line}>
        <Coin size={19} />
        <Text variant="bodyStrong" tone="soft">
          {points(item.pointsCost)}
        </Text>
      </View>
      {ready ? (
        <View style={[styles.line, styles.wrap]}>
          <Text variant="smallStrong" tone="success" style={styles.fill}>
            {status.text}
          </Text>
          {onPress ? (
            <View style={[styles.go, { backgroundColor: colors.accent, borderRadius: radius.pill }]}>
              <Text variant="smallStrong" color={colors.accentOn}>
                {t("painter.rewards.get")}
              </Text>
              <Icon name="arrow-right" size={16} color={colors.accentOn} />
            </View>
          ) : null}
        </View>
      ) : (
        <View style={styles.short}>
          {item.inStock ? <ProgressBar value={shareOf(item)} color={colors.sun} /> : null}
          <Text variant="smallStrong" tone={status.tone === "mute" ? "soft" : status.tone}>
            {status.text}
          </Text>
        </View>
      )}
    </Ticket>
  );

  if (!onPress) return <View testID={testID}>{ticket}</View>;
  return (
    <PressableScale onPress={onPress} pressedScale={0.985} accessibilityLabel={said ? `${said}, ${status.text}` : `${title}, ${points(item.pointsCost)}, ${status.text}`} testID={testID}>
      {ticket}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 7 },
  // With large text the button goes under the word instead of out of the ticket.
  wrap: { flexWrap: "wrap" },
  fill: { flexGrow: 1 },
  go: { flexDirection: "row", alignItems: "center", gap: 5, paddingLeft: 14, paddingRight: 11, paddingVertical: 7 },
  short: { gap: 7 },
});
