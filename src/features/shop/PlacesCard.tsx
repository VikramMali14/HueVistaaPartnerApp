import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import type { Place } from "@/api/endpoints/shop";
import { Button, Card, Icon, type IconName, Text, useTight } from "@/components/ui";
import { t } from "@/i18n";
import { openWebPage, webPages } from "@/lib/open-web";
import { useTheme } from "@/theme";

import { canDo, placeKind, placeKindLabel, placePeopleLabel, radiusLabel, siteDaysLabel } from "./words";

/** Somebody who can be given a site or an area of their own. */
export interface PlacePerson {
  staffId: string;
  staffName: string;
}

const ICON: Record<ReturnType<typeof placeKind>, IconName> = { PLACE: "map-pin", AREA: "area", SITE: "home" };

/**
 * Where the shop's staff mark themselves present from: the shop, its godown.
 *
 * Saving or changing one is on the shop's website, which can ask the phone's browser where it is, or
 * take a pin on a map. This app never asks where the phone is and has no permission to
 * (docs/play-store.md, "Permissions").
 *
 * Where the register is TeamVistaa's, it says so in `features`, and a place can be more:
 * - PLACE_KINDS: a customer's site, for the days the work lasts, or an area a field worker covers;
 * - PLACE_PEOPLE: a site or an area for chosen people only (the painters at the site, the delivery
 *   boy's area); anybody else marking there is asked why.
 */
export function PlacesCard({
  places,
  staff = [],
  features,
}: {
  places: Place[];
  /** The shop's people, to name those a site or an area is for. */
  staff?: PlacePerson[];
  features?: readonly string[];
}) {
  const { colors, space } = useTheme();
  // The distance beside a name leaves large text too little of a small phone's line: it stands under it there.
  const under = useTight();
  const kinds = canDo({ features }, "PLACE_KINDS");
  const people = canDo({ features }, "PLACE_PEOPLE");
  const names = useMemo(() => new Map(staff.map((p) => [p.staffId, p.staffName])), [staff]);

  return (
    <Card testID="places" style={{ gap: space.sm }}>
      <Text variant="title3" accessibilityRole="header">
        {t("shop.register.places")}
      </Text>
      {places.length === 0 ? (
        <Text variant="body" tone="soft">
          {t("shop.register.noPlaces")}
        </Text>
      ) : (
        places.map((place) => {
          const kind = placeKind(place);
          const details = [
            kinds ? placeKindLabel(kind) : null,
            kind === "SITE" ? siteDaysLabel(place) : null,
            people ? placePeopleLabel(place.staffIds, names) : null,
            under ? radiusLabel(place.radiusMetres) : null,
          ].filter(Boolean);
          return (
            <View key={place.id} style={[styles.place, { opacity: place.openToday === false ? 0.6 : 1 }]} testID={`place-${place.id}`}>
              <Icon name={ICON[kind]} size={18} color={colors.accentText} style={styles.icon} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{place.name}</Text>
                {details.length > 0 ? (
                  <Text variant="small" tone="mute" testID={`place-${place.id}-details`}>
                    {details.join(" · ")}
                  </Text>
                ) : null}
              </View>
              {under ? null : (
                <Text variant="small" tone="mute">
                  {radiusLabel(place.radiusMetres)}
                </Text>
              )}
            </View>
          );
        })
      )}
      <Button
        variant="secondary"
        icon="external-link"
        label={t("shop.register.savePlace")}
        onPress={() => void openWebPage(webPages.shopAttendance)}
        testID="place-save"
      />
      <Text variant="small" tone="mute">
        {t("shop.register.savePlaceNote")}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  place: { flexDirection: "row", alignItems: "flex-start", gap: 10, minHeight: 32 },
  icon: { marginTop: 2 },
});
