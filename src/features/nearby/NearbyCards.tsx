import type { ReactNode } from "react";
import { Linking, StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import type { NearbyPainter, NearbyShop } from "@/api/endpoints/nearby";
import { Avatar, Button, Card, Icon, Pill, RemoteImage, Text } from "@/components/ui";
import { displayPhone } from "@/features/painter/redeem";
import { t } from "@/i18n";
import { useAlive } from "@/lib/use-alive";
import { useSubmit } from "@/lib/use-submit";
import { useTheme } from "@/theme";

import { distanceLabel, shopAddress, shopDirectionsHref, shopHours, telHref, whatsappHref } from "./nearby";
import { usePainterPhone } from "./use-nearby";

/** How wide a painter's face is on their card. */
const PHOTO = 72;

/** Opens a link the phone may have nothing for (tel: on a tablet): nothing happens then. */
function open(url: string | null) {
  if (url) void Linking.openURL(url).catch(() => {});
}

/**
 * One painter as a customer sees them (C32) — and as the painter sees their own card (P5, My card),
 * with `actions` standing in for the call. As the website's PainterCard: the photo (or the first
 * letter of the name), the name, the town and PIN code they work in, their address, the badge, and
 * the stars customers gave. Not how far away they are, and no divisions. Nothing else a painter
 * fills in is shown to customers.
 */
export function PainterCardBody({ painter: p, actions }: { painter: NearbyPainter; actions?: ReactNode }) {
  const { colors, space } = useTheme();
  const name = p.name?.trim() || t("nearby.painter");
  const rated = p.rating != null && p.ratingCount > 0;
  return (
    <View style={{ gap: space.md }}>
      <View style={[styles.painterHead, { gap: space.md }]}>
        {p.photoUrl ? (
          <RemoteImage url={p.photoUrl} style={styles.photo} accessibilityLabel={t("nearby.photoOf", { name })} />
        ) : (
          <Avatar name={name.split(/\s+/)[0]} size={PHOTO} hue="customers" />
        )}
        <View style={[styles.fill, { gap: 3 }]}>
          <Text variant="title3" accessibilityRole="header">
            {name}
          </Text>
          {p.place?.trim() ? (
            <Text variant="smallStrong" tone="accent" testID={`painter-place-${p.id}`}>
              {p.pincode ? `${p.place.trim()} · ${p.pincode}` : p.place.trim()}
            </Text>
          ) : null}
          {p.address?.trim() ? (
            <Text variant="small" tone="soft" testID={`painter-address-${p.id}`}>
              {p.address.trim()}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={[styles.row, styles.wrap, { gap: space.sm }]}>
        {p.certified !== false ? <Pill label={t("nearby.certified")} tone="success" icon="certified" testID="painter-certified" /> : null}
        <View style={[styles.row, { gap: 4 }]} testID="painter-rating">
          <Icon name="star" size={18} color={rated ? colors.sun : colors.ruleStrong} />
          <Text variant="small" tone={rated ? "default" : "mute"}>
            {rated ? ratingLine(p.rating!, p.ratingCount) : t("painter.profile.noReviews")}
          </Text>
        </View>
      </View>
      {actions}
    </View>
  );
}

/** "4.6 · 18 reviews". */
export function ratingLine(rating: number, count: number): string {
  return count === 1 ? t("painter.profile.ratingOne", { rating: rating.toFixed(1) }) : t("painter.profile.rating", { rating: rating.toFixed(1), n: count });
}

/**
 * A painter in the search, with the one way to reach them: **Call** asks for their number
 * (it isn't in the search, so the list can't be walked for numbers) and dials it at once;
 * from then on the number shows, with WhatsApp when it can be placed.
 */
export function PainterCard({ painter }: { painter: NearbyPainter }) {
  const { space } = useTheme();
  const contact = usePainterPhone(painter.id);
  const phone = contact.data?.phone ?? null;
  const calling = useSubmit();
  const alive = useAlive();

  // One press, one call: a second tap while the number comes is dropped, and a number that
  // comes after the card has gone dials nothing.
  const call = () =>
    void calling.run(async () => {
      if (phone) return open(telHref(phone));
      const asked = await contact.refetch();
      if (asked.data && alive.current) open(telHref(asked.data.phone));
    });

  const wa = whatsappHref(phone);
  const actions = (
    <View style={{ gap: space.xs }}>
      {/* On a line of its own: inside the button, beside WhatsApp, a phone's width cuts it off. */}
      {phone ? (
        <Text variant="bodyStrong" selectable testID={`phone-${painter.id}`}>
          {displayPhone(phone)}
        </Text>
      ) : null}
      <View style={[styles.row, { gap: space.xs }]}>
        <View style={styles.fill}>
          <Button
            icon="phone"
            label={contact.isFetching ? t("nearby.gettingNumber") : t("nearby.call")}
            accessibilityHint={phone ? t("nearby.callNumber", { phone: displayPhone(phone) }) : t("nearby.callHint")}
            onPress={call}
            loading={contact.isFetching}
            testID={`call-${painter.id}`}
          />
        </View>
        {wa ? <Button variant="secondary" block={false} label={t("nearby.whatsapp")} onPress={() => open(wa)} testID={`whatsapp-${painter.id}`} /> : null}
      </View>
      {contact.isError && !phone ? (
        <Text variant="small" tone="danger" accessibilityLiveRegion="polite" testID={`call-error-${painter.id}`}>
          {messageFor(contact.error, t("nearby.numberFailed"))}
        </Text>
      ) : null}
    </View>
  );

  return (
    <Card>
      <PainterCardBody painter={painter} actions={actions} />
    </Card>
  );
}

/**
 * A shop: name and distance, the town and PIN code it is in (as a painter's card says where they
 * work), its street and when it's open — Directions, and Call when dialable. As the website's
 * shop card.
 */
export function ShopCard({ shop: s }: { shop: NearbyShop }) {
  const { space } = useTheme();
  const address = shopAddress(s);
  const hours = shopHours(s.openingHours);
  const tel = telHref(s.phone);
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <View style={styles.head}>
          <View style={[styles.fill, { gap: 2 }]}>
            <Text variant="title3" accessibilityRole="header">
              {s.name}
            </Text>
            {s.place?.trim() ? (
              <Text variant="small" tone="accent" testID={`shop-place-${s.id}`}>
                {s.pincode ? `${s.place.trim()} · ${s.pincode}` : s.place.trim()}
              </Text>
            ) : null}
          </View>
          <Text variant="small" tone="accent">
            {distanceLabel(s.distanceKm)}
          </Text>
        </View>
        {address ? <Text variant="body">{address}</Text> : null}
        {hours ? (
          <Text variant="small" tone="mute">
            {hours}
          </Text>
        ) : null}
        <View style={[styles.row, { gap: space.xs }]}>
          <View style={styles.fill}>
            <Button icon="directions" label={t("nearby.directions")} onPress={() => open(shopDirectionsHref(s))} testID={`directions-${s.id}`} />
          </View>
          {tel ? <Button variant="secondary" block={false} icon="phone" label={t("nearby.call")} accessibilityHint={s.phone ?? undefined} onPress={() => open(tel)} testID={`shop-call-${s.id}`} /> : null}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  painterHead: { flexDirection: "row", alignItems: "center" },
  photo: { width: PHOTO, height: PHOTO, borderRadius: PHOTO / 2 },
  row: { flexDirection: "row", alignItems: "center" },
  wrap: { flexWrap: "wrap" },
  fill: { flex: 1 },
});
