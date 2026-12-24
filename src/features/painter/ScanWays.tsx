import { useRouter } from "expo-router";

import { PictureButton, PictureButtons } from "@/components/ui";
import { t } from "@/i18n";
import { useTheme } from "@/theme";

/** The two ways round the camera, side by side: the board's PDF (P7), and typing its code (P8). */
export function ScanWays() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <PictureButtons>
      <PictureButton icon="pdf" color={colors.dangerText} label={t("painter.scan.pdf")} onPress={() => router.push("/painter/upload-board")} testID="scan-pdf" />
      <PictureButton icon="keyboard" label={t("painter.scan.type")} onPress={() => router.push("/painter/type-code")} testID="scan-type" />
    </PictureButtons>
  );
}
