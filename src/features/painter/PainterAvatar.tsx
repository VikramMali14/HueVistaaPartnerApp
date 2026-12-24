import { StyleSheet, View } from "react-native";

import { useSession } from "@/auth/session";
import { Avatar, RemoteImage } from "@/components/ui";
import { givenName } from "@/features/account/display-name";

import { ownPhotoUrl } from "./listing";
import { usePainterProfile } from "./use-painter";

/** The painter's own photo — the one on their card — or their initials, ringed in white to sit on a coloured block. */
export function PainterAvatar({ size = 48 }: { size?: number }) {
  const { profile } = useSession();
  const photo = ownPhotoUrl(usePainterProfile().data?.photoVersion);
  const ring = Math.max(2, Math.round(size / 24));
  const inner = size - ring * 2;
  return (
    <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}>
      {photo ? <RemoteImage url={photo} style={{ width: inner, height: inner, borderRadius: inner / 2 }} /> : <Avatar name={givenName(profile)} size={inner} hue="rewards" solid />}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { backgroundColor: "#ffffff", alignItems: "center", justifyContent: "center" },
});
