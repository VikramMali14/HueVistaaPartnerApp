import type { Href } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { BackButton, IconTile, Screen, Text, useKeyboardTop, useTight, type IconName } from "@/components/ui";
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
 * fit over it, the picture and the second way on make room; on a phone shorter still, so does the
 * lead, and the title moves up beside the arrow. A password box behind the button is one nobody
 * knows to look for.
 *
 * With the largest text on a small phone there is little room before any keyboard: no picture then,
 * and the second way on stands under the fields.
 */
export function FormScreen({ title, lead, icon, hue = "points", children, after, footer, footerMore, back = true, backFallback }: FormScreenProps) {
  const { space } = useTheme();
  const { given, onRoom, onForm } = useRoomForFields();
  const cramped = useTight();
  const crowded = given > 0;
  const tight = given > 1;
  return (
    <Screen
      scroll
      onRoom={onRoom}
      footer={
        footer || footerMore ? (
          <>
            {footer}
            {crowded || cramped ? null : footerMore}
          </>
        ) : undefined
      }
    >
      <View onLayout={(e) => onForm(e.nativeEvent.layout.height)} testID="form-body">
        <View style={tight ? [styles.line, { gap: space.sm, marginBottom: space.xs }] : null}>
          {back ? <BackButton fallback={backFallback} /> : tight ? null : <View style={{ height: space.xl }} />}
          <View style={tight ? styles.beside : { gap: space.xs, marginTop: crowded ? space.xs : space.lg, marginBottom: crowded ? space.md : space.xl }}>
            {icon && !crowded && !cramped ? (
              <View style={{ marginBottom: space.xs }} testID="form-picture">
                <IconTile icon={icon} hue={hue} size={60} solid />
              </View>
            ) : null}
            <Text variant={tight ? "title3" : "title1"} accessibilityRole="header">
              {title}
            </Text>
            {tight ? null : typeof lead === "string" ? <Text variant="lead">{lead}</Text> : lead}
          </View>
        </View>
        <View style={{ gap: tight ? space.sm : space.lg }}>{children}</View>
      </View>
      {after ? <View style={{ marginTop: space.lg }}>{after}</View> : null}
      {cramped && footerMore ? <View style={{ marginTop: space.lg }}>{footerMore}</View> : null}
    </Screen>
  );
}

/**
 * How much of the page has made room for the fields while the keyboard is up: nothing (0), the picture
 * and the second way on (1), the lead too (2). What has gone stays gone until the keyboard does: the
 * smaller form fits again, and the page would jump to and fro.
 */
function useRoomForFields() {
  const keyboard = useKeyboardTop() !== null;
  const [room, onRoom] = useState(0);
  const [form, onForm] = useState(0);
  const [given, setGiven] = useState(0);
  const short = keyboard && room > 0 && form > room;
  if (keyboard ? short && given === 0 : given > 0) setGiven(keyboard ? 1 : 0);
  // The form without its picture is measured before anything more is asked of it.
  useEffect(() => {
    if (!short || given !== 1) return;
    const measured = setTimeout(() => setGiven(2), 80);
    return () => clearTimeout(measured);
  }, [short, given, room, form]);
  return { given, onRoom, onForm };
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center" },
  // As far down as the arrow's own margin puts it.
  beside: { flex: 1, paddingTop: 8 },
});
