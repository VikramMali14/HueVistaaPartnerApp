import { authApi } from "../endpoints/auth";
import { api } from "../instance";

/** What the app asks the server for when somebody signs in with a mobile. */
describe("signing in with a mobile", () => {
  const request = jest.spyOn(api, "request").mockResolvedValue({} as never);
  const sent = () => request.mock.lastCall as [string, { body: Record<string, unknown>; auth: boolean }];

  it("asks for a code as a sign-in page: a number no account holds is texted nothing", async () => {
    await authApi.phoneStart("+919811122233");
    expect(sent()).toEqual(["api/auth/phone/start", { auth: false, body: { phone: "+919811122233", purpose: "signin" } }]);
  });

  it("signs in to the account a number has, on the business side, and opens none", async () => {
    await authApi.phoneVerify({ phone: "+919811122233", code: "123456" });
    expect(sent()).toEqual(["api/auth/phone/verify", { auth: false, body: { phone: "+919811122233", code: "123456", intent: "shop", purpose: "signin" } }]);
  });
});
