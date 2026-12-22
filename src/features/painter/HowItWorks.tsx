import { View } from "react-native";

import { Card, Steps, Text } from "@/components/ui";
import { t } from "@/i18n";
import { useTheme } from "@/theme";

/** How points are made, in three pictures: for a painter who hasn't scanned a board yet, and on the points page. */
export function HowItWorks() {
  const { space } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="title3" accessibilityRole="header">
        {t("painter.how.title")}
      </Text>
      <Card>
        <Steps
          steps={[
            { icon: "document", hue: "estimates", title: t("painter.how.boardTitle"), body: t("painter.how.boardBody") },
            { icon: "scan", hue: "points", title: t("painter.how.scanTitle"), body: t("painter.how.scanBody") },
            { icon: "voucher", hue: "rewards", title: t("painter.how.voucherTitle"), body: t("painter.how.voucherBody") },
          ]}
        />
      </Card>
    </View>
  );
}
