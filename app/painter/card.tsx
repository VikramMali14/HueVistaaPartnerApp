import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard, Linking, View, type TextInput } from "react-native";

import { authApi } from "@/api/endpoints/auth";
import { painterApi, type PainterProfile } from "@/api/endpoints/painter";
import { fieldErrorOr, messageFor } from "@/api/errors";
import { keys } from "@/api/query-keys";
import { useSession } from "@/auth/session";
import {
  Banner,
  Button,
  Card,
  ColourScreen,
  ErrorState,
  ListGroup,
  ListRow,
  openKeyboard,
  PictureButton,
  PictureButtons,
  SectionHeader,
  Skeleton,
  TextField,
  useToast,
} from "@/components/ui";
import { givenName } from "@/features/account/display-name";
import { addressProblem, ADDRESS_MAX } from "@/features/painter/listing";
import { MyCard } from "@/features/painter/MyCard";
import { choosePhoto, photoForm, photoLeftBehind, takePhoto, type PickedPhoto } from "@/features/painter/photo";
import { usePainterProfile } from "@/features/painter/use-painter";
import { t } from "@/i18n";
import { dropCopies } from "@/lib/phone-copies";
import { useAlive } from "@/lib/use-alive";
import { useSubmit } from "@/lib/use-submit";
import { displayPhone, NAME_MAX, validateName } from "@/lib/validation";
import { useTheme } from "@/theme";

/**
 * My card. Web reference: HueVistaaPainter app/(app)/profile (the card's form and its photo).
 *
 * What a customer sees of this painter — the photo, the name, the address — drawn as it is typed,
 * with the ways to change each under it. The photo is saved the moment it is chosen; the name and
 * the address with the button. The name is the account's own (PATCH /api/auth/profile), the address
 * the painter profile's (PUT /api/painters/me). The mobile is the one confirmed by text, and is
 * changed on its own screen.
 */
export default function PainterCard() {
  const { space } = useTheme();
  const painter = usePainterProfile();
  if (painter.data) return <CardForm profile={painter.data} />;
  return (
    <ColourScreen hue="points" ghost="me" back="/painter/profile" title={t("painter.card.title")} lede={t("painter.card.lead")}>
      {painter.isPending ? (
        <View style={{ gap: space.lg }} testID="card-loading">
          <Skeleton height={130} radius={20} />
          <Skeleton height={92} radius={20} />
        </View>
      ) : (
        <ErrorState error={painter.error} onRetry={() => void painter.refetch()} />
      )}
    </ColourScreen>
  );
}

function CardForm({ profile }: { profile: PainterProfile }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const toast = useToast();
  const alive = useAlive();
  const { space } = useTheme();
  const { profile: account, updateProfile } = useSession();
  const savedName = givenName(account) ?? "";
  const savedAddress = profile.address?.trim() ?? "";
  const [name, setName] = useState(savedName);
  const [address, setAddress] = useState(savedAddress);
  const [tried, setTried] = useState(false);
  const [nameRefused, setNameRefused] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);
  const [cameraOff, setCameraOff] = useState(false);
  const [sending, setSending] = useState<"camera" | "phone" | null>(null);
  const nameField = useRef<TextInput>(null);
  const addressField = useRef<TextInput>(null);
  const saving = useSubmit();

  const nameChanged = name.trim() !== savedName;
  const addressChanged = address.trim() !== savedAddress;
  const nameWrong = nameChanged && validateName(name) ? t("painter.card.nameShort") : null;
  const addressWrong = addressProblem(address) ? t("painter.card.addressShort") : null;
  const mobile = profile.phoneVerified && profile.phone ? displayPhone(profile.phone) : null;

  const send = useCallback(
    async (photo: PickedPhoto) => {
      try {
        const form = await photoForm(photo).catch(() => null);
        if (!form) {
          setPhotoProblem(t("painter.card.photoUnreadable"));
          return;
        }
        queryClient.setQueryData(keys.painterProfile, await painterApi.updatePhoto(form));
        toast.show(t("painter.card.photoSaved"), "success");
      } catch (err) {
        setPhotoProblem(messageFor(err, t("painter.card.photoFailed")));
      }
    },
    [queryClient, toast],
  );

  const pick = async (from: "camera" | "phone") => {
    if (sending) return;
    setPhotoProblem(null);
    setCameraOff(false);
    setSending(from);
    try {
      const photo = from === "camera" ? await takePhoto() : await choosePhoto();
      if (photo === "off") setCameraOff(true);
      else if (photo) await send(photo);
    } catch {
      setPhotoProblem(t("painter.card.photoUnreadable"));
    } finally {
      dropCopies("photos");
      if (alive.current) setSending(null);
    }
  };

  // The phone closed the app while its camera was open: the photo is sent now that this page is back
  // (painter/_layout.tsx opens it).
  useEffect(() => {
    let live = true;
    void (async () => {
      const photo = await photoLeftBehind().catch(() => null);
      if (!live || !photo) return;
      if (photo === "lost") {
        setPhotoProblem(t("painter.card.photoLost"));
      } else {
        setSending("camera");
        await send(photo);
        if (live) setSending(null);
      }
      dropCopies("photos");
    })();
    return () => {
      live = false;
    };
  }, [send]);

  const save = () => {
    setTried(true);
    if (nameWrong || addressWrong) {
      // The button is pinned far below them: the first one to put right comes into view, ready to be typed in.
      openKeyboard((nameWrong ? nameField : addressField).current);
      return;
    }
    void saving.run(async () => {
      setError(null);
      setNameRefused(null);
      try {
        if (nameChanged) await updateProfile(await authApi.updateProfile({ name: name.trim() }));
      } catch (err) {
        const { field, message } = fieldErrorOr(err, "name");
        if (field) setNameRefused(field);
        else setError(message);
        return;
      }
      try {
        if (addressChanged) queryClient.setQueryData(keys.painterProfile, await painterApi.updateProfile({ address: address.trim() || null }));
      } catch (err) {
        setError(messageFor(err, t("painter.card.failed")));
        return;
      }
      toast.show(t("painter.card.saved"), "success");
      Keyboard.dismiss();
      if (router.canGoBack()) router.back();
      else router.replace("/painter/profile");
    });
  };

  return (
    <ColourScreen
      hue="points"
      ghost="me"
      back="/painter/profile"
      title={t("painter.card.title")}
      lede={profile.certified ? t("painter.card.lead") : t("painter.card.leadLater")}
      overlap={
        <Card testID="card-preview">
          <MyCard
            profile={profile}
            name={name}
            address={address}
            place={(profile.pincode ? profile.locationName : null) ?? profile.locationPlace ?? null}
            pincode={profile.pincode ?? null}
          />
        </Card>
      }
      footer={
        <Button label={t("painter.card.save")} onPress={save} loading={saving.busy} disabled={!nameChanged && !addressChanged} testID="card-save" />
      }
    >
      {error ? <Banner tone="danger" message={error} testID="card-error" /> : null}

      <View style={{ gap: space.sm }}>
        <SectionHeader title={t("painter.card.photo")} lead={sending ? t("painter.card.sending") : t("painter.card.photoHint")} />
        <PictureButtons>
          <PictureButton icon="camera" label={t("painter.card.take")} onPress={() => void pick("camera")} busy={sending === "camera"} disabled={sending === "phone"} testID="card-take-photo" />
          <PictureButton icon="image" label={t("painter.card.choose")} onPress={() => void pick("phone")} busy={sending === "phone"} disabled={sending === "camera"} testID="card-choose-photo" />
        </PictureButtons>
        {photoProblem ? <Banner reply tone="warning" message={photoProblem} testID="card-photo-problem" /> : null}
        {cameraOff ? (
          <Banner reply tone="warning" icon="camera" message={t("painter.card.cameraOff")} testID="card-camera-off">
            <Button label={t("painter.scan.openSettings")} variant="ghost" size="sm" block={false} onPress={() => void Linking.openSettings()} testID="card-open-settings" />
          </Banner>
        ) : null}
      </View>

      <TextField
        ref={nameField}
        label={t("painter.card.name")}
        placeholder={t("painter.card.namePlaceholder")}
        icon="user"
        value={name}
        onChangeText={(next) => {
          setName(next);
          setNameRefused(null);
        }}
        error={nameRefused ?? (tried ? nameWrong : null)}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={NAME_MAX}
        testID="card-name"
      />

      <TextField
        ref={addressField}
        label={t("painter.card.address")}
        placeholder={t("painter.card.addressPlaceholder")}
        hint={t("painter.card.addressHint")}
        icon="map-pin"
        value={address}
        onChangeText={setAddress}
        error={tried ? addressWrong : null}
        autoCapitalize="words"
        maxLength={ADDRESS_MAX}
        testID="card-address"
      />

      <ListGroup>
        <ListRow
          icon="phone"
          hue="customers"
          title={mobile ?? t("painter.nearby.confirmMobile")}
          detail={t("painter.card.mobileNote")}
          onPress={() => router.push("/mobile-number")}
          testID="card-mobile"
        />
      </ListGroup>
    </ColourScreen>
  );
}
