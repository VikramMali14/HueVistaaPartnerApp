import { CameraView, type BarcodeScanningResult } from "expo-camera";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Banner, Button, ColourScreen, Icon, QrFrame, SignalBar, Text, useSignal } from "@/components/ui";
import { BoardPicture } from "@/features/painter/BoardPicture";
import { pageForCode } from "@/features/painter/reward-token";
import { ScanWays } from "@/features/painter/ScanWays";
import { t } from "@/i18n";
import { useCameraPermission } from "@/lib/use-camera-permission";
import { useTheme } from "@/theme";

/**
 * P3 · Scan. Web reference: HueVistaaPainter app/(app)/(painter)/scan/scan-screen.tsx,
 * components/app/qr-scanner.tsx.
 *
 * The camera filling the tab with the viewfinder and a torch, and two ways round it: the
 * board's PDF (P7) and typing the code (P8). Every read goes through pageForCode — a board's QR
 * goes on to P6 with a tap of the hand, and a customer's referral QR to its own page; anybody
 * else's is said to be so here, without asking the server. The camera reads every frame, so each
 * text is handled once until the screen is come back to; and it runs only while this tab is the one
 * showing (tabs stay mounted), so it never holds the camera from behind another screen.
 */
export default function PainterScan() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { colors, radius, space } = useTheme();
  // Nothing is loaded here: only having no connection at all is worth saying.
  const offline = useSignal() === "none";
  const [permission, requestPermission] = useCameraPermission();
  const [focused, setFocused] = useState(false);
  const [torch, setTorch] = useState(false);
  const [notOurs, setNotOurs] = useState(false);
  const [broken, setBroken] = useState(false);
  /** The camera's height left between the words and the panel: the frame is no taller, on a short phone. */
  const [between, setBetween] = useState(0);
  const delivered = useRef<string | null>(null);
  // A ref, so frames arriving in the same instant see it at once; the state dims the frame.
  const leaving = useRef(false);
  const [handled, setHandled] = useState(false);

  useFocusEffect(
    useCallback(() => {
      // Back on this tab: whatever was read before may be read again ("Scan another"), and a camera
      // that wouldn't open is tried again (another app may have been using it).
      delivered.current = null;
      leaving.current = false;
      setHandled(false);
      setNotOurs(false);
      setBroken(false);
      setFocused(true);
      return () => {
        setFocused(false);
        setTorch(false);
      };
    }, []),
  );

  const onRead = ({ data }: BarcodeScanningResult) => {
    if (leaving.current || !data || data === delivered.current) return;
    delivered.current = data;
    const page = pageForCode(data);
    if (!page) {
      setNotOurs(true);
      return;
    }
    leaving.current = true;
    setHandled(true);
    setNotOurs(false);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    router.push(page);
  };

  if (!permission) {
    return (
      <View style={[styles.fill, styles.center, { backgroundColor: colors.bg }]} testID="scan-starting">
        <ActivityIndicator color={colors.accentText} />
      </View>
    );
  }

  if (!permission.granted || broken) {
    const denied = !permission.canAskAgain;
    const off = broken || denied;
    return (
      <ColourScreen
        hue="points"
        ghost={off ? "camera-off" : "camera"}
        title={denied && !broken ? t("painter.scan.deniedTitle") : t("painter.scan.askTitle")}
        lede={broken ? t("painter.scan.noCamera") : denied ? t("painter.scan.deniedBody") : t("painter.scan.askBody")}
        contentStyle={{ gap: space.lg }}
        testID="scan-permission"
      >
        <View style={styles.picture}>
          {/* Smaller on a short phone, so the button and the other two ways are in view under it. */}
          <BoardPicture width={Math.min(190, height * 0.22)} />
          <Text variant="small" tone="soft" align="center">
            {t("painter.scan.where")}
          </Text>
        </View>
        {broken ? null : denied ? (
          <Button label={t("painter.scan.openSettings")} icon="settings" onPress={() => void Linking.openSettings()} />
        ) : (
          <Button variant="sun" label={t("painter.scan.allow")} icon="camera" onPress={() => void requestPermission()} testID="scan-allow" />
        )}
        <ScanWays />
      </ColourScreen>
    );
  }

  return (
    <View style={[styles.fill, styles.dark]} testID="scan-camera">
      {focused ? (
        <>
          <StatusBar style="light" />
          <CameraView
            style={StyleSheet.absoluteFill}
            facing="back"
            enableTorch={torch}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={onRead}
            onMountError={() => setBroken(true)}
            testID="camera"
          />
        </>
      ) : null}
      {offline ? <SignalBar signal="none" under={insets.top} /> : null}
      {/* Shaded behind the words, whatever the camera is pointed at: white paper, most often. It fades only below them. */}
      <LinearGradient colors={SHADE} style={[styles.top, { paddingTop: (offline ? 0 : insets.top) + space.md, paddingHorizontal: space.gutter, paddingBottom: space.xs, gap: space.md }]}>
        <View style={[styles.fill, { gap: 2 }]}>
          <Text variant="title1" color="#ffffff" accessibilityRole="header">
            {t("painter.scan.title")}
          </Text>
          <Text variant="body" color="#e6ebff">
            {t("painter.scan.hint")}
          </Text>
        </View>
        <Pressable
          onPress={() => setTorch((on) => !on)}
          accessibilityRole="button"
          accessibilityLabel={torch ? t("painter.scan.torchOff") : t("painter.scan.torchOn")}
          hitSlop={6}
          style={({ pressed }) => [styles.torch, { backgroundColor: torch ? colors.sun : "rgba(255,255,255,.18)", opacity: pressed ? 0.7 : 1 }]}
          testID="scan-torch"
        >
          <Icon name={torch ? "flash" : "flash-off"} size={26} color={torch ? colors.sunOn : "#ffffff"} />
        </Pressable>
      </LinearGradient>
      <LinearGradient colors={FADE} style={{ height: space.xl }} pointerEvents="none" />
      <View style={[styles.fill, styles.center]} onLayout={(e) => setBetween(e.nativeEvent.layout.height)}>
        <QrFrame dim={handled} size={between ? Math.max(140, Math.min(240, between - space.xl)) : undefined} />
      </View>
      <View style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: space.gutter, paddingBottom: space.xl, gap: space.md }}>
        {notOurs ? <Banner tone="warning" message={t("painter.scan.notOurs")} testID="scan-not-ours" /> : null}
        <Text variant="smallStrong" tone="soft" align="center">
          {t("painter.scan.cantScan")}
        </Text>
        <ScanWays />
      </View>
    </View>
  );
}

/** Over a white sheet the small words keep 4.5 to 1 as long as the shade is .62 or more. */
const SHADE = ["rgba(4,8,28,.84)", "rgba(4,8,28,.68)"] as const;
const FADE = ["rgba(4,8,28,.68)", "rgba(4,8,28,0)"] as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  dark: { backgroundColor: "#04081c" },
  center: { alignItems: "center", justifyContent: "center" },
  picture: { alignItems: "center", gap: 12 },
  top: { flexDirection: "row", alignItems: "flex-start" },
  torch: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
});
