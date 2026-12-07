import Feather from "@expo/vector-icons/Feather";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { shopApi, type Place, type PlaceSave } from "@/api/endpoints/shop";
import { Button, Card, Chip, Sheet, Text, TextField, useToast } from "@/components/ui";
import { t } from "@/i18n";
import { buzz } from "@/lib/haptics";
import { useTheme } from "@/theme";

import { whereAmI } from "./position";
import { addDays, canDo, dayFromToday, placeKind, placeKindLabel, placePeopleLabel, radiusLabel, siteDaysLabel } from "./words";

/** Somebody who can be given a site or an area of their own. */
export interface PlacePerson {
  staffId: string;
  staffName: string;
}

type Choice = "shop" | "godown" | "site" | "area";

/** How long a site saved from the phone lasts: days after today, today included. */
const SITE_DAYS = [
  { days: 0, label: "shop.register.siteToday" },
  { days: 6, label: "shop.register.siteWeek" },
  { days: 13, label: "shop.register.siteTwoWeeks" },
  { days: 29, label: "shop.register.siteMonth" },
] as const;

/** How far round the owner an area reaches. */
const AREA_RADII = [1000, 2000, 5000] as const;

const ICON: Record<ReturnType<typeof placeKind>, keyof typeof Feather.glyphMap> = { PLACE: "map-pin", AREA: "map", SITE: "home" };

/**
 * Where the shop's staff mark themselves present from — the shop, its godown — and saving one from
 * where the owner stands: the one thing here a phone does better than the website. Each is kept by
 * name; saving a name again moves it. The server wants the phone sure of where it is to within
 * 100 m (500 m for an area), and says so in its own words when it isn't.
 *
 * Where the register is TeamVistaa's, it says so in `features`, and a place can be more:
 * - PLACE_KINDS: a customer's site, for the days the work lasts, or an area a field worker covers —
 *   saved standing at the site, or in the middle of the area;
 * - PLACE_PEOPLE: a site or an area for chosen people only (the painters at the site, the delivery
 *   boy's area); anybody else marking there is asked why.
 * Changing a place, or putting one on the map, is on the website.
 */
export function PlacesCard({
  orgId,
  places,
  onSaved,
  staff = [],
  features,
}: {
  orgId: string;
  places: Place[];
  onSaved: (places: Place[]) => void;
  /** The shop's people, to give a site or an area to some of them. */
  staff?: PlacePerson[];
  features?: readonly string[];
}) {
  const { colors, space } = useTheme();
  const toast = useToast();
  const kinds = canDo({ features }, "PLACE_KINDS");
  const people = canDo({ features }, "PLACE_PEOPLE");
  const names = useMemo(() => new Map(staff.map((p) => [p.staffId, p.staffName])), [staff]);
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<Choice>("shop");
  const [label, setLabel] = useState("");
  const [days, setDays] = useState<number>(6);
  const [radius, setRadius] = useState<number>(2000);
  const [chosen, setChosen] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const named = choice === "site" || choice === "area";

  /** Ticking somebody makes it theirs alone; unticking the last makes it everybody's again. */
  const toggle = (staffId: string) =>
    setChosen((ids) => (ids.includes(staffId) ? ids.filter((id) => id !== staffId) : [...ids, staffId]));

  const save = async () => {
    const name = choice === "shop" ? t("shop.register.placeShop") : choice === "godown" ? t("shop.register.placeGodown") : label.trim();
    if (!name) {
      buzz.warning();
      setError(t("shop.register.placeNameMissing"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const where = await whereAmI();
      if (where.kind !== "here") {
        buzz.warning();
        setError(t("shop.register.placeNoFix"));
        return;
      }
      const body: PlaceSave = { name, ...where.position };
      if (named) {
        body.kind = choice === "site" ? "SITE" : "AREA";
        if (choice === "area") body.radiusMetres = radius;
        if (choice === "site") {
          const today = dayFromToday(0);
          body.startsOn = today;
          body.endsOn = addDays(today, days);
        }
        if (people) body.staffIds = chosen;
      }
      const saved = await shopApi.savePlace(orgId, body);
      buzz.success();
      onSaved(saved);
      setOpen(false);
      setLabel("");
      setChosen([]);
      toast.show(t("shop.register.placeSaved"), "success");
    } catch (err) {
      buzz.warning();
      setError(messageFor(err, t("shop.register.placeFailed")));
    } finally {
      setBusy(false);
    }
  };

  const choices: { id: Choice; label: string }[] = [
    { id: "shop", label: t("shop.register.placeShop") },
    { id: "godown", label: t("shop.register.placeGodown") },
    ...(kinds
      ? [
          { id: "site" as const, label: t("shop.register.kindSite") },
          { id: "area" as const, label: t("shop.register.kindArea") },
        ]
      : []),
  ];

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
          ].filter(Boolean);
          return (
            <View key={place.id} style={[styles.place, { opacity: place.openToday === false ? 0.6 : 1 }]} testID={`place-${place.id}`}>
              <Feather name={ICON[kind]} size={18} color={colors.accentText} style={styles.icon} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{place.name}</Text>
                {details.length > 0 ? (
                  <Text variant="small" tone="mute" testID={`place-${place.id}-details`}>
                    {details.join(" · ")}
                  </Text>
                ) : null}
              </View>
              <Text variant="small" tone="mute">
                {radiusLabel(place.radiusMetres)}
              </Text>
            </View>
          );
        })
      )}
      <Button
        variant="secondary"
        icon="crosshair"
        label={t("shop.register.savePlace")}
        onPress={() => {
          setError(null);
          setOpen(true);
        }}
        testID="place-save"
      />

      <Sheet visible={open} onClose={busy ? () => {} : () => setOpen(false)} title={t("shop.register.savePlaceTitle")} testID="place-sheet">
        <View style={{ gap: space.md }}>
          <Text variant="body" tone="soft">
            {kinds ? t("shop.register.savePlaceBodyKinds") : t("shop.register.savePlaceBody")}
          </Text>
          <View style={{ gap: space.xs }}>
            <Text variant="fieldLabel">{kinds ? t("shop.register.placeWhat") : t("shop.register.placeName")}</Text>
            <View style={[styles.chips, { gap: space.xs }]}>
              {choices.map((c) => (
                <Chip
                  key={c.id}
                  label={c.label}
                  role="radio"
                  selected={choice === c.id}
                  disabled={busy}
                  onPress={() => {
                    setError(null);
                    setChoice(c.id);
                  }}
                  testID={`place-name-${c.id}`}
                />
              ))}
            </View>
          </View>
          {named ? (
            <TextField
              label={t("shop.register.placeName")}
              value={label}
              onChangeText={setLabel}
              maxLength={40}
              placeholder={choice === "site" ? t("shop.register.placeNameSite") : t("shop.register.placeNameArea")}
              editable={!busy}
              testID="place-label"
            />
          ) : null}
          {choice === "site" ? (
            <View style={{ gap: space.xs }}>
              <Text variant="fieldLabel">{t("shop.register.siteHowLong")}</Text>
              <View style={[styles.chips, { gap: space.xs }]}>
                {SITE_DAYS.map((d) => (
                  <Chip
                    key={d.days}
                    label={t(d.label)}
                    role="radio"
                    selected={days === d.days}
                    disabled={busy}
                    onPress={() => setDays(d.days)}
                    testID={`place-days-${d.days}`}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {choice === "area" ? (
            <View style={{ gap: space.xs }}>
              <Text variant="fieldLabel">{t("shop.register.areaHowBig")}</Text>
              <View style={[styles.chips, { gap: space.xs }]}>
                {AREA_RADII.map((r) => (
                  <Chip
                    key={r}
                    label={radiusLabel(r)}
                    role="radio"
                    selected={radius === r}
                    disabled={busy}
                    onPress={() => setRadius(r)}
                    testID={`place-radius-${r}`}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {named && people ? (
            <View style={{ gap: space.xs }}>
              <Text variant="fieldLabel">{t("shop.register.placeWho")}</Text>
              <View style={[styles.chips, { gap: space.xs }]}>
                <Chip
                  label={t("shop.register.everybody")}
                  selected={chosen.length === 0}
                  disabled={busy}
                  onPress={() => setChosen([])}
                  testID="place-who-all"
                />
                {staff.map((p) => (
                  <Chip
                    key={p.staffId}
                    label={p.staffName}
                    selected={chosen.includes(p.staffId)}
                    disabled={busy}
                    onPress={() => toggle(p.staffId)}
                    testID={`place-who-${p.staffId}`}
                  />
                ))}
              </View>
            </View>
          ) : null}
          {error ? (
            <Text variant="small" tone="danger" accessibilityLiveRegion="polite" testID="place-error">
              {error}
            </Text>
          ) : null}
          <Button icon="map-pin" label={t("shop.register.savePlace")} loading={busy} onPress={() => void save()} testID="place-save-confirm" />
        </View>
      </Sheet>
    </Card>
  );
}

const styles = StyleSheet.create({
  place: { flexDirection: "row", alignItems: "flex-start", gap: 10, minHeight: 32 },
  icon: { marginTop: 2 },
  chips: { flexDirection: "row", flexWrap: "wrap" },
});
