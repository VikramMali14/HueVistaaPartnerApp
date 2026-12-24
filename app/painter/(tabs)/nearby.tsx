import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import { messageFor } from "@/api/errors";
import { nearbyApi } from "@/api/endpoints/nearby";
import { painterApi, type ListingUpdate, type PainterProfile } from "@/api/endpoints/painter";
import { keys } from "@/api/query-keys";
import {
  Banner,
  Button,
  Card,
  ColourScreen,
  ConfirmSheet,
  ErrorState,
  Icon,
  IconTile,
  ListGroup,
  ListRow,
  Reply,
  SectionHeader,
  Skeleton,
  Switch,
  Text,
  TextField,
  useToast,
} from "@/components/ui";
import { cityLine, isPin, pinDigits } from "@/features/nearby/nearby";
import { useWorkAreas } from "@/features/nearby/use-nearby";
import { openStates } from "@/features/nearby/work-areas";
import { hasSavedLocation, listingBody, listingNeeds } from "@/features/painter/listing";
import { MyCard } from "@/features/painter/MyCard";
import { displayPhone } from "@/lib/validation";
import { isNoProfile, usePainterProfile } from "@/features/painter/use-painter";
import { t } from "@/i18n";
import { formatServerDate } from "@/lib/dates";
import { usePullToRefresh } from "@/lib/use-pull-to-refresh";
import { useSubmit } from "@/lib/use-submit";
import { env, paymentsMode } from "@/config/env";
import { openWebPage, webPages } from "@/lib/open-web";
import { useTheme } from "@/theme";

/**
 * P5 · Customers near you. Web reference: HueVistaaPainter
 * app/(app)/(painter)/listing/listing-screen.tsx.
 *
 * One switch, over the green block, that says how things stand — customers can see you, or they
 * can't — and is saved the moment it is moved. Under it, where the painter works; what else being
 * seen takes, ticked off; and the card a customer sees.
 *
 * Where they work is one question: the PIN code. The painter types its six digits, the server
 * looks them up in its own directory (GET /api/nearby/places) and the screen says the town —
 * "Abu Road, Sirohi, Rajasthan" — so a wrong one is plain to see before it is saved. No map,
 * nothing asks the phone where it is, and there are no divisions to tick: a customer who searches
 * a PIN code within 20 km of the painter's finds them. A pin put on the map before PIN codes still
 * works, and the painter is asked for their PIN code.
 *
 * HueVistaa is open in some states only — Rajasthan at launch. The lookup finds PIN codes in
 * those states alone, so one anywhere else is not found, and the screen says why (the server
 * refuses it too).
 *
 * Only HueVistaa Certified painters are shown to customers. The switch stays the painter's to set
 * before they are — the listing is saved and goes live once they're certified. The year is bought
 * on the painter website; the row links there only where the app may send somebody to the website
 * to pay (paymentsMode "web"). The Play build's anti-steering rule forbids it, so there the row
 * opens the help page instead.
 */
export default function PainterNearby() {
  const { space } = useTheme();
  const router = useRouter();
  const painter = usePainterProfile();
  const pull = usePullToRefresh(() => painter.refetch());
  const p = painter.data;

  if (p) {
    // A new place starts the PIN code afresh from what the server kept.
    return <Listing key={`${p.latitude}|${p.longitude}|${p.locationUpdatedAt ?? ""}|${p.pincode ?? ""}`} profile={p} onRefresh={() => painter.refetch()} />;
  }
  return (
    <ColourScreen
      hue="customers"
      ghost="customers"
      title={t("painter.nearby.title")}
      lede={t("painter.nearby.lead")}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
    >
      {painter.isPending ? (
        <View style={{ gap: space.lg }} testID="nearby-loading">
          <Skeleton height={96} radius={20} />
          <Skeleton height={180} radius={20} />
        </View>
      ) : isNoProfile(painter.error) ? (
        <Banner tone="info" title={t("painter.me.missingTitle")} message={t("painter.me.missingBody")}>
          <Button size="sm" block={false} label={t("painter.me.setUp")} onPress={() => router.push("/painter/profile")} />
        </Banner>
      ) : (
        <ErrorState error={painter.error} onRetry={() => void painter.refetch()} />
      )}
    </ColourScreen>
  );
}

function Listing({ profile, onRefresh }: { profile: PainterProfile; onRefresh: () => Promise<unknown> }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const { colors, space } = useTheme();
  const pull = usePullToRefresh(onRefresh);
  /** Where the switch was just moved to, until the profile says so itself. */
  const [asked, setAsked] = useState<boolean | null>(null);
  const [askedOf, setAskedOf] = useState(profile);
  if (askedOf !== profile) {
    setAskedOf(profile);
    setAsked(null);
  }
  const [sending, setSending] = useState<"switch" | "pin" | null>(null);
  /** The PIN code as typed: digits only, six at most. */
  const [pinText, setPinText] = useState(profile.pincode ?? "");
  /** The new PIN code typed, once the server has named its place. */
  const [found, setFound] = useState<{ pincode: string; place: string } | null>(null);
  /** Why a PIN code typed can't be used: not found, or the lookup failed. */
  const [pinProblem, setPinProblem] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<{ at: "switch" | "pin"; message: string } | null>(null);
  const saving = useSubmit();
  const catalogue = useWorkAreas();
  /** The states HueVistaa is open in, for a sentence; null before they load, or across all India. */
  const open = catalogue.data ? openStates(catalogue.data) : null;

  // Looked up as soon as the sixth digit is typed: the painter reads their town without pressing
  // anything. The saved PIN code is not asked about again — the profile already names its place.
  const savedPincode = profile.pincode ?? null;
  const typedNew = isPin(pinText) && pinText !== savedPincode;
  useEffect(() => {
    if (!typedNew) return;
    let live = true;
    nearbyApi
      .places(pinText)
      .then((places) => {
        if (!live) return;
        const place = places.find((one) => one.pincode === pinText);
        if (place) setFound({ pincode: pinText, place: cityLine(place) });
        else setPinProblem(open ? t("painter.nearby.pinNotFoundIn", { pin: pinText, states: open }) : t("painter.nearby.pinNotFound", { pin: pinText }));
      })
      .catch((err) => {
        if (live) setPinProblem(messageFor(err, t("painter.nearby.placeFailed")));
      });
    return () => {
      live = false;
    };
    // `open` only words the sentence: the catalogue loading must not ask again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinText, typedNew]);

  const typePin = (text: string) => {
    setError(null);
    setPinProblem(null);
    // A new digit is a new PIN code: the last one found is no longer the one typed.
    setFound(null);
    setPinText(pinDigits(text));
  };

  const send = (at: "switch" | "pin", change: ListingUpdate, said: (updated: PainterProfile) => string) =>
    void saving.run(async () => {
      setError(null);
      setSending(at);
      if (at === "switch") setAsked(change.listedForCustomers);
      try {
        const updated = await painterApi.updateListing(change);
        // The switch keeps to the answer until the profile has it too, a moment later: it never flicks back.
        if (at === "switch") setAsked(Boolean(updated.listedForCustomers));
        queryClient.setQueryData(keys.painterProfile, updated);
        toast.show(said(updated), "success");
      } catch (err) {
        // Nothing was changed: the switch goes back to where it was.
        setAsked(null);
        setError({ at, message: messageFor(err, t("painter.nearby.failed")) });
      } finally {
        setSending(null);
        setRemoving(false);
      }
    });

  const listed = asked ?? Boolean(profile.listedForCustomers);
  const certified = Boolean(profile.certified);
  const located = hasSavedLocation(profile);
  // A PIN code typed and found counts: moving the switch saves it too.
  const { mobile, ready } = listingNeeds(profile, found);
  const finding = typedNew && found === null && pinProblem === null;
  // The town on the card: the PIN code's being typed, or the saved one's (a pin from before PIN
  // codes says its district and state).
  const savedPlace = savedPincode ? (profile.locationName ?? profile.locationPlace ?? null) : (profile.locationPlace ?? null);

  const headline = listed ? (certified ? t("painter.nearby.seenTitle") : t("painter.nearby.waitingTitle")) : t("painter.nearby.hiddenTitle");
  const meaning = listed
    ? certified
      ? t("painter.nearby.seenBody")
      : t("painter.nearby.waitingBody")
    : !ready
      ? t("painter.nearby.hiddenNeeds")
      : certified
        ? t("painter.nearby.hiddenBody")
        : t("painter.nearby.hiddenWaits");

  let status: string | null = null;
  if (finding) status = t("painter.nearby.pinFinding");
  else if (found) status = found.place;
  else if (pinText.length > 0 && !isPin(pinText)) status = t("painter.nearby.pinShort");
  else if (located && savedPincode) status = savedPlace ?? t("nearby.pin", { pin: savedPincode });
  else if (located) status = profile.locationName ? t("painter.nearby.near", { place: profile.locationName }) : t("painter.nearby.setPlain");
  else status = t("painter.nearby.none");
  // A place that is named, and is the painter's: ticked.
  const settled = located && !typedNew && (pinText === "" || isPin(pinText));

  const web = paymentsMode() === "web";

  return (
    <ColourScreen
      hue="customers"
      ghost="customers"
      title={t("painter.nearby.title")}
      lede={t("painter.nearby.lead")}
      onRefresh={pull.onRefresh}
      refreshing={pull.refreshing}
      overlap={
        <Card testID="nearby-state">
          <Switch
            lead={<IconTile icon={listed ? "eye" : "eye-off"} hue={!listed ? "plain" : certified ? "customers" : "rewards"} size={48} solid={listed} />}
            label={headline}
            note={meaning}
            spoken={t("painter.nearby.show")}
            value={listed}
            onValueChange={(next) =>
              send("switch", listingBody(next, found), (updated) =>
                !updated.listedForCustomers ? t("painter.nearby.savedHidden") : updated.certified ? t("painter.nearby.savedListed") : t("painter.nearby.savedUncertified"),
              )
            }
            // Turning it off is always allowed; on needs a PIN code and a confirmed mobile.
            disabled={saving.busy || (!listed && !ready)}
            testID="nearby-switch"
          />
          {error?.at === "switch" ? <Banner tone="danger" message={error.message} testID="nearby-error" /> : null}
        </Card>
      }
    >
      <View style={{ gap: space.sm }}>
        <SectionHeader title={t("painter.nearby.where")} />
        <Card style={{ gap: space.sm }}>
          <TextField
            label={t("painter.nearby.pinLabel")}
            placeholder={t("painter.nearby.pinPlaceholder")}
            icon="map-pin"
            large
            value={pinText}
            onChangeText={typePin}
            keyboardType="number-pad"
            autoComplete="postal-code"
            maxLength={8}
            editable={!saving.busy}
            testID="nearby-pincode"
          />
          {pinProblem ? (
            <Banner reply tone="warning" message={pinProblem} testID="nearby-pin-problem" />
          ) : (
            <View style={[styles.row, { gap: space.xs }]}>
              {found || settled ? <Icon name={found ? "map-pin" : "check-circle"} size={22} color={found ? colors.accentText : colors.successText} /> : null}
              <Text variant={found || settled ? "painterStrong" : "body"} tone={found || settled ? "default" : "soft"} accessibilityLiveRegion="polite" style={styles.fill} testID="nearby-location-status">
                {status}
              </Text>
              {settled && !found ? (
                <View style={styles.remove}>
                  <Button variant="ghost" size="sm" block={false} label={t("painter.nearby.remove")} onPress={() => setRemoving(true)} disabled={saving.busy} testID="nearby-remove" />
                </View>
              ) : null}
            </View>
          )}
          {found ? (
            <Reply said={found.pincode} style={{ gap: space.sm }}>
              <Text variant="body" tone="soft" testID="nearby-pending-save">
                {t("painter.nearby.pendingPlace")}
              </Text>
              <Button
                icon="check"
                label={t("painter.nearby.useIt")}
                onPress={() => send("pin", listingBody(listed, found), () => t("painter.nearby.savedPin"))}
                loading={sending === "pin"}
                testID="nearby-save"
              />
            </Reply>
          ) : null}
          {located && !savedPincode && !typedNew ? (
            <Text variant="small" tone="soft" testID="nearby-add-pin">
              {t("painter.nearby.addPin")}
            </Text>
          ) : (
            <Text variant="small" tone="soft">
              {t("painter.nearby.pinHelp")}
            </Text>
          )}
          {open && !savedPincode ? (
            <Text variant="small" tone="soft" testID="nearby-only-in">
              {t("painter.nearby.onlyIn", { states: open })}
            </Text>
          ) : null}
          {error?.at === "pin" ? <Banner tone="danger" message={error.message} testID="nearby-error" /> : null}
          {found ? (
            // India Post's directory is published under the Government Open Data License and
            // GeoNames under CC BY 4.0; both ask to be credited where their data is used.
            <Text variant="caption" tone="mute" testID="nearby-place-credit">
              {t("painter.nearby.placeCredit")}
            </Text>
          ) : null}
        </Card>
      </View>

      <ListGroup title={t("painter.nearby.needsTitle")}>
        <ListRow
          lead={<Tick done={mobile} />}
          title={mobile ? t("painter.nearby.mobile") : t("painter.nearby.confirmMobile")}
          detail={mobile ? displayPhone(profile.phone) : t("painter.nearby.needMobile")}
          onPress={mobile ? undefined : () => router.push("/mobile-number")}
          testID="nearby-mobile"
        />
        <ListRow
          lead={<Tick done={certified} />}
          title={certified || !web ? t("painter.nearby.certified") : t("painter.nearby.getCertified")}
          detail={
            certified
              ? t("painter.nearby.certifiedUntil", { date: formatServerDate(profile.certifiedUntil) })
              : web
                ? t("painter.nearby.needCertified")
                : `${t("painter.nearby.needCertified")}. ${t("painter.nearby.askTeam")}`
          }
          onPress={certified ? undefined : () => void openWebPage(web ? `${env.painterOrigin}/certified` : webPages.contact)}
          testID="nearby-certified"
        />
      </ListGroup>

      <View style={{ gap: space.sm }}>
        <SectionHeader title={certified ? t("painter.nearby.preview") : t("painter.nearby.previewLater")} actionLabel={t("painter.nearby.editDetails")} onAction={() => router.push("/painter/card")} />
        <Card>
          <View testID="nearby-preview">
            {/* The number shows only to a customer who presses Call. */}
            <MyCard
              profile={profile}
              place={found ? found.place : savedPlace}
              pincode={found ? found.pincode : savedPincode}
              actions={<Button icon="phone" label={t("nearby.call")} disabled />}
            />
          </View>
        </Card>
        <Text variant="small" tone="mute">
          {t("painter.nearby.previewNote")}
        </Text>
      </View>

      <ConfirmSheet
        visible={removing}
        title={t("painter.nearby.removeTitle")}
        body={t("painter.nearby.removeBody")}
        confirmLabel={t("painter.nearby.remove")}
        destructive
        loading={saving.busy}
        // A painter with no PIN code can't be listed.
        onConfirm={() => send("pin", listingBody(false, "clear"), () => t("painter.nearby.removed"))}
        onCancel={() => setRemoving(false)}
        testID="nearby-remove-sheet"
      />
    </ColourScreen>
  );
}

/** One of the things being seen takes: ticked in green once it is there, marigold until then. */
function Tick({ done }: { done: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tick} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Icon name={done ? "check-circle" : "alert-circle"} size={28} color={done ? colors.successText : colors.sun} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  fill: { flex: 1 },
  tick: { width: 40, alignItems: "center" },
  remove: { marginRight: -12, marginVertical: -8 },
});
