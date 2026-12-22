import { Text as RNText, type TextProps as RNTextProps } from "react-native";

import { useTheme, type Palette, type TextVariant } from "@/theme";

export type TextTone = "default" | "soft" | "mute" | "accent" | "sun" | "warm" | "danger" | "success" | "onAccent";

const toneColor: Record<TextTone, keyof Palette> = {
  default: "fg",
  soft: "fgSoft",
  mute: "fgMute",
  accent: "accentText",
  sun: "sunText",
  warm: "warmText",
  danger: "dangerText",
  success: "successText",
  onAccent: "accentOn",
};

/** Each role's colour when none is given: a small label over something is quieter than the thing. */
const defaultTone: Partial<Record<TextVariant, TextTone>> = {
  lead: "soft",
  fieldLabel: "default",
  label: "mute",
};

/** Small, dense text breaks layouts first; cap how far the phone's font setting can grow it. */
const maxScale: Partial<Record<TextVariant, number>> = { label: 1.4, caption: 1.4, code: 1.6, figure: 1.3, display: 1.4 };

export interface TextProps extends RNTextProps {
  variant?: TextVariant;
  tone?: TextTone;
  /** A colour of its own, for words on a coloured block: `hues.team.blockOn`. */
  color?: string;
  align?: "left" | "center" | "right";
}

/** Every piece of text in the app. Picks the type role and a theme-aware colour. */
export function Text({ variant = "body", tone, color, align, style, ...rest }: TextProps) {
  const { colors, type } = useTheme();
  const ink = color ?? colors[toneColor[tone ?? defaultTone[variant] ?? "default"]];
  return (
    <RNText
      maxFontSizeMultiplier={maxScale[variant]}
      {...rest}
      style={[type[variant], { color: ink }, align && { textAlign: align }, style]}
    />
  );
}
