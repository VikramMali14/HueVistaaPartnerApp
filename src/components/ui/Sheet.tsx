import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "@/i18n";
import { hairline, motion, useTheme } from "@/theme";

import { useKeyboardTop } from "./KeyboardRoom";
import { ReplyPage, useReplies } from "./Reply";
import { Text } from "./Text";
import { useReducedMotion } from "./use-reduced-motion";

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  testID?: string;
}

/**
 * A bottom sheet: the page dims, the panel rises with a grabber. Tapping outside or the
 * phone's back button closes it. Tall content scrolls inside, up to 85% of the screen. With a
 * field in it, it stands on the keyboard.
 */
export function Sheet({ visible, onClose, title, children, testID }: SheetProps) {
  const { colors, radius, space } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  const keyboard = useKeyboardTop();
  const [height, setHeight] = useState(0);
  const up = keyboard !== null && height > keyboard;
  const page = useRef<ScrollView>(null);
  const replies = useReplies(page);

  useEffect(() => {
    if (!visible) return;
    shown.setValue(0);
    Animated.timing(shown, { toValue: 1, duration: reduced ? 0 : motion.normal, useNativeDriver: true }).start();
  }, [visible, reduced, shown]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.fill} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} testID={testID}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, opacity: shown }]}>
          <Pressable
            style={styles.fill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t("common.close")}
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.panel,
            {
              backgroundColor: colors.surface,
              borderColor: colors.rule,
              borderTopLeftRadius: radius.lg,
              borderTopRightRadius: radius.lg,
              bottom: up ? height - keyboard : 0,
              maxHeight: up ? keyboard - insets.top - space.xs : "85%",
              paddingBottom: (up ? 0 : insets.bottom) + space.md,
              transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [320, 0] }) }],
            },
          ]}
        >
          <View style={[styles.grabber, { backgroundColor: colors.ruleStrong }]} />
          <ScrollView
            ref={page}
            bounces={false}
            keyboardShouldPersistTaps="handled"
            onLayout={replies.look}
            onContentSizeChange={replies.look}
            onScrollBeginDrag={replies.forget}
            contentContainerStyle={{ paddingHorizontal: space.gutter, paddingTop: space.md, gap: space.md }}
          >
            {title ? (
              <Text variant="title2" accessibilityRole="header">
                {title}
              </Text>
            ) : null}
            <ReplyPage value={replies.bring}>{children}</ReplyPage>
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: {
    position: "absolute",
    left: 0,
    right: 0,
    borderWidth: hairline,
    borderBottomWidth: 0,
  },
  grabber: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, marginTop: 10 },
});
