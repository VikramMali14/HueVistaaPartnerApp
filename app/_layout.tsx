// Import each weight by its own path: the package root pulls in all 18 Poppins files.
import { Poppins_400Regular } from "@expo-google-fonts/poppins/400Regular";
import { Poppins_500Medium } from "@expo-google-fonts/poppins/500Medium";
import { Poppins_600SemiBold } from "@expo-google-fonts/poppins/600SemiBold";
import { Poppins_700Bold } from "@expo-google-fonts/poppins/700Bold";
import { Poppins_800ExtraBold } from "@expo-google-fonts/poppins/800ExtraBold";
import { QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { NavigationBar } from "expo-navigation-bar";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { connectQueryClientToApp, queryClient } from "@/api/query-client";
import { SessionProvider, useSession } from "@/auth/session";
import { ErrorState, Screen, ToastProvider } from "@/components/ui";
import { t } from "@/i18n";
import { loadLanguage } from "@/i18n/language";
import { useTheme } from "@/theme";

// Keep the native splash up until the fonts are in and the session is known.
void SplashScreen.preventAutoHideAsync();

/** A screen that throws while drawing: the way back, never a white page. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <Screen>
      <ErrorState message={t("errors.screenBroke")} onRetry={() => void retry()} />
    </Screen>
  );
}

/**
 * Never hold the splash longer than this, whatever hasn't come by then. No session: app/index.tsx says
 * "Still connecting…". No fonts: the phone's own letters. No answer about the language: the phone's.
 */
const SPLASH_MAX_MS = 8_000;

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    Poppins_800ExtraBold,
  });

  // The language is read from the phone before anything is drawn, so no screen shows in the wrong one.
  const [languageReady, setLanguageReady] = useState(false);
  const [waitedTooLong, setWaitedTooLong] = useState(false);
  useEffect(() => {
    void loadLanguage().finally(() => setLanguageReady(true));
    const timer = setTimeout(() => setWaitedTooLong(true), SPLASH_MAX_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => connectQueryClientToApp(), []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <ToastProvider>
              <Root ready={(fontsLoaded || Boolean(fontError)) && languageReady} waitedTooLong={waitedTooLong} />
            </ToastProvider>
          </SessionProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function Root({ ready, waitedTooLong }: { ready: boolean; waitedTooLong: boolean }) {
  const { state } = useSession();
  const { colors, scheme } = useTheme();

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(colors.bg);
  }, [colors.bg]);

  const canShow = waitedTooLong || (ready && state.status !== "loading");
  useEffect(() => {
    if (canShow) void SplashScreen.hideAsync();
  }, [canShow]);

  if (!ready && !waitedTooLong) return null;

  return (
    <>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* Back, Home and Recents, on a phone that has them along its foot: dark on a light page. The strip
          behind them is asked for in app.json, since the splash screen's theme has none on Android 10 and 11. */}
      <NavigationBar style={scheme === "dark" ? "light" : "dark"} />
      {/* A new language redraws every screen in place: each one draws with the theme, which
          follows the language (theme/index.ts useTheme). */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: "slide_from_right" }} />
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
