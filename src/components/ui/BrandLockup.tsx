import { Text as RNText, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { t } from "@/i18n";
import { WORDMARK_BARE_BOX, WORD_HUE, WORD_VISTAA, viewBoxOf } from "@/lib/brand-art";
import { fonts, light, radius, useTheme } from "@/theme";

import { BrandMark } from "./BrandMark";

/** The brand's name — the logo, not copy, so never translated. */
const NAME = "HueVistaa";

/** The mark's height, the name's, the space between the parts, and the tag's type size. */
const SIZES = {
  md: { mark: 34, word: 21, gap: 10, tag: 12.5 },
  sm: { mark: 26, word: 17, gap: 8, tag: 11 },
  xs: { mark: 23, word: 15, gap: 7, tag: 10.5 },
} as const;

/**
 * The app's logo: the H mark, the name in the artwork's own lettering, and a marigold "Partner" tag —
 * the same HueVistaa, made for the people who sell and put on the paint. `plate` sets it on a white
 * capsule, for a place where it sits over colour.
 *
 * It does not grow with the phone's text-size setting: it is a picture of the name. Screen readers
 * get it as one image.
 */
export function BrandLockup({ size = "md", plate = false }: { size?: keyof typeof SIZES; plate?: boolean }) {
  const { colors } = useTheme();
  const { mark, word, gap, tag: tagSize } = SIZES[size];
  const tag = t("auth.welcome.tag");
  return (
    <View
      style={[
        { flexDirection: "row", alignItems: "center", gap, alignSelf: "flex-start" },
        plate && { backgroundColor: "#ffffff", borderRadius: radius.pill, paddingVertical: 8, paddingLeft: 12, paddingRight: 8 },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${NAME} ${tag}`}
    >
      <BrandMark height={mark} onWhite={plate} />
      <Svg viewBox={viewBoxOf(WORDMARK_BARE_BOX)} height={word} width={(word * WORDMARK_BARE_BOX.width) / WORDMARK_BARE_BOX.height}>
        <Path fill={colors.mark} d={WORD_HUE} />
        {/* On the white plate the name is the logo's navy, whatever the page behind it. */}
        <Path fill={plate ? light.markWord : colors.markWord} d={WORD_VISTAA} />
      </Svg>
      <View style={{ paddingHorizontal: 9, paddingVertical: 2, borderRadius: radius.pill, backgroundColor: colors.sun }}>
        <RNText allowFontScaling={false} style={{ fontFamily: fonts.bold, fontSize: tagSize, lineHeight: Math.round(tagSize * 1.52), color: colors.sunOn }}>
          {tag}
        </RNText>
      </View>
    </View>
  );
}
