import { Stack, useRouter } from "expo-router";
import { useEffect } from "react";

import { useGuard } from "@/auth/guards";
import { photoUnderWay } from "@/lib/phone-copies";
import { useTheme } from "@/theme";

/** The painter's app — PAINTER accounts only (docs/screens.md). */
export default function PainterLayout() {
  const { colors } = useTheme();
  const router = useRouter();
  const blocked = useGuard((profile) => profile.role === "PAINTER");
  const open = blocked === null;

  // The phone closed the app to make room for its camera. The painter was on their card, and that page
  // sends the photo they have just taken.
  useEffect(() => {
    if (open && photoUnderWay()) router.navigate("/painter/card");
  }, [open, router]);

  if (blocked) return blocked;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
