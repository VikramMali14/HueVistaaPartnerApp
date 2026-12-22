import { Text as RNText, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { t } from "@/i18n";
import { WORDMARK_BARE_BOX, WORD_HUE, WORD_VISTAA, viewBoxOf } from "@/lib/brand-art";
import { fonts, light, radius, useTheme } from "@/theme";

import { BrandMark } from "./BrandMark";

/** The brand's name — the logo, not copy, so never translated. */
const NAME = "HueVistaa";

/**
 * The app's logo: the H mark, the name in the artwork's own lettering, and a marigold "Partner" tag —
 * the same HueVistaa, made for the people who sell and put on the paint. `plate` sets it on a white
 * capsule, for a place where it sits over colour.
 *
 * It does not grow with the phone's text-size setting: it is a picture of the name. Screen readers
 * get it as one image.
 */
export function BrandLockup({ size = "md", plate = false }: { size?: "sm" | "md"; plate?: boolean }) {
  const { colors } = useTheme();
  const word = size === "md" ? 21 : 17;
  const tag = t("auth.welcome.tag");
  return (
    <View
      style={[
        { flexDirection: "row", alignItems: "center", gap: size === "md" ? 10 : 8, alignSelf: "flex-start" },
        plate && { backgroundColor: "#ffffff", borderRadius: radius.pill, paddingVertical: 8, paddingLeft: 12, paddingRight: 8 },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${NAME} ${tag}`}
    >
      <BrandMark height={size === "md" ? 34 : 26} onWhite={plate} />
      <Svg viewBox={viewBoxOf(WORDMARK_BARE_BOX)} height={word} width={(word * WORDMARK_BARE_BOX.width) / WORDMARK_BARE_BOX.height}>
        <Path fill={colors.mark} d={WORD_HUE} />
        {/* On the white plate the name is the logo's navy, whatever the page behind it. */}
        <Path fill={plate ? light.markWord : colors.markWord} d={WORD_VISTAA} />
      </Svg>
      <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.sun }}>
        <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: size === "md" ? 12.5 : 11, lineHeight: size === "md" ? 19 : 17, color: colors.sunOn }}>
          {tag}
        </RNText>
      </View>
    </View>
  );
}
