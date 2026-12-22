/**
 * /api/auth/** — signing in and the profile. Backend: auth/controller/{AuthController,
 * PhoneAuthController}.java.
 */
import { api } from "../instance";
import type { AuthResponse, PhoneCodeSent, PhoneMoveResponse, UserProfile, VerificationStatus } from "../types";

const open = { auth: false } as const;

export const authApi = {
  /**
   * Text a code. This app only signs people in (`purpose: "signin"`, as the websites' sign-in pages
   * send it): a number no account holds is refused, 404 PHONE_NOT_REGISTERED, and nothing is texted.
   * A server from before that texts every number.
   */
  phoneStart: (phone: string) => api.request<PhoneCodeSent>("api/auth/phone/start", { ...open, body: { phone, purpose: "signin" } }),

  /**
   * Always sent with `intent: "shop"`, as the partner website sends it: a number with no shop or
   * painter behind it — nothing at all, or only a personal customer account — opens nothing and
   * answers `shopSignupRequired`. A painter's or a shop's number signs in; a shop on a new phone is
   * asked for its emailed code first (`emailCodeRequired`), unless `deviceToken` says this phone
   * confirmed one lately. A number held unconfirmed by another account answers 409
   * PHONE_ON_UNCONFIRMED_ACCOUNT and leaves the code unspent; sent again with `notMyAccount`, it is
   * a number without an account: PHONE_NOT_REGISTERED, and the website is where they make their own.
   */
  phoneVerify: (body: { phone: string; code: string; deviceToken?: string; notMyAccount?: boolean }) =>
    api.request<AuthResponse>("api/auth/phone/verify", { ...open, body: { ...body, intent: "shop", purpose: "signin" } }),

  /** Email and password. A shop on a new phone answers emailCodeRequired; an admin, twoFactorRequired. */
  login: (body: { email: string; password: string; deviceToken?: string }) =>
    api.request<AuthResponse>("api/auth/login", { ...open, body }),

  /** A shop's emailed code. The answer carries the deviceToken to keep. */
  shopEmailCode: (body: { challengeToken: string; code: string }) =>
    api.request<AuthResponse>("api/auth/login/email-code", { ...open, body }),

  shopEmailCodeResend: (challengeToken: string) =>
    api.request<AuthResponse>("api/auth/login/email-code/resend", { ...open, body: { challengeToken } }),

  profile: () => api.request<UserProfile>("api/auth/profile"),

  /**
   * Continue as another of the person's sides — a shop, their painter work, another shop: `to` is a
   * side's id from the profile's `sides`. Into a shop on a phone that hasn't confirmed its emailed
   * code in thirty days, the answer is `emailCodeRequired` and a challenge, finished with
   * {@link shopEmailCode}. `refreshToken` is the one being left, which the backend ends.
   */
  switchProfile: (body: { to: string; deviceToken?: string; refreshToken?: string }) =>
    api.request<AuthResponse>("api/auth/profiles/switch", { body }),

  updateProfile: (body: { name: string }) => api.request<UserProfile>("api/auth/profile", { method: "PATCH", body }),

  /** Confirming the account's mobile number: a code texted to it (or to a new number). */
  sendPhoneCode: (phoneNumber?: string) => api.request<VerificationStatus>("api/auth/verify/phone/send", { body: { phoneNumber } }),

  confirmPhoneCode: (code: string) => api.request<UserProfile>("api/auth/verify/phone/confirm", { body: { code } }),

  /**
   * After sendPhoneCode answered PHONE_ON_CUSTOMER_ACCOUNT: text a code to the number, to move the
   * customer account it signs in to into this account's customer profile.
   */
  sendPhoneMoveCode: (phoneNumber: string) =>
    api.request<VerificationStatus>("api/auth/verify/phone/move/send", { body: { phoneNumber } }),

  /** That code: the account moves in, is closed, and the number is confirmed here. */
  confirmPhoneMove: (code: string) => api.request<PhoneMoveResponse>("api/auth/verify/phone/move/confirm", { body: { code } }),

  /**
   * Delete the account for good, with every side of the person: their points and vouchers, their
   * card and work, their own home's rooms. 204, and every session ends. Refused, with a sentence
   * for the person, for whoever still owns a shop.
   */
  deleteAccount: () => api.request<void>("api/auth/account", { method: "DELETE", timeoutMs: 60_000 }),

  /** Revokes every refresh token on the account. */
  logout: () => api.request<unknown>("api/auth/logout", { method: "POST" }),
};
