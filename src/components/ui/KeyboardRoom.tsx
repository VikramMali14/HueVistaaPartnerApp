import { useEffect, useState, type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, View, type StyleProp, type ViewStyle } from "react-native";

export interface KeyboardRoomProps {
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/**
 * The page, kept above the keyboard. Android draws edge to edge, so the window no longer gets shorter
 * for the keyboard by itself.
 *
 * React Native's own view waits to be told that the keyboard came. A page opened with it already up —
 * the code's, straight from the number's — is never told, and its button stays behind the keys. So on
 * Android the page also looks for itself as it opens.
 */
export function KeyboardRoom({ style, children }: KeyboardRoomProps) {
  if (Platform.OS === "android") return <LookingRoom style={style}>{children}</LookingRoom>;
  return (
    <KeyboardAvoidingView style={style} behavior="padding">
      {children}
    </KeyboardAvoidingView>
  );
}

function LookingRoom({ style, children }: KeyboardRoomProps) {
  const top = useKeyboardTop();
  const [foot, setFoot] = useState(0);
  return (
    <View
      style={[style, { paddingBottom: top === null ? 0 : Math.max(foot - top, 0) }]}
      onLayout={({ nativeEvent: { layout } }) => setFoot(layout.y + layout.height)}
    >
      {children}
    </View>
  );
}

/** How far down the screen the keyboard starts, or null while there is none. A browser never says. */
export function useKeyboardTop(): number | null {
  const [top, setTop] = useState<number | null>(() => (Platform.OS === "web" ? null : (Keyboard.metrics()?.screenY ?? null)));
  useEffect(() => {
    const up = Keyboard.addListener("keyboardDidShow", (e) => setTop(e.endCoordinates.screenY));
    const down = Keyboard.addListener("keyboardDidHide", () => setTop(null));
    return () => {
      up.remove();
      down.remove();
    };
  }, []);
  return top;
}
