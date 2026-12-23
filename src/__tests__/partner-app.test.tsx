/**
 * The partner app through its REAL route tree: a shop or a painter signs in (a shop on a new phone
 * confirms its emailed code; a number with no shop or painter behind it, somebody at a counter and
 * an admin are each turned away with where they belong), and a shop's owner works their day — what
 * needs them, the register, the staff's price questions and asks for leave, the price list, and
 * their account. Only the network and the secure store are faked.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { AppState, Keyboard, TextInput } from "react-native";

import type {
  AttendanceCorrection,
  AttendanceTrendMonth,
  AttendanceTrends,
  LeaveRequest,
  PieceEntry,
  PriceList,
  PriceRequest,
  RegisterDay,
  Shop,
  ShopAlert,
  ShopAlerts,
  StaffDay,
} from "@/api/endpoints/shop";
import { ApiError } from "@/api/errors";
import { queryClient } from "@/api/query-client";
import type { AuthResponse, UserProfile } from "@/api/types";
import { setLanguage } from "@/i18n";
import { addDays, dayFromToday, shortDay } from "@/features/shop/words";

/** The fields given the cursor since the last look, by their test ids. */
const focused = () => {
  const { focus } = (TextInput as unknown as { prototype: { focus: jest.Mock } }).prototype;
  const fields = focus.mock.contexts.map((field) => (field as { props: { testID?: string } }).props.testID);
  focus.mockClear();
  return fields;
};

const mockSecure: Record<string, string> = {};
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecure[key] ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecure[key] = value;
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    delete mockSecure[key];
  }),
}));
jest.mock("expo-web-browser", () => ({ WebBrowserResultType: { OPENED: "opened" }, openBrowserAsync: jest.fn(async () => ({ type: "opened" })) }));
const mockBrowser = jest.requireMock("expo-web-browser") as { openBrowserAsync: jest.Mock };

/** Press what opens the website, and have it lie over the app, as Android's browser does. */
async function pressForWebsite(testID: string) {
  const listening = AppState.addEventListener as jest.Mock;
  const from = listening.mock.calls.length;
  fireEvent.press(screen.getByTestId(testID));
  await waitFor(() => expect(mockBrowser.openBrowserAsync).toHaveBeenCalled());
  // The page doesn't change under the thumb that pressed.
  expect(screen.getByTestId(testID)).toBeTruthy();
  await act(async () => {
    for (const [type, listener] of listening.mock.calls.slice(from)) if (type === "change") listener("background");
  });
}

const mockAuth = {
  phoneStart: jest.fn(),
  phoneVerify: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  login: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  shopEmailCode: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  shopEmailCodeResend: jest.fn(),
  switchProfile: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  profile: jest.fn<Promise<UserProfile>, []>(),
  updateProfile: jest.fn<Promise<UserProfile>, [Record<string, unknown>]>(),
  logout: jest.fn(async () => undefined),
};
jest.mock("@/api/endpoints/auth", () => ({ authApi: mockAuth }));

const mockShop = {
  myShops: jest.fn<Promise<Shop[]>, []>(),
  alerts: jest.fn<Promise<ShopAlerts>, []>(),
  register: jest.fn<Promise<RegisterDay>, [string, string?]>(),
  mark: jest.fn<Promise<StaffDay>, [string, string, string, string | null]>(),
  markMany: jest.fn<Promise<RegisterDay>, [string, string, Record<string, unknown>]>(),
  saveAutoAttendance: jest.fn(),
  saveForgotOut: jest.fn(),
  trends: jest.fn<Promise<AttendanceTrends>, [string, number]>(),
  leave: jest.fn<Promise<LeaveRequest[]>, [string]>(),
  answerLeave: jest.fn<Promise<LeaveRequest>, [string, string, Record<string, unknown>]>(),
  staff: jest.fn(),
  priceList: jest.fn<Promise<PriceList>, [string]>(),
  priceRequests: jest.fn<Promise<PriceRequest[]>, [string]>(),
  answerPrice: jest.fn<Promise<PriceRequest>, [string, string, Record<string, unknown>]>(),
  corrections: jest.fn<Promise<AttendanceCorrection[]>, [string]>(),
  answerCorrection: jest.fn<Promise<AttendanceCorrection>, [string, string, Record<string, unknown>]>(),
  overtime: jest.fn<Promise<StaffDay[]>, [string]>(),
  answerOvertime: jest.fn<Promise<StaffDay>, [string, string, string, Record<string, unknown>]>(),
  pieceJobs: jest.fn<Promise<PieceEntry[]>, [string]>(),
  answerPieceJob: jest.fn<Promise<PieceEntry>, [string, string, Record<string, unknown>]>(),
};
jest.mock("@/api/endpoints/shop", () => ({
  get shopApi() {
    return mockShop;
  },
}));
// The painter's side, reached after a painter signs in: nothing there needs to answer here.
const mockNever = () => new Proxy({}, { get: () => () => new Promise<never>(() => {}) });
jest.mock("@/api/endpoints/rewards", () => ({ rewardsApi: mockNever() }));
jest.mock("@/api/endpoints/painter", () => ({ painterApi: mockNever() }));

// ── Fixtures ──────────────────────────────────────────────────────────────────

const TODAY = dayFromToday(0);
const TOKENS = { accessToken: "access-1", refreshToken: "refresh-1" };
const SHOP: Shop = { id: "o1", name: "Sharma Paints", type: "RETAILER", city: "Ajmer" };
const OWNER: UserProfile = { id: "u1", name: "Ramesh Sharma", provider: "LOCAL", role: "RETAILER", email: "ramesh@example.com", phoneNumber: "+919800011122" };
const PAINTER: UserProfile = { id: "u2", name: "Ravi Kumar", provider: "LOCAL", role: "PAINTER", phoneNumber: "+919876543210" };

function alertFor(extra: Partial<ShopAlert> = {}): ShopAlert {
  return {
    orgId: "o1",
    shopName: "Sharma Paints",
    role: "OWNER",
    openRequests: 0,
    staffSalesWaiting: 0,
    painterClaimsWaiting: 0,
    materialListsWaiting: 0,
    paymentsNotReceived: 0,
    duesAsked: 0,
    godownEntries: 0,
    leaveRequestsWaiting: 0,
    ...extra,
  };
}
function staffDay(id: string, name: string, extra: Partial<StaffDay> = {}): StaffDay {
  return { staffId: id, staffName: name, date: TODAY, status: null, auto: false, ...extra };
}
function registerDay(staff: StaffDay[], extra: Partial<RegisterDay> = {}): RegisterDay {
  const counts: Record<string, number> = { NOT_MARKED: 0 };
  for (const d of staff) counts[d.status ?? "NOT_MARKED"] = (counts[d.status ?? "NOT_MARKED"] ?? 0) + 1;
  return {
    shopId: "o1",
    shopName: "Sharma Paints",
    date: TODAY,
    today: true,
    unmarkedPresent: false,
    lateGraceMinutes: 10,
    places: [],
    staff,
    counts,
    ...extra,
  };
}
const SURESH_IN = staffDay("s1", "Suresh", {
  status: "PRESENT",
  markedBy: "STAFF",
  checkedInAt: `${TODAY}T10:05:00`,
  location: "AT_PLACE",
  placeName: "Shop",
  late: true,
  lateMinutes: 5,
});
const MOHAN = staffDay("s2", "Mohan");
const LIST: PriceList = {
  shopId: "o1",
  shopName: "Sharma Paints",
  access: "OWNER",
  viewerName: "Ramesh",
  seesLowest: true,
  hasGodown: true,
  items: [
    {
      id: "i1",
      name: "Apex Ultima",
      brand: "Asian Paints",
      packs: [
        { id: "p1", label: "10 L", mrp: 4400, sellingPrice: 4150, lowestPrice: 3950, godownQty: 6 },
        { id: "p2", label: "20 L", mrp: 8600, sellingPrice: 8200, lowestPrice: 7800, godownQty: 2 },
      ],
    },
    { id: "i2", name: "Tractor Emulsion", brand: "Asian Paints", packs: [{ id: "p3", label: "20 L", sellingPrice: 3100, lowestPrice: 2950 }] },
  ],
};
const QUESTION: PriceRequest = {
  id: "r1",
  itemText: "Royale Glitz 1 L",
  note: "Customer waiting",
  status: "OPEN",
  requestedByName: "Suresh",
  mine: false,
  createdAt: `${TODAY}T11:20:00`,
};
const LEAVE: LeaveRequest = {
  id: "l1",
  orgId: "o1",
  staffId: "s1",
  staffName: "Suresh",
  fromDay: addDays(TODAY, 3),
  toDay: addDays(TODAY, 5),
  days: 3,
  reason: "Sister's wedding",
  status: "OPEN",
};

function signedIn(profile: UserProfile = OWNER) {
  mockSecure["hvp.access"] = TOKENS.accessToken;
  mockSecure["hvp.refresh"] = TOKENS.refreshToken;
  mockAuth.profile.mockResolvedValue(profile);
}

beforeEach(async () => {
  for (const key of Object.keys(mockSecure)) delete mockSecure[key];
  for (const fn of [...Object.values(mockShop), ...Object.values(mockAuth)]) fn.mockReset();
  mockBrowser.openBrowserAsync.mockClear();
  queryClient.clear();
  await AsyncStorage.clear();
  setLanguage("en");
  mockAuth.logout.mockResolvedValue(undefined);
  mockShop.myShops.mockResolvedValue([SHOP]);
  mockShop.alerts.mockResolvedValue({ total: 0, shops: [alertFor()] });
  mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN]));
  mockShop.leave.mockResolvedValue([]);
  mockShop.priceRequests.mockResolvedValue([]);
  mockShop.priceList.mockResolvedValue(LIST);
  mockShop.corrections.mockResolvedValue([]);
  mockShop.overtime.mockResolvedValue([]);
  mockShop.pieceJobs.mockResolvedValue([]);
});

afterEach(() => setLanguage("en"));

// ── Signing in ────────────────────────────────────────────────────────────────

describe("signing in", () => {
  it("opens on Welcome when nobody is signed in, in Hindi at a tap", async () => {
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(screen).toHavePathname("/welcome"));
    expect(screen.getByText("For paint shops")).toBeTruthy();
    expect(screen.getByText("For painters")).toBeTruthy();

    fireEvent.press(screen.getByTestId("welcome-language"));
    await waitFor(() => expect(screen.getByText("पेंट की दुकानों के लिए")).toBeTruthy());
  });

  it("signs a painter in by mobile and opens the painter's side", async () => {
    mockAuth.phoneStart.mockResolvedValue({ phone: "*******3210", expiresInSeconds: 600, resendAfterSeconds: 30 });
    mockAuth.phoneVerify.mockResolvedValue({ ...TOKENS, user: PAINTER });
    mockAuth.profile.mockResolvedValue(PAINTER);
    renderRouter("./app", { initialUrl: "/phone" });

    await waitFor(() => expect(screen.getByTestId("phone-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("phone-input"), "98765 43210");
    fireEvent.press(screen.getByTestId("phone-send"));
    await waitFor(() => expect(screen).toHavePathname("/code"));

    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen).toHavePathname("/painter"));
    expect(mockAuth.phoneVerify).toHaveBeenCalledWith({ phone: "+919876543210", code: "123456", deviceToken: undefined });
    expect(mockSecure["hvp.refresh"]).toBe("refresh-1");
  });

  it("sends a number on the keyboard's own key too, leaving the keyboard for the code, and says when digits are missing", async () => {
    const missing = "Enter a 10-digit mobile number, e.g. 98765 43210.";
    mockAuth.phoneStart.mockClear();
    mockAuth.phoneStart.mockResolvedValue({ phone: "*******3210", expiresInSeconds: 600, resendAfterSeconds: 30 });
    renderRouter("./app", { initialUrl: "/phone" });

    const number = () => screen.getByTestId("phone-input");
    await waitFor(() => expect(number()).toBeTruthy());
    // Left to itself it would put the keyboard away, for the next page to bring it back.
    expect(number().props.submitBehavior).toBe("submit");
    fireEvent.changeText(number(), "98765 432");
    expect(screen.queryByText(missing)).toBeNull();
    fireEvent(number(), "submitEditing");
    expect(screen.getByText(missing)).toBeTruthy();
    fireEvent.changeText(number(), "98765 4321");
    expect(screen.queryByText(missing)).toBeNull();
    expect(mockAuth.phoneStart).not.toHaveBeenCalled();

    fireEvent.changeText(number(), "98765 43210");
    fireEvent(number(), "submitEditing");
    await waitFor(() => expect(screen).toHavePathname("/code"));
    expect(mockAuth.phoneStart).toHaveBeenCalledWith("+919876543210");
  });

  it("goes from the email to the password with the keyboard up", async () => {
    renderRouter("./app", { initialUrl: "/email" });
    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    expect(screen.getByTestId("email-input").props.submitBehavior).toBe("submit");
  });

  it("keeps the keyboard after a wrong code, for the next try, and puts it away after the right one", async () => {
    const putAway = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    mockAuth.phoneVerify
      .mockRejectedValueOnce(new ApiError("http", 400, "Incorrect code. 4 attempts left."))
      .mockResolvedValue({ ...TOKENS, user: PAINTER });
    mockAuth.profile.mockResolvedValue(PAINTER);
    renderRouter("./app", { initialUrl: "/code?phone=%2B919876543210&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "111111");
    await waitFor(() => expect(screen.getByText("Incorrect code. 4 attempts left.")).toBeTruthy());
    expect(screen.getByTestId("code-input").props.value).toBe("");
    expect(putAway).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen).toHavePathname("/painter"));
    expect(putAway).toHaveBeenCalled();
    putAway.mockRestore();
  });

  it("says at once that nobody has an account with a number, and leads a painter to the page that makes one", async () => {
    mockAuth.phoneStart.mockRejectedValueOnce(
      new ApiError("http", 404, "This mobile number isn't registered with HueVistaa yet. Create your account first, then sign in.", undefined, "PHONE_NOT_REGISTERED"),
    );
    renderRouter("./app", { initialUrl: "/phone" });

    await waitFor(() => expect(screen.getByTestId("phone-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("phone-input"), "9811122233");
    fireEvent.press(screen.getByTestId("phone-send"));
    await waitFor(() => expect(screen.getByTestId("no-account")).toBeTruthy());
    // No code was texted, so there is no page to type one into, and this one stops saying it will text one.
    expect(screen).toHavePathname("/phone");
    expect(screen.queryByText(/text you a 6-digit code/)).toBeNull();
    await pressForWebsite("no-account-painter");
    expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith("https://painter.huevistaa.com/register", expect.anything());

    // Back from the website with an account: the number is still there, and the button sends it again.
    await waitFor(() => expect(screen.getByTestId("phone-came-back")).toBeTruthy());
    expect(screen.queryByTestId("no-account")).toBeNull();
    expect(screen.getByText(/text you a 6-digit code/)).toBeTruthy();
    mockAuth.phoneStart.mockResolvedValue({ phone: "*******2233", expiresInSeconds: 600, resendAfterSeconds: 30 });
    fireEvent.press(screen.getByTestId("phone-send"));
    await waitFor(() => expect(screen).toHavePathname("/code"));
    expect(mockAuth.phoneStart).toHaveBeenLastCalledWith("+919811122233");
  });

  it("takes that back when the number is put right", async () => {
    mockAuth.phoneStart.mockRejectedValueOnce(new ApiError("http", 404, "Not registered", undefined, "PHONE_NOT_REGISTERED"));
    renderRouter("./app", { initialUrl: "/phone" });

    await waitFor(() => expect(screen.getByTestId("phone-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("phone-input"), "9811122233");
    fireEvent.press(screen.getByTestId("phone-send"));
    await waitFor(() => expect(screen.getByTestId("no-account")).toBeTruthy());
    expect(screen.queryByTestId("phone-send")).toBeNull();
    fireEvent.changeText(screen.getByTestId("phone-input"), "981112223");
    expect(screen.queryByTestId("no-account")).toBeNull();
    expect(screen.getByTestId("phone-send")).toBeTruthy();
  });

  it("says the same after \"This isn't my account\", which opens no account either", async () => {
    mockAuth.phoneVerify
      .mockRejectedValueOnce(new ApiError("http", 409, "Already on an account", undefined, "PHONE_ON_UNCONFIRMED_ACCOUNT"))
      .mockRejectedValueOnce(new ApiError("http", 404, "Not registered", undefined, "PHONE_NOT_REGISTERED"));
    renderRouter("./app", { initialUrl: "/code?phone=%2B919811122233&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen.getByTestId("code-elsewhere")).toBeTruthy());
    fireEvent.press(screen.getByTestId("code-not-mine"));
    await waitFor(() => expect(screen.getByTestId("no-account")).toBeTruthy());
    expect(screen.queryByTestId("code-elsewhere")).toBeNull();
    expect(mockAuth.phoneVerify).toHaveBeenLastCalledWith({ phone: "+919811122233", code: "123456", deviceToken: undefined, notMyAccount: true });
  });

  it("asks a shop on a new phone for its emailed code, then keeps the phone trusted", async () => {
    mockAuth.phoneVerify.mockResolvedValue({ emailCodeRequired: true, challengeToken: "challenge-1", emailHint: "r***@example.com" });
    mockAuth.shopEmailCode.mockResolvedValue({ ...TOKENS, deviceToken: "device-1", user: OWNER });
    mockAuth.profile.mockResolvedValue(OWNER);
    renderRouter("./app", { initialUrl: "/code?phone=%2B919800011122&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen).toHavePathname("/email-code"));
    expect(screen.getByText(/we emailed a 6-digit code to r\*\*\*@example.com/)).toBeTruthy();
    expect(mockSecure["hvp.refresh"]).toBeUndefined();

    fireEvent.changeText(screen.getByTestId("email-code-input"), "654321");
    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(mockAuth.shopEmailCode).toHaveBeenCalledWith({ challengeToken: "challenge-1", code: "654321" });
    expect(mockSecure["hvp.device"]).toBe("device-1");
  });

  it("asks nobody with an email that can't be one, and puts the cursor in it each time", async () => {
    renderRouter("./app", { initialUrl: "/email" });
    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "ramesh@");
    fireEvent.changeText(screen.getByTestId("password-input"), "secret123");
    focused();
    fireEvent.press(screen.getByTestId("email-submit"));
    expect(screen.getByText("Enter a valid email address.")).toBeTruthy();
    expect(focused()).toEqual(["email-input"]);
    // The same words again, with the keyboard put away and the field out of view by now. It has the cursor
    // already, and would do nothing if it were only given it once more.
    const { isFocused, blur } = (TextInput as unknown as { prototype: Record<"isFocused" | "blur", jest.Mock> }).prototype;
    isFocused.mockReturnValue(true);
    blur.mockClear();
    fireEvent.press(screen.getByTestId("email-submit"));
    expect(blur).toHaveBeenCalledTimes(1);
    expect(focused()).toEqual(["email-input"]);
    isFocused.mockReset();
    expect(mockAuth.login).not.toHaveBeenCalled();
  });

  it("sends the trusted phone's token with every sign-in after", async () => {
    mockSecure["hvp.device"] = "device-1";
    mockAuth.login.mockResolvedValue({ ...TOKENS, user: OWNER });
    mockAuth.profile.mockResolvedValue(OWNER);
    renderRouter("./app", { initialUrl: "/email" });

    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "Ramesh@Example.com ");
    fireEvent.changeText(screen.getByTestId("password-input"), "secret123");
    fireEvent.press(screen.getByTestId("email-submit"));

    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(mockAuth.login).toHaveBeenCalledWith({ email: "ramesh@example.com", password: "secret123", deviceToken: "device-1" });
  });

  // A page that goes with its box still open can leave the keyboard over the next one: seen on Android 16.
  it("puts the keyboard away once the password is right, not after a wrong one, nor for a code to type next", async () => {
    const putAway = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    mockAuth.login
      .mockRejectedValueOnce(new ApiError("http", 401, "Bad credentials"))
      .mockResolvedValueOnce({ emailCodeRequired: true, challengeToken: "challenge-1", emailHint: "r***@example.com" })
      .mockResolvedValue({ ...TOKENS, user: OWNER });
    mockAuth.profile.mockResolvedValue(OWNER);
    renderRouter("./app", { initialUrl: "/email" });

    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "ramesh@example.com");
    fireEvent.changeText(screen.getByTestId("password-input"), "secret123");
    fireEvent.press(screen.getByTestId("email-submit"));
    await waitFor(() => expect(screen.getByTestId("email-error")).toBeTruthy());
    fireEvent.press(screen.getByTestId("email-submit"));
    await waitFor(() => expect(screen).toHavePathname("/email-code"));
    expect(putAway).not.toHaveBeenCalled();

    // The arrow back leaves a page with a box open too.
    fireEvent.press(screen.getByLabelText("Back"));
    await waitFor(() => expect(screen).toHavePathname("/email"));
    expect(putAway).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId("email-submit"));
    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(putAway).toHaveBeenCalledTimes(2);
    putAway.mockRestore();
  });

  it("puts the keyboard away with a changed name", async () => {
    signedIn(OWNER);
    mockAuth.updateProfile.mockResolvedValue({ ...OWNER, name: "Ramesh K. Sharma" });
    const putAway = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    renderRouter("./app", { initialUrl: "/edit-name" });
    await waitFor(() => expect(screen.getByDisplayValue(OWNER.name)).toBeTruthy());
    fireEvent.changeText(screen.getByDisplayValue(OWNER.name), "Ramesh K. Sharma");
    fireEvent.press(screen.getByText("Save"));
    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(mockAuth.updateProfile).toHaveBeenCalledWith({ name: "Ramesh K. Sharma" });
    expect(putAway).toHaveBeenCalled();
    putAway.mockRestore();
  });

  it("opens nothing for a number with no shop or painter behind it, and offers the way to one", async () => {
    mockAuth.phoneVerify.mockResolvedValue({ shopSignupRequired: true, signupTicket: "ticket-1" });
    renderRouter("./app", { initialUrl: "/code?phone=%2B919811122233&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen.getByTestId("no-account")).toBeTruthy());
    expect(mockSecure["hvp.refresh"]).toBeUndefined();

    await pressForWebsite("no-account-shop");
    expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith("https://shop.huevistaa.com/trial", expect.anything());
    // That code is spent. Whoever comes back with an account asks for another, with the number filled in.
    await waitFor(() => expect(screen).toHavePathname("/phone"));
    expect(screen.getByTestId("phone-input").props.value).toBe("98111 22233");
    expect(screen.getByTestId("phone-came-back")).toBeTruthy();
  });

  it("turns away somebody at a shop's counter, naming the app that is theirs", async () => {
    const employee: UserProfile = { id: "u3", name: "Suresh", provider: "LOCAL", role: "CUSTOMER", staffOf: [{ orgId: "o1", shopName: "Sharma Paints" }] };
    mockAuth.phoneVerify.mockResolvedValue({ ...TOKENS, user: employee });
    mockAuth.profile.mockResolvedValue(employee);
    renderRouter("./app", { initialUrl: "/code?phone=%2B919877711122&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen.getByTestId("code-refused")).toBeTruthy());
    expect(screen.getByText(/Staff use the HueVistaa Staff app/)).toBeTruthy();
    // The backend's logout would end every session the employee has — their staff app too.
    expect(mockAuth.logout).not.toHaveBeenCalled();
    expect(mockSecure["hvp.refresh"]).toBeUndefined();
  });

  it("sends an admin to the website", async () => {
    mockAuth.login.mockResolvedValue({ twoFactorRequired: true });
    renderRouter("./app", { initialUrl: "/email" });

    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "team@huevistaa.com");
    fireEvent.changeText(screen.getByTestId("password-input"), "secret123");
    fireEvent.press(screen.getByTestId("email-submit"));
    await waitFor(() => expect(screen.getByText("Admins and distributors sign in on the website.")).toBeTruthy());
  });

  it("says a wrong password plainly", async () => {
    mockAuth.login.mockRejectedValue(new ApiError("http", 401, "Bad credentials"));
    renderRouter("./app", { initialUrl: "/email" });

    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "ramesh@example.com");
    fireEvent.changeText(screen.getByTestId("password-input"), "wrong");
    fireEvent.press(screen.getByTestId("email-submit"));
    await waitFor(() => expect(screen.getByText("That email and password don't match.")).toBeTruthy());
  });

  it("opens each side on its own account, and keeps a shop out of the painter's", async () => {
    signedIn(OWNER);
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen).toHavePathname("/shop"));
  });

  it("says where a restored account that is neither belongs", async () => {
    signedIn({ id: "u4", name: "Asha", provider: "LOCAL", role: "CUSTOMER" });
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(screen.getByTestId("not-partner")).toBeTruthy());
    expect(screen.getByText("This account chooses colours for a home: it opens in the HueVistaa app.")).toBeTruthy();
  });
});

// ── Opening the app again ─────────────────────────────────────────────────────

describe("opening the app again", () => {
  const remembered = (profile: UserProfile) => AsyncStorage.setItem("hvp.profile", JSON.stringify(profile));

  it("goes straight in as whoever was signed in, and takes the server's answer when it comes", async () => {
    signedIn(PAINTER);
    await remembered(PAINTER);
    let answer!: (profile: UserProfile) => void;
    mockAuth.profile.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(screen).toHavePathname("/painter"));
    expect(screen.getByText(/, Ravi$/)).toBeTruthy();

    await act(async () => answer({ ...PAINTER, name: "Ravindra Kumar" }));
    await waitFor(() => expect(screen.getByText(/, Ravindra$/)).toBeTruthy());
    expect(JSON.parse((await AsyncStorage.getItem("hvp.profile"))!)).toMatchObject({ name: "Ravindra Kumar" });
  });

  it("stays in when the server can't be reached", async () => {
    signedIn(PAINTER);
    await remembered(PAINTER);
    mockAuth.profile.mockRejectedValue(new ApiError("network", 0, "Network request failed"));
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(mockAuth.profile).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(screen).toHavePathname("/painter");
    expect(mockSecure["hvp.refresh"]).toBe("refresh-1");
  });

  it("asks for a sign-in when the server says that one is over", async () => {
    signedIn(PAINTER);
    await remembered(PAINTER);
    mockAuth.profile.mockRejectedValue(new ApiError("http", 401, "Unauthorized"));
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(screen).toHavePathname("/welcome"));
    expect(mockSecure["hvp.refresh"]).toBeUndefined();
    expect(await AsyncStorage.getItem("hvp.profile")).toBeNull();
  });

  it("goes over to the account the server names, when the phone remembered another of the person's", async () => {
    signedIn(OWNER);
    await remembered(PAINTER);
    renderRouter("./app", { initialUrl: "/" });
    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(JSON.parse((await AsyncStorage.getItem("hvp.profile"))!)).toMatchObject({ id: "u1" });
  });

  it("lets nobody back in who has signed out before the answer came", async () => {
    signedIn(PAINTER);
    await remembered(PAINTER);
    let answer!: (profile: UserProfile) => void;
    mockAuth.profile.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("settings-sign-out")).toBeTruthy());
    fireEvent.press(screen.getByTestId("settings-sign-out"));
    await waitFor(() => expect(screen.getByTestId("sign-out-sheet-confirm")).toBeTruthy());
    fireEvent.press(screen.getByTestId("sign-out-sheet-confirm"));
    await waitFor(() => expect(screen).toHavePathname("/welcome"));

    await act(async () => answer(PAINTER));
    expect(screen).toHavePathname("/welcome");
    expect(await AsyncStorage.getItem("hvp.profile")).toBeNull();
  });

  it("asks for the account once more after a sign-in, so a lost answer doesn't cost another code", async () => {
    mockAuth.phoneVerify.mockResolvedValue({ ...TOKENS, user: PAINTER });
    mockAuth.profile.mockRejectedValueOnce(new ApiError("network", 0, "Network request failed")).mockResolvedValue(PAINTER);
    renderRouter("./app", { initialUrl: "/code?phone=%2B919876543210&resendAfter=30" });
    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen).toHavePathname("/painter"), { timeout: 4_000 });
    expect(mockAuth.phoneVerify).toHaveBeenCalledTimes(1);
  });
});

// ── Another side of the same person ───────────────────────────────────────────

describe("switching to the person's shop", () => {
  const BOTH: UserProfile = {
    ...PAINTER,
    sides: [
      { id: "side-p", kind: "PAINTER", role: "PAINTER", label: "Ravi Kumar", current: true, main: false, needsCode: false },
      { id: "side-s", kind: "SHOP", role: "RETAILER", label: "Sharma Paints", current: false, main: true, needsCode: true },
    ],
  };

  it("asks for the shop's emailed code in a sheet, empties the boxes after a wrong one, and goes in", async () => {
    signedIn(BOTH);
    mockAuth.switchProfile.mockResolvedValue({ emailCodeRequired: true, challengeToken: "challenge-1", emailHint: "s***p@example.com" });
    mockAuth.shopEmailCode
      .mockRejectedValueOnce(new ApiError("http", 400, "Incorrect code. 4 attempts left."))
      .mockResolvedValue({ ...TOKENS, deviceToken: "device-1", user: OWNER });
    renderRouter("./app", { initialUrl: "/painter/profile" });

    await waitFor(() => expect(screen.getByTestId("switch-to-side-s")).toBeTruthy());
    fireEvent.press(screen.getByTestId("switch-to-side-s"));
    await waitFor(() => expect(screen.getByTestId("switch-code")).toBeTruthy());
    expect(mockAuth.switchProfile).toHaveBeenCalledWith(expect.objectContaining({ to: "side-s" }));

    fireEvent.changeText(screen.getByTestId("switch-code"), "000000");
    await waitFor(() => expect(screen.getByText("Incorrect code. 4 attempts left.")).toBeTruthy());
    expect(screen.getByTestId("switch-code").props.value).toBe("");

    mockAuth.profile.mockResolvedValue(OWNER);
    fireEvent.changeText(screen.getByTestId("switch-code"), "123456");
    await waitFor(() => expect(screen).toHavePathname("/shop"));
    expect(mockAuth.shopEmailCode).toHaveBeenLastCalledWith({ challengeToken: "challenge-1", code: "123456" });
    expect(mockSecure["hvp.device"]).toBe("device-1");
  });
});

// ── The shop's Today ──────────────────────────────────────────────────────────

describe("a shop's Today", () => {
  beforeEach(() => signedIn());

  it("puts what needs the owner first, and goes to the answer", async () => {
    mockShop.alerts.mockResolvedValue({
      total: 3,
      shops: [
        alertFor({
          openRequests: 2,
          newestRequest: { by: "Suresh", item: "Royale Glitz 1 L" },
          leaveRequestsWaiting: 1,
          newestLeaveRequest: { by: "Mohan", item: "26 Nov – 28 Nov" },
          painterClaimsWaiting: 4,
        }),
      ],
    });
    mockShop.leave.mockResolvedValue([LEAVE]);
    renderRouter("./app", { initialUrl: "/shop" });

    await waitFor(() => expect(screen.getByText("2 price questions to answer")).toBeTruthy());
    expect(screen.getByText("Suresh: Royale Glitz 1 L")).toBeTruthy();
    expect(screen.getByText("1 ask for leave")).toBeTruthy();
    expect(screen.getByText("4 painter claims to check")).toBeTruthy();
    expect(screen.getByTestId("tab-asks-badge")).toBeTruthy();

    fireEvent.press(screen.getByTestId("needs-leave"));
    await waitFor(() => expect(screen).toHavePathname("/shop/asks"));
    await waitFor(() => expect(screen.getByTestId("leave-l1")).toBeTruthy());
  });

  it("counts one as one in what waits on the website", async () => {
    mockShop.alerts.mockResolvedValue({
      total: 6,
      shops: [alertFor({ painterClaimsWaiting: 1, staffSalesWaiting: 1, materialListsWaiting: 1, paymentsNotReceived: 1, duesAsked: 1, godownEntries: 1 })],
    });
    renderRouter("./app", { initialUrl: "/shop" });
    await waitFor(() => expect(screen.getByText("1 painter claim to check")).toBeTruthy());
    for (const said of ["1 painter sale to check", "1 material list sent by a painter", "1 payment a painter says didn't arrive", "1 painter asked about what they're owed", "1 godown entry by your staff"]) {
      expect(screen.getByText(said)).toBeTruthy();
    }
  });

  it("says plainly when nothing is waiting, and who is in today", async () => {
    renderRouter("./app", { initialUrl: "/shop" });
    await waitFor(() => expect(screen.getByTestId("needs-nothing")).toBeTruthy());
    expect(screen.getByText(/, Ramesh$/)).toBeTruthy();
    expect(screen.getByTestId("shop-name")).toHaveTextContent("Sharma Paints");
    await waitFor(() => expect(within(screen.getByTestId("today-register")).getByText("Suresh")).toBeTruthy());
    expect(screen.getByTestId("count-PRESENT")).toHaveTextContent("1 Present");
    expect(screen.getByTestId("count-NOT_MARKED")).toHaveTextContent("1 Not marked");
    expect(screen.queryByTestId("on-website")).toBeNull();
  });

  // How production answers until TeamVistaa is connected, and any shop the team hasn't switched on.
  describe("a shop whose staff and price list aren't switched on yet", () => {
    beforeEach(() => {
      const off = new ApiError("http", 404, "This isn't available yet.", undefined, "TEAMVISTAA_OFF");
      mockShop.alerts.mockResolvedValue({ total: 0, shops: [] });
      for (const call of [mockShop.register, mockShop.leave, mockShop.priceRequests, mockShop.priceList]) call.mockRejectedValue(off);
    });

    it("is told on Today what will be here, not that something is waiting or missing", async () => {
      renderRouter("./app", { initialUrl: "/shop" });
      await waitFor(() => expect(screen.getByTestId("off-today")).toBeTruthy());
      expect(screen.queryByTestId("today-register")).toBeNull();
      fireEvent.press(screen.getByTestId("off-ask"));
      expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/\/legal\/contact$/), expect.anything());
    });

    it.each([
      ["/shop/staff", "off-staff", "day-before"],
      ["/shop/asks", "off-asks", "leave-l1"],
      ["/shop/prices", "off-prices", "prices-search"],
    ])("finds no Try again on %s, which could never work", async (url, panel, gone) => {
      renderRouter("./app", { initialUrl: url });
      await waitFor(() => expect(screen.getByTestId(panel)).toBeTruthy());
      expect(screen.queryByText("Try again")).toBeNull();
      expect(screen.queryByTestId(gone)).toBeNull();
    });
  });

  it("offers Try again when what is waiting couldn't be read", async () => {
    // A refusal, which is not asked for again by itself: a lost connection is, for some seconds.
    mockShop.alerts.mockRejectedValue(new ApiError("http", 400, "Not now."));
    renderRouter("./app", { initialUrl: "/shop" });
    await waitFor(() => expect(screen.getByText("Try again")).toBeTruthy());
    expect(screen.queryByTestId("off-today")).toBeNull();
  });

  it("sends an account with no shop yet to set one up on the website", async () => {
    mockShop.myShops.mockResolvedValue([]);
    renderRouter("./app", { initialUrl: "/shop" });
    await waitFor(() => expect(screen.getByText("No shop is on this account yet. Set your shop up on the website.")).toBeTruthy());
  });
});

// ── The register ──────────────────────────────────────────────────────────────

describe("the register", () => {
  beforeEach(() => signedIn());

  it("shows each person's day, and marks one at a tap", async () => {
    // The register remembers the mark, as the server does: the screen reads the day again after it.
    let mohan = MOHAN;
    mockShop.register.mockImplementation(async () => registerDay([SURESH_IN, mohan]));
    mockShop.mark.mockImplementation(async () => (mohan = staffDay("s2", "Mohan", { status: "ABSENT", markedBy: "SHOP" })));
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s1")).toBeTruthy());
    expect(within(screen.getByTestId("staff-s1")).getByText("In 10:05 am · 5 min late · At Shop")).toBeTruthy();
    expect(screen.getByTestId("status-s2")).toHaveTextContent("Not marked");

    fireEvent.press(screen.getByTestId("staff-s2"));
    await waitFor(() => expect(screen.getByTestId("mark-sheet")).toBeTruthy());
    fireEvent.press(screen.getByTestId("mark-ABSENT"));

    await waitFor(() => expect(mockShop.mark).toHaveBeenCalledWith("o1", "s2", TODAY, "ABSENT"));
    await waitFor(() => expect(screen.getByTestId("status-s2")).toHaveTextContent("Absent"));
  });

  // The app's short messages come under an open sheet: a mark that wasn't taken said so where nobody saw it.
  it("says in the sheet why a mark wasn't taken, and nothing of it to the next person", async () => {
    const why = "This month's pay is made already.";
    mockShop.mark.mockRejectedValueOnce(new ApiError("http", 409, why));
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s2")).toBeTruthy());
    fireEvent.press(screen.getByTestId("staff-s2"));
    await waitFor(() => expect(screen.getByTestId("mark-sheet")).toBeTruthy());
    fireEvent.press(screen.getByTestId("mark-ABSENT"));
    await waitFor(() => expect(within(screen.getByTestId("mark-sheet")).getByText(why)).toBeTruthy());

    // A tap beside the sheet, which a screen reader passes over while the sheet is open.
    fireEvent.press(within(screen.getByTestId("mark-sheet")).getByLabelText("Close", { includeHiddenElements: true }));
    await waitFor(() => expect(screen.queryByTestId("mark-sheet")).toBeNull());
    fireEvent.press(screen.getByTestId("staff-s1"));
    await waitFor(() => expect(screen.getByTestId("mark-sheet")).toBeTruthy());
    expect(screen.queryByText(why)).toBeNull();
  });

  it("marks everybody not marked yet present at once", async () => {
    mockShop.markMany.mockResolvedValue(registerDay([SURESH_IN, staffDay("s2", "Mohan", { status: "PRESENT", markedBy: "SHOP" })]));
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("mark-all")).toBeTruthy());
    fireEvent.press(screen.getByTestId("mark-all"));

    await waitFor(() => expect(mockShop.markMany).toHaveBeenCalledWith("o1", TODAY, { status: "PRESENT", onlyUnmarked: true }));
    await waitFor(() => expect(screen.getByTestId("status-s2")).toHaveTextContent("Present"));
    expect(screen.queryByTestId("mark-all")).toBeNull();
  });

  it("goes back a day, and never past today", async () => {
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s1")).toBeTruthy());
    expect(screen.getByTestId("day-after").props.accessibilityState).toMatchObject({ disabled: true });

    fireEvent.press(screen.getByTestId("day-before"));
    await waitFor(() => expect(mockShop.register).toHaveBeenCalledWith("o1", addDays(TODAY, -1)));
  });

  it("saves or changes a place on the shop's website, and never asks where the phone is", async () => {
    mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { places: [{ id: "pl1", name: "Shop", radiusMetres: 150 }] }));
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-pl1")).toHaveTextContent(/Shop.*within 150 m/));
    // An older register tells no places apart, so nothing more is said of it.
    expect(screen.queryByTestId("place-pl1-details")).toBeNull();
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/\/staff\/attendance$/), expect.anything()));
  });

  it("on a machine shop shows the punches, and no places to save", async () => {
    mockShop.register.mockResolvedValue(
      registerDay(
        [
          staffDay("s1", "Suresh", { status: "PRESENT", checkedInAt: `${TODAY}T09:58:00`, location: "MACHINE", placeName: "Counter machine" }),
          staffDay("s2", "Mohan", { status: "HALF_PAID_LEAVE", markedBy: "SHOP" }),
        ],
        { attendanceMethod: "MACHINE", hasMachine: true },
      ),
    );
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s1")).toBeTruthy());
    expect(within(screen.getByTestId("staff-s1")).getByText("In 9:58 am · Punched on Counter machine")).toBeTruthy();
    expect(screen.getByTestId("status-s2")).toHaveTextContent("Half day + paid leave");
    expect(screen.getByTestId("register-machine")).toBeTruthy();
    expect(screen.queryByTestId("place-save")).toBeNull();

    // The machine and the shop's rules are set up on the website.
    fireEvent.press(screen.getByTestId("website-rules"));
    await waitFor(() => expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/\/staff\/attendance$/), expect.anything()));
    // The month to keep is printed there too; Excel only where the register makes the file.
    expect(within(screen.getByTestId("website-month")).getByText("Print or save as PDF")).toBeTruthy();
    fireEvent.press(screen.getByTestId("website-month"));
    await waitFor(() =>
      expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/\/staff\/attendance\?view=month$/), expect.anything()),
    );
  });

  it("on TeamVistaa's register, says where each went home from, marks that came late or by the phone, and why overtime waits", async () => {
    mockShop.register.mockResolvedValue(
      registerDay(
        [
          staffDay("s1", "Suresh", {
            status: "PRESENT",
            markedBy: "STAFF",
            checkedInAt: `${TODAY}T09:58:00`,
            inSentAt: `${TODAY}T10:40:00`,
            location: "AT_PLACE",
            placeName: "Shop",
            checkedOutAt: `${TODAY}T21:10:00`,
            outLocation: "AWAY",
            outDistanceMetres: 3100,
            outPlaceName: "Shop",
            outNote: "Delivery at Malviya Nagar",
            overtimeMinutes: 70,
            overtimeStatus: "PENDING",
            overtimeHeld: true,
          }),
          staffDay("s2", "Mohan", {
            status: "PRESENT",
            markedBy: "STAFF",
            checkedInAt: `${TODAY}T10:01:00`,
            inAuto: true,
            location: "AT_PLACE",
            placeName: "Shop",
            checkedOutAt: `${TODAY}T19:30:00`,
            outAuto: true,
            outLocation: "AT_PLACE",
            outPlaceName: "Shop",
          }),
        ],
        { features: ["PLACE_KINDS", "PLACE_PEOPLE", "GOING_HOME", "OFFLINE", "AUTO", "EXPORTS"] },
      ),
    );
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s1")).toBeTruthy());
    // TeamVistaa's register makes the Excel file; the website offers it with the print.
    expect(within(screen.getByTestId("website-month")).getByText("Excel, print or PDF")).toBeTruthy();
    expect(within(screen.getByTestId("website-salary")).getByText("Excel, print or PDF")).toBeTruthy();

    const suresh = screen.getByTestId("staff-s1");
    expect(screen.getByTestId("out-where-s1")).toHaveTextContent("Went home 3.1 km away");
    expect(within(suresh).getByText("Going home, says: Delivery at Malviya Nagar")).toBeTruthy();
    expect(within(suresh).getByText("Marked in 9:58 am with no internet, reached 10:40 am")).toBeTruthy();
    expect(within(screen.getByTestId("overtime-held-s1")).getByText("Went home away from your places: the overtime waits for your OK")).toBeTruthy();

    const mohan = screen.getByTestId("staff-s2");
    expect(screen.getByTestId("out-where-s2")).toHaveTextContent("Went home from Shop");
    expect(within(mohan).getByText("In and out by their phone")).toBeTruthy();
    expect(within(mohan).queryByText(/no internet/)).toBeNull();
    expect(screen.queryByTestId("overtime-held-s2")).toBeNull();
  });

  it("says what each place is, for how long, and who marks there", async () => {
    mockShop.register.mockResolvedValue(
      registerDay([SURESH_IN, MOHAN], {
        features: ["PLACE_KINDS", "PLACE_PEOPLE"],
        places: [
          { id: "pl1", name: "Shop", radiusMetres: 150, kind: "PLACE", staffIds: [] },
          { id: "pl2", name: "Mehta house", radiusMetres: 150, kind: "SITE", staffIds: ["s2"], startsOn: TODAY, endsOn: addDays(TODAY, 6), openToday: true },
          { id: "pl3", name: "Vaishali Nagar", radiusMetres: 5000, kind: "AREA", staffIds: [] },
        ],
      }),
    );
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-pl1-details")).toHaveTextContent("Shop or godown · Everybody"));
    expect(screen.getByTestId("place-pl2-details")).toHaveTextContent(
      `Customer's site · ${shortDay(TODAY)} – ${shortDay(addDays(TODAY, 6))} · Only Mohan`,
    );
    expect(screen.getByTestId("place-pl3-details")).toHaveTextContent("Area for field staff · Everybody");
    expect(screen.getByTestId("place-pl3")).toHaveTextContent(/within 5 km/);
  });

  it("offers no phones marking by themselves, and no months, where the register can't", async () => {
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("place-save")).toBeTruthy());
    expect(screen.queryByTestId("auto-marks")).toBeNull();
    expect(screen.queryByTestId("forgot-out")).toBeNull();
    expect(screen.queryByTestId("trends")).toBeNull();
    expect(mockShop.trends).not.toHaveBeenCalled();
  });

  describe("late and absent", () => {
    const month = (m: string, extra: Partial<AttendanceTrendMonth> = {}): AttendanceTrendMonth => ({
      month: m,
      worked: true,
      workDays: 25,
      present: 25,
      halfDays: 0,
      absent: 0,
      leave: 0,
      notMarked: 0,
      late: 0,
      lateMinutes: 0,
      ...extra,
    });
    const TRENDS: AttendanceTrends = {
      months: ["2026-10", "2026-11", "2026-12"],
      staff: [
        {
          staffId: "s2",
          name: "Mohan",
          current: true,
          ownTiming: false,
          months: [month("2026-10", { worked: false }), month("2026-11", { absent: 3 }), month("2026-12", { late: 1, lateMinutes: 10 })],
        },
        {
          staffId: "s1",
          name: "Suresh",
          current: true,
          ownTiming: false,
          months: [month("2026-10", { late: 4, lateMinutes: 50 }), month("2026-11", { late: 2, lateMinutes: 25, absent: 1 }), month("2026-12", { late: 1, lateMinutes: 5 })],
        },
        {
          staffId: "s3",
          name: "Anil",
          current: false,
          ownTiming: true,
          months: [month("2026-10", { absent: 5 }), month("2026-11", { worked: false }), month("2026-12", { worked: false })],
        },
      ],
      shop: [
        month("2026-10", { late: 4, lateMinutes: 50, absent: 5 }),
        month("2026-11", { late: 2, lateMinutes: 25, absent: 4 }),
        month("2026-12", { late: 2, lateMinutes: 15 }),
      ],
    };
    const order = () => screen.getAllByTestId(/^trends-s\d$/).map((row) => row.props.testID as string);

    it("shows who came late or stayed away most these three months, and reads them again after a mark", async () => {
      mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["TRENDS"] }));
      mockShop.trends.mockResolvedValue(TRENDS);
      mockShop.mark.mockResolvedValue(staffDay("s2", "Mohan", { status: "ABSENT", markedBy: "SHOP" }));
      renderRouter("./app", { initialUrl: "/shop/staff" });

      await waitFor(() => expect(screen.getByTestId("trends-s1")).toBeTruthy());
      expect(mockShop.trends).toHaveBeenCalledWith("o1", 3);
      // Days late, most first; Anil keeps his own timing, so is never late.
      expect(order()).toEqual(["trends-s1", "trends-s2", "trends-s3"]);
      expect(screen.getByTestId("trends-everybody").props.accessibilityLabel).toBe(
        "Everybody. Oct: 4 days late. Nov: 2 days late. Dec so far: 2 days late",
      );
      expect(screen.getByTestId("trends-s1").props.accessibilityLabel).toBe("Suresh. Oct: 4 days late. Nov: 2 days late. Dec so far: 1 day late");
      expect(within(screen.getByTestId("trends-s1")).getByText("1 h 20 min late in all")).toBeTruthy();
      expect(screen.getByTestId("trends-s2").props.accessibilityLabel).toBe("Mohan. Oct: not on the staff. Nov: 0 days late. Dec so far: 1 day late");
      expect(screen.getByTestId("trends-s3").props.accessibilityLabel).toBe("Anil. on their own timing, never late");
      expect(within(screen.getByTestId("trends-s3")).getByText("Left · Own timing")).toBeTruthy();

      fireEvent.press(screen.getByRole("tab", { name: "Days absent" }));
      await waitFor(() => expect(order()).toEqual(["trends-s3", "trends-s2", "trends-s1"]));
      expect(screen.getByTestId("trends-s2").props.accessibilityLabel).toBe(
        "Mohan. Oct: not on the staff. Nov: absent 3 of 25 days. Dec so far: absent 0 of 25 days",
      );
      expect(screen.getByTestId("trends-s3").props.accessibilityLabel).toBe(
        "Anil. Oct: absent 5 of 25 days. Nov: not on the staff. Dec so far: not on the staff",
      );
      expect(within(screen.getByTestId("trends-s1")).queryByText(/late in all/)).toBeNull();

      fireEvent.press(screen.getByTestId("trends-website"));
      await waitFor(() =>
        expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/\/staff\/attendance\?view=month$/), expect.anything()),
      );

      // A mark changes this month's count: the card reads them again.
      fireEvent.press(screen.getByTestId("staff-s2"));
      await waitFor(() => expect(screen.getByTestId("mark-sheet")).toBeTruthy());
      fireEvent.press(screen.getByTestId("mark-ABSENT"));
      await waitFor(() => expect(mockShop.trends).toHaveBeenCalledTimes(2));
    });

    it("says when they couldn't be read, and tries again at a tap", async () => {
      mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["TRENDS"] }));
      mockShop.trends.mockRejectedValueOnce(new ApiError("http", 403, "Only the shop's owner or a manager can see this.")).mockResolvedValue(TRENDS);
      renderRouter("./app", { initialUrl: "/shop/staff" });

      await waitFor(() => expect(screen.getByTestId("trends-failed")).toHaveTextContent("Couldn't load the late and absent days."));
      fireEvent.press(screen.getByTestId("trends-retry"));
      await waitFor(() => expect(screen.getByTestId("trends-s1")).toBeTruthy());
    });

    it("says so when nobody was on the staff, and shows the card in Hindi", async () => {
      // The language chosen on the phone, as the app reads it at start.
      await AsyncStorage.setItem("hv.language", "hi");
      mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["TRENDS"] }));
      mockShop.trends.mockResolvedValue({ ...TRENDS, staff: [] });
      renderRouter("./app", { initialUrl: "/shop/staff" });

      await waitFor(() => expect(screen.getByTestId("trends-nobody")).toHaveTextContent("इन महीनों में आपके स्टाफ़ में कोई नहीं था।"));
      expect(screen.getByText("देर से आना और ग़ैरहाज़िरी")).toBeTruthy();
    });
  });

  it("lets staff phones mark them by themselves, at a switch", async () => {
    mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["AUTO"], autoAttendance: false }));
    mockShop.saveAutoAttendance.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["AUTO"], autoAttendance: true }));
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("auto-marks-switch")).toBeTruthy());
    expect(screen.getByTestId("auto-marks-switch").props.value).toBe(false);
    fireEvent(screen.getByTestId("auto-marks-switch"), "valueChange", true);

    await waitFor(() => expect(mockShop.saveAutoAttendance).toHaveBeenCalledWith("o1", true));
    await waitFor(() => expect(screen.getByTestId("auto-marks-switch").props.value).toBe(true));
    // No place saved yet: the phones have nowhere to mark from.
    expect(screen.getByTestId("auto-marks-no-places")).toBeTruthy();
    await waitFor(() => expect(screen.getByText("Staff can turn it on in their app now.")).toBeTruthy());
  });

  it("lets the owner choose what happens when somebody forgets to mark going home", async () => {
    const forgets = { features: ["GOING_HOME", "FORGOT_OUT"], shiftStart: "10:00", shiftEnd: "20:00", outReminder: true, autoOutAfterMinutes: 120 };
    mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], forgets));
    mockShop.saveForgotOut
      .mockResolvedValueOnce(registerDay([SURESH_IN, MOHAN], { ...forgets, outReminder: false }))
      .mockResolvedValueOnce(registerDay([SURESH_IN, MOHAN], { ...forgets, outReminder: false, autoOutAfterMinutes: 0 }));
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("forgot-out")).toBeTruthy());
    expect(screen.getByText("When somebody forgets to mark going home")).toBeTruthy();
    expect(screen.queryByTestId("forgot-out-no-closing")).toBeNull();
    expect(screen.getByTestId("forgot-out-remind").props.value).toBe(true);
    expect(screen.getByTestId("forgot-out-after-120").props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByTestId("forgot-out-after-0")).toHaveTextContent("Never");

    fireEvent(screen.getByTestId("forgot-out-remind"), "valueChange", false);
    await waitFor(() => expect(mockShop.saveForgotOut).toHaveBeenCalledWith("o1", { outReminder: false }));
    await waitFor(() => expect(screen.getByTestId("forgot-out-remind").props.value).toBe(false));
    await waitFor(() => expect(screen.getByText("Saved.")).toBeTruthy());

    // The choice already made sends nothing.
    fireEvent.press(screen.getByTestId("forgot-out-after-120"));
    expect(mockShop.saveForgotOut).toHaveBeenCalledTimes(1);

    fireEvent.press(screen.getByTestId("forgot-out-after-0"));
    await waitFor(() => expect(mockShop.saveForgotOut).toHaveBeenLastCalledWith("o1", { autoOutAfterMinutes: 0 }));
    await waitFor(() => expect(screen.getByTestId("forgot-out-after-0").props.accessibilityState).toMatchObject({ checked: true }));
    expect(screen.getByTestId("forgot-out-after-120").props.accessibilityState).toMatchObject({ checked: false });
  });

  it("says closing time comes first, keeps a time set elsewhere among the choices, and keeps the setting when saving fails", async () => {
    mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["FORGOT_OUT"], shiftEnd: null, autoOutAfterMinutes: 90 }));
    mockShop.saveForgotOut.mockRejectedValue(new Error("down"));
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("forgot-out-no-closing")).toBeTruthy());
    // On unless the owner turned it off.
    expect(screen.getByTestId("forgot-out-remind").props.value).toBe(true);
    expect(screen.getByTestId("forgot-out-after-90")).toHaveTextContent("1½ hours after closing");
    expect(screen.getByTestId("forgot-out-after-90").props.accessibilityState).toMatchObject({ checked: true });

    fireEvent(screen.getByTestId("forgot-out-remind"), "valueChange", false);
    await waitFor(() => expect(screen.getByText("Couldn't change that. Try again.")).toBeTruthy());
    expect(screen.getByTestId("forgot-out-remind").props.value).toBe(true);
  });

  it("says when the register marked somebody out at closing time", async () => {
    mockShop.register.mockResolvedValue(
      registerDay(
        [
          staffDay("s1", "Suresh", {
            status: "PRESENT",
            markedBy: "STAFF",
            checkedInAt: `${TODAY}T10:02:00`,
            location: "AT_PLACE",
            placeName: "Shop",
            checkedOutAt: `${TODAY}T20:00:00`,
            outLocation: "CLOSING_TIME",
          }),
          MOHAN,
        ],
        { features: ["GOING_HOME", "FORGOT_OUT"], shiftEnd: "20:00" },
      ),
    );
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("staff-s1")).toBeTruthy());

    expect(screen.getByTestId("out-where-s1")).toHaveTextContent("Marked out at closing time — going home wasn't marked");
    expect(within(screen.getByTestId("staff-s1")).getByText(/Out 8:00 pm/)).toBeTruthy();
    expect(within(screen.getByTestId("staff-s1")).queryByText(/Didn't mark out/)).toBeNull();
  });
});

// ── Asks ──────────────────────────────────────────────────────────────────────

describe("asks", () => {
  beforeEach(() => signedIn());

  it("answers a price question in a line the employee reads in their app", async () => {
    mockShop.priceRequests.mockResolvedValue([QUESTION]);
    mockShop.answerPrice.mockResolvedValue({ ...QUESTION, status: "ANSWERED", reply: "₹1,240 — 4 in stock" });
    renderRouter("./app", { initialUrl: "/shop/asks" });

    await waitFor(() => expect(screen.getByTestId("question-r1")).toBeTruthy());
    expect(screen.getByText("Royale Glitz 1 L")).toBeTruthy();
    fireEvent.press(screen.getByTestId("answer-r1"));
    await waitFor(() => expect(screen.getByTestId("answer-reply")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("answer-reply"), "₹1,240 — 4 in stock");
    fireEvent.press(screen.getByTestId("answer-send"));

    await waitFor(() => expect(mockShop.answerPrice).toHaveBeenCalledWith("o1", "r1", { reply: "₹1,240 — 4 in stock" }));
    await waitFor(() => expect(screen.getByText("You: ₹1,240 — 4 in stock")).toBeTruthy());
  });

  // On the smallest phones the sheet's own button is under the keyboard while the reply is typed.
  it("sends the reply with the keyboard's own key too, once there is something to send", async () => {
    mockShop.priceRequests.mockResolvedValue([QUESTION]);
    mockShop.answerPrice.mockResolvedValue({ ...QUESTION, status: "ANSWERED", reply: "₹1,240" });
    renderRouter("./app", { initialUrl: "/shop/asks" });
    await waitFor(() => expect(screen.getByTestId("answer-r1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("answer-r1"));
    await waitFor(() => expect(screen.getByTestId("answer-reply")).toBeTruthy());
    expect(screen.getByTestId("answer-reply").props.returnKeyType).toBe("send");
    fireEvent(screen.getByTestId("answer-reply"), "submitEditing");
    expect(mockShop.answerPrice).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId("answer-reply"), "₹1,240");
    fireEvent(screen.getByTestId("answer-reply"), "submitEditing");
    await waitFor(() => expect(mockShop.answerPrice).toHaveBeenCalledWith("o1", "r1", { reply: "₹1,240" }));
    await waitFor(() => expect(screen.getByText("You: ₹1,240")).toBeTruthy());
    expect(mockShop.answerPrice).toHaveBeenCalledTimes(1);
  });

  it("keeps the reply typed when it couldn't be sent, and says why in the sheet", async () => {
    mockShop.priceRequests.mockResolvedValue([QUESTION]);
    mockShop.answerPrice.mockRejectedValueOnce(new ApiError("network", 0, "")).mockResolvedValue({ ...QUESTION, status: "ANSWERED", reply: "₹1,240" });
    renderRouter("./app", { initialUrl: "/shop/asks" });
    await waitFor(() => expect(screen.getByTestId("answer-r1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("answer-r1"));
    await waitFor(() => expect(screen.getByTestId("answer-reply")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("answer-reply"), "₹1,240");
    fireEvent.press(screen.getByTestId("answer-send"));
    await waitFor(() => expect(within(screen.getByTestId("answer-sheet")).getByTestId("answer-failed")).toBeTruthy());
    expect(screen.getByTestId("answer-reply").props.value).toBe("₹1,240");

    fireEvent.press(screen.getByTestId("answer-send"));
    await waitFor(() => expect(screen.getByText("You: ₹1,240")).toBeTruthy());
    expect(screen.queryByTestId("answer-failed")).toBeNull();
  });

  it("approves leave with pay in one tap", async () => {
    mockShop.leave.mockResolvedValue([LEAVE]);
    mockShop.answerLeave.mockResolvedValue({ ...LEAVE, status: "APPROVED", paid: true, decidedByName: "Ramesh" });
    renderRouter("./app", { initialUrl: "/shop/asks?tab=leave" });

    await waitFor(() => expect(screen.getByTestId("leave-l1")).toBeTruthy());
    expect(screen.getByText("Sister's wedding")).toBeTruthy();
    fireEvent.press(screen.getByTestId("approve-paid-l1"));

    await waitFor(() => expect(mockShop.answerLeave).toHaveBeenCalledWith("o1", "l1", { action: "APPROVE", paid: true }));
    await waitFor(() => expect(within(screen.getByTestId("leave-l1")).getByText("Approved — paid leave")).toBeTruthy());
  });

  it("refuses leave with a word, after asking", async () => {
    mockShop.leave.mockResolvedValue([LEAVE]);
    mockShop.answerLeave.mockResolvedValue({ ...LEAVE, status: "REFUSED", reply: "Diwali week" });
    renderRouter("./app", { initialUrl: "/shop/asks?tab=leave" });

    await waitFor(() => expect(screen.getByTestId("refuse-l1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("refuse-l1"));
    await waitFor(() => expect(screen.getByTestId("refuse-reply")).toBeTruthy());
    expect(mockShop.answerLeave).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("refuse-reply"), "Diwali week");
    fireEvent.press(screen.getByTestId("refuse-sheet-confirm"));

    await waitFor(() => expect(mockShop.answerLeave).toHaveBeenCalledWith("o1", "l1", { action: "REFUSE", reply: "Diwali week" }));
    await waitFor(() => expect(within(screen.getByTestId("leave-l1")).getByText("Refused")).toBeTruthy());
  });

  it("says in the sheet why leave couldn't be refused", async () => {
    mockShop.leave.mockResolvedValue([LEAVE]);
    mockShop.answerLeave.mockRejectedValue(new ApiError("http", 409, "Suresh took this leave back."));
    renderRouter("./app", { initialUrl: "/shop/asks?tab=leave" });
    await waitFor(() => expect(screen.getByTestId("refuse-l1")).toBeTruthy());
    fireEvent.press(screen.getByTestId("refuse-l1"));
    await waitFor(() => expect(screen.getByTestId("refuse-sheet-confirm")).toBeTruthy());
    fireEvent.press(screen.getByTestId("refuse-sheet-confirm"));
    await waitFor(() => expect(within(screen.getByTestId("refuse-sheet")).getByText("Suresh took this leave back.")).toBeTruthy());
  });

  it("approves leave by the shop's own rule, saying what is left", async () => {
    mockShop.leave.mockResolvedValue([{ ...LEAVE, leaveLeftDays: 1.5 }]);
    mockShop.answerLeave.mockResolvedValue({ ...LEAVE, status: "APPROVED", paid: true, paidHalves: 3, unpaidHalves: 3 });
    renderRouter("./app", { initialUrl: "/shop/asks?tab=leave" });

    await waitFor(() => expect(screen.getByTestId("approve-rule-l1")).toBeTruthy());
    expect(screen.getByText("Suresh has 1½ days of paid leave left that month.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("approve-rule-l1"));

    await waitFor(() => expect(mockShop.answerLeave).toHaveBeenCalledWith("o1", "l1", { action: "APPROVE" }));
    await waitFor(() =>
      expect(within(screen.getByTestId("leave-l1")).getByText("Approved — 1½ days paid, 1½ days without pay")).toBeTruthy(),
    );
  });

  it("shows half a day's leave as the half it is", async () => {
    mockShop.leave.mockResolvedValue([{ ...LEAVE, toDay: LEAVE.fromDay, days: 1, portion: "SECOND_HALF" }]);
    renderRouter("./app", { initialUrl: "/shop/asks?tab=leave" });
    await waitFor(() => expect(screen.getByTestId("leave-l1")).toBeTruthy());
    expect(within(screen.getByTestId("leave-l1")).getByText(/second half off$/)).toBeTruthy();
  });

  it("answers a day to put right, overtime and piece work", async () => {
    const FIX: AttendanceCorrection = {
      id: "c1",
      orgId: "o1",
      staffId: "s2",
      staffName: "Mohan",
      kind: "CORRECTION",
      day: addDays(TODAY, -1),
      inTime: "10:00",
      outTime: "20:00",
      reason: "Forgot to punch",
      status: "OPEN",
    };
    const OVERTIME = staffDay("s1", "Suresh", {
      date: addDays(TODAY, -1),
      status: "PRESENT",
      overtimeMinutes: 90,
      overtimeStatus: "PENDING",
      overtimeHeld: true,
      checkedOutAt: `${addDays(TODAY, -1)}T21:30:00`,
      outLocation: "NOT_SHARED",
    });
    const JOB: PieceEntry = {
      id: "j1",
      orgId: "o1",
      workDay: TODAY,
      status: "OPEN",
      split: "EQUAL",
      totalPaise: 15000,
      lines: [{ itemName: "Paint box", quantity: 50, amountPaise: 15000 }],
      shares: [{ staffId: "s2", name: "Mohan", sharePaise: 15000 }],
      createdByName: "Mohan",
      byStaff: true,
      createdByStaffId: "s2",
    };
    mockShop.alerts.mockResolvedValue({ total: 3, shops: [alertFor({ correctionsWaiting: 1, overtimeWaiting: 1, pieceWorkWaiting: 1 })] });
    mockShop.corrections.mockResolvedValue([FIX]);
    mockShop.overtime.mockResolvedValue([OVERTIME]);
    mockShop.pieceJobs.mockResolvedValue([JOB]);
    mockShop.answerCorrection.mockResolvedValue({ ...FIX, status: "APPROVED" });
    mockShop.answerOvertime.mockResolvedValue({ ...OVERTIME, overtimeStatus: "APPROVED" });
    mockShop.answerPieceJob.mockResolvedValue({ ...JOB, status: "APPROVED" });
    renderRouter("./app", { initialUrl: "/shop/asks?tab=attendance" });

    await waitFor(() => expect(screen.getByTestId("fix-c1")).toBeTruthy());
    expect(within(screen.getByTestId("fix-c1")).getByText("In 10:00 · Out 20:00")).toBeTruthy();
    fireEvent.press(screen.getByTestId("fix-approve-c1"));
    await waitFor(() => expect(mockShop.answerCorrection).toHaveBeenCalledWith("o1", "c1", { action: "APPROVE" }));
    await waitFor(() => expect(screen.queryByTestId("fix-c1")).toBeNull());

    // An hour and a half: OK an hour of it.
    const id = `s1:${addDays(TODAY, -1)}`;
    // Held because they went home without saying where.
    expect(screen.getByTestId(`overtime-held-${id}`)).toHaveTextContent(
      "Went home away from your places, so this waits for you. · Went home without location",
    );
    fireEvent.press(within(screen.getByTestId(`overtime-steps-${id}`)).getByLabelText("−30 min"));
    fireEvent.press(screen.getByTestId(`overtime-approve-${id}`));
    await waitFor(() => expect(mockShop.answerOvertime).toHaveBeenCalledWith("o1", "s1", addDays(TODAY, -1), { approve: true, minutes: 60 }));
    await waitFor(() => expect(screen.queryByTestId(`overtime-${id}`)).toBeNull());

    expect(screen.getByText("Approve · ₹150")).toBeTruthy();
    fireEvent.press(screen.getByTestId("piece-approve-j1"));
    await waitFor(() => expect(mockShop.answerPieceJob).toHaveBeenCalledWith("o1", "j1", { action: "APPROVE" }));
    // Everything answered: nothing is left waiting.
    await waitFor(() => expect(screen.getByText("Nothing to answer. Days to put right, overtime and piece work show here.")).toBeTruthy());
  });

  it("says when nothing has been asked", async () => {
    renderRouter("./app", { initialUrl: "/shop/asks" });
    await waitFor(() => expect(screen.getByText("No price questions. When staff ask about an item, it shows here.")).toBeTruthy());
  });
});

// ── Prices and Me ─────────────────────────────────────────────────────────────

describe("prices and Me", () => {
  beforeEach(() => signedIn());

  it("searches the shop's list, with the lowest price behind a tap", async () => {
    renderRouter("./app", { initialUrl: "/shop/prices" });
    await waitFor(() => expect(screen.getByTestId("price-item-i1")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("prices-search"), "apex 20");
    await waitFor(() => expect(screen.getByText("1 item")).toBeTruthy());
    expect(screen.queryByTestId("price-lowest-p2-shown")).toBeNull();
    fireEvent.press(screen.getByTestId("price-lowest-p2"));
    expect(within(screen.getByTestId("price-lowest-p2-shown")).getByText("₹7,800")).toBeTruthy();

    fireEvent.press(screen.getByTestId("prices-edit"));
    expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith("https://shop.huevistaa.com/price-list", expect.anything());
  });

  it("shows the account and the shop, and signs out after asking", async () => {
    renderRouter("./app", { initialUrl: "/shop/me" });
    await waitFor(() => expect(screen.getByTestId("me-person")).toBeTruthy());
    expect(screen.getByText("Ramesh Sharma")).toBeTruthy();
    await waitFor(() => expect(within(screen.getByTestId("me-shop-o1")).getByText("Sharma Paints")).toBeTruthy());

    fireEvent.press(screen.getByTestId("settings-sign-out"));
    await waitFor(() => expect(screen.getByText("Sign out of HueVistaa Partner?")).toBeTruthy());
    fireEvent.press(screen.getByTestId("sign-out-sheet-confirm"));
    await waitFor(() => expect(screen).toHavePathname("/welcome"));
    expect(mockAuth.logout).toHaveBeenCalled();
    expect(mockSecure["hvp.refresh"]).toBeUndefined();
  });
});
