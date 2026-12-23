import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Keyboard } from "react-native";

import { authApi } from "@/api/endpoints/auth";
import { Banner, Button, PhoneField } from "@/components/ui";
import { FormScreen } from "@/components/FormScreen";
import { authErrorMessage, fieldError, isPhoneNotRegistered } from "@/features/auth/errors";
import { JoinAsPainter, NoAccountNotice, OpenShopAccount } from "@/features/auth/NoAccount";
import { t } from "@/i18n";
import { buzz } from "@/lib/haptics";
import { useSubmit } from "@/lib/use-submit";
import { isIndianMobile, mobileDigits, toE164India } from "@/lib/validation";

/**
 * Your mobile number — the one on the shop's or the painter's account. A number no account holds is
 * texted no code: the page says so at once, and its button leads to the website, where a painter makes
 * one. Coming back, or putting the number right, the button sends the code again.
 */
export default function PhoneNumber() {
  const router = useRouter();
  const params = useLocalSearchParams<{ digits?: string; back?: string }>();
  const [digits, setDigits] = useState(() => mobileDigits(params.digits ?? "").slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [noAccount, setNoAccount] = useState(false);
  // Back from making an account on the website, from here or from the code's page.
  const [cameBack, setCameBack] = useState(params.back === "1");
  const { busy, run } = useSubmit();

  const complete = digits.length === 10;
  const valid = isIndianMobile(digits);
  // Only complain once ten digits are in and they still are not a mobile number.
  const shownError = error ?? (complete && !valid ? t("validation.mobile") : null);

  const send = () => {
    if (!valid) return;
    void run(async () => {
      setError(null);
      setFormError(null);
      setNoAccount(false);
      setCameBack(false);
      const phone = toE164India(digits);
      try {
        const sent = await authApi.phoneStart(phone);
        router.push({ pathname: "/code", params: { phone, resendAfter: String(sent.resendAfterSeconds) } });
      } catch (err) {
        if (isPhoneNotRegistered(err)) {
          Keyboard.dismiss();
          buzz.warning();
          setNoAccount(true);
          return;
        }
        const onField = fieldError(err, "phone");
        if (onField) setError(onField);
        else setFormError(authErrorMessage(err));
      }
    });
  };

  const leave = () => {
    setNoAccount(false);
    setCameBack(true);
  };

  return (
    <FormScreen
      icon="mobile"
      title={t("auth.phone.title")}
      lead={noAccount ? undefined : t("auth.phone.lead")}
      footer={
        noAccount ? <JoinAsPainter onAway={leave} /> : <Button label={t("auth.phone.send")} onPress={send} disabled={!valid} loading={busy} testID="phone-send" />
      }
      footerMore={noAccount ? <OpenShopAccount onAway={leave} /> : undefined}
    >
      <PhoneField
        label={t("fields.mobile")}
        value={digits}
        onChangeDigits={(next) => {
          setDigits(next);
          setError(null);
          setNoAccount(false);
        }}
        error={shownError}
        autoFocus={params.back !== "1"}
        returnKeyType="send"
        onSubmitEditing={send}
        testID="phone-input"
      />
      {noAccount ? <NoAccountNotice /> : null}
      {cameBack ? <Banner tone="info" message={t("auth.noAccount.back")} testID="phone-came-back" /> : null}
      {formError ? <Banner tone="danger" message={formError} /> : null}
    </FormScreen>
  );
}
