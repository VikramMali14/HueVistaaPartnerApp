import type { Href } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";

import { BackButton, IconTile, Screen, Text, useKeyboardTop, type IconName } from "@/components/ui";
import { useTheme, type Hue } from "@/theme";

export interface FormScreenProps {
  title: string;
  lead?: ReactNode;
  /** A picture of what is asked for, over the title. */
  icon?: IconName;
  hue?: Hue;
  children: ReactNode;
  /** What follows the fields and may lie under the keyboard: a picture that helps, a link. */
  after?: ReactNode;
  /** Pinned at the bottom, above the keyboard and the home indicator — the primary action. */
  footer?: ReactNode;
  /** Another way on, under the primary action while there is room for it. */
  footerMore?: ReactNode;
  back?: boolean;
  backFallback?: Href;
}

/**
 * The frame every form screen shares (sign-in, account details, a shop code): back
 * arrow, a picture and a title with an optional lead, the form, and the main button pinned in the
 * bottom third where a thumb reaches it.
 *
 * A keyboard takes a third of the phone, more with its row of suggestions. When the fields no longer
 * fit over it, the picture and the second way on make room: a password box behind the button is one
 * nobody knows to look for.
 */
export function FormScreen({ title, lead, icon, hue = "points", children, after, footer, footerMore, back = true, backFallback }: FormScreenProps) {
  const { space } = useTheme();
  const { crowded, onRoom, onForm } = useCrowded();
  return (
    <Screen
      scroll
      onRoom={onRoom}
      footer={
        footer || footerMore ? (
          <>
            {footer}
            {crowded ? null : footerMore}
          </>
        ) : undefined
      }
    >
      <View onLayout={(e) => onForm(e.nativeEvent.layout.height)} testID="form-body">
        {back ? <BackButton fallback={backFallback} /> : <View style={{ height: space.xl }} />}
        <View style={{ gap: space.xs, marginTop: crowded ? space.xs : space.lg, marginBottom: crowded ? space.md : space.xl }}>
          {icon && !crowded ? (
            <View style={{ marginBottom: space.xs }} testID="form-picture">
              <IconTile icon={icon} hue={hue} size={60} solid />
            </View>
          ) : null}
          <Text variant="title1" accessibilityRole="header">
            {title}
          </Text>
          {typeof lead === "string" ? <Text variant="lead">{lead}</Text> : lead}
        </View>
        <View style={{ gap: space.lg }}>{children}</View>
      </View>
      {after ? <View style={{ marginTop: space.lg }}>{after}</View> : null}
    </Screen>
  );
}

/**
 * Whether the keyboard is up and the form too tall for what it leaves. Once so, it stays so until the
 * keyboard goes: the smaller form fits again, and the page would jump to and fro.
 */
function useCrowded() {
  const keyboard = useKeyboardTop() !== null;
  const [room, onRoom] = useState(0);
  const [form, onForm] = useState(0);
  const [crowded, setCrowded] = useState(false);
  if (crowded ? !keyboard : keyboard && room > 0 && form > room) setCrowded(!crowded);
  return { crowded, onRoom, onForm };
}
