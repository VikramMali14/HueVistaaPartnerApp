import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Keyboard, type TextInput } from "react-native";

import { authApi } from "@/api/endpoints/auth";
import { fieldErrorOr } from "@/api/errors";
import { useGuard } from "@/auth/guards";
import { useSession } from "@/auth/session";
import { FormScreen } from "@/components/FormScreen";
import { Banner, Button, openKeyboard, TextField, useToast } from "@/components/ui";
import { t } from "@/i18n";
import { useSubmit } from "@/lib/use-submit";
import { NAME_MAX, validateName } from "@/lib/validation";

/**
 * Your name — as the HueVistaa app has it (S2). One field and Save: `PATCH /api/auth/profile { name }`.
 */
export default function EditName() {
  const router = useRouter();
  const toast = useToast();
  const { profile, updateProfile } = useSession();
  const [name, setName] = useState(profile && !profile.namePending ? profile.name : "");
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErr, setFieldErr] = useState<string | null>(null);
  const field = useRef<TextInput>(null);
  const { busy, run } = useSubmit();
  const blocked = useGuard(() => true);
  if (blocked) return blocked;

  const key = validateName(name);
  const unchanged = Boolean(profile && !profile.namePending && name.trim() === profile.name);

  const leave = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const save = () => {
    setTried(true);
    if (key) {
      openKeyboard(field.current);
      return;
    }
    if (unchanged) {
      leave();
      return;
    }
    void run(async () => {
      setError(null);
      setFieldErr(null);
      try {
        await updateProfile(await authApi.updateProfile({ name: name.trim() }));
        toast.show(t("editName.saved"), "success");
        leave();
      } catch (err) {
        const refused = fieldErrorOr(err, "name");
        if (refused.field) setFieldErr(refused.field);
        else setError(refused.message);
      }
    });
  };

  return (
    <FormScreen
      icon="user"
      title={t("editName.title")}
      lead={t("editName.lead")}
      backFallback="/"
      footer={<Button label={t("common.save")} onPress={save} loading={busy} />}
    >
      <TextField
        ref={field}
        label={t("fields.name")}
        icon="user"
        value={name}
        onChangeText={(next) => {
          setName(next);
          setFieldErr(null);
          setError(null);
        }}
        error={fieldErr ?? (tried && key ? t(key) : null)}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={NAME_MAX}
        returnKeyType="done"
        onSubmitEditing={save}
        autoFocus
      />
      {error ? <Banner tone="danger" message={error} /> : null}
    </FormScreen>
  );
}
