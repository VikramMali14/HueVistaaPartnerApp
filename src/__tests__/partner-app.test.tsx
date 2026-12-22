/**
 * The partner app through its REAL route tree: a shop or a painter signs in (a shop on a new phone
 * confirms its emailed code; a number with no shop or painter behind it, somebody at a counter and
 * an admin are each turned away with where they belong), and a shop's owner works their day — what
 * needs them, the register, the staff's price questions and asks for leave, the price list, and
 * their account. Only the network, the phone's location and the secure store are faked.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";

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
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn(async () => ({})) }));
const mockBrowser = jest.requireMock("expo-web-browser") as { openBrowserAsync: jest.Mock };
jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(),
  requestForegroundPermissionsAsync: jest.fn(),
  hasServicesEnabledAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { High: 4 },
}));
const mockLocation = jest.requireMock("expo-location") as Record<
  "getForegroundPermissionsAsync" | "requestForegroundPermissionsAsync" | "hasServicesEnabledAsync" | "getCurrentPositionAsync",
  jest.Mock
>;

const mockAuth = {
  phoneStart: jest.fn(),
  phoneVerify: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  login: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  shopEmailCode: jest.fn<Promise<AuthResponse>, [Record<string, unknown>]>(),
  shopEmailCodeResend: jest.fn(),
  profile: jest.fn<Promise<UserProfile>, []>(),
  logout: jest.fn(async () => undefined),
};
jest.mock("@/api/endpoints/auth", () => ({ authApi: mockAuth }));

const mockShop = {
  myShops: jest.fn<Promise<Shop[]>, []>(),
  alerts: jest.fn<Promise<ShopAlerts>, []>(),
  register: jest.fn<Promise<RegisterDay>, [string, string?]>(),
  mark: jest.fn<Promise<StaffDay>, [string, string, string, string | null]>(),
  markMany: jest.fn<Promise<RegisterDay>, [string, string, Record<string, unknown>]>(),
  savePlace: jest.fn(),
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
  for (const name of ["getForegroundPermissionsAsync", "requestForegroundPermissionsAsync", "hasServicesEnabledAsync", "getCurrentPositionAsync"] as const) {
    mockLocation[name].mockReset();
  }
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

  it("opens nothing for a number with no shop or painter behind it, and offers the way to one", async () => {
    mockAuth.phoneVerify.mockResolvedValue({ shopSignupRequired: true, signupTicket: "ticket-1" });
    renderRouter("./app", { initialUrl: "/code?phone=%2B919811122233&resendAfter=30" });

    await waitFor(() => expect(screen.getByTestId("code-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("code-input"), "123456");
    await waitFor(() => expect(screen.getByTestId("code-no-account")).toBeTruthy());
    expect(mockSecure["hvp.refresh"]).toBeUndefined();

    fireEvent.press(screen.getByText("Start a free trial for your shop"));
    expect(mockBrowser.openBrowserAsync).toHaveBeenCalledWith("https://shop.huevistaa.com/trial", expect.anything());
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

  it("saves the shop's place from where the owner stands", async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    mockLocation.hasServicesEnabledAsync.mockResolvedValue(true);
    mockLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 26.45, longitude: 74.64, accuracy: 12 }, timestamp: 0 });
    mockShop.savePlace.mockResolvedValue([{ id: "pl1", name: "Shop", radiusMetres: 150 }]);
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-save")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(screen.getByTestId("place-sheet")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-save-confirm"));

    await waitFor(() => expect(mockShop.savePlace).toHaveBeenCalledWith("o1", { name: "Shop", latitude: 26.45, longitude: 74.64, accuracyMetres: 12 }));
    await waitFor(() => expect(screen.getByTestId("place-pl1")).toBeTruthy());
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

  it("saves a customer's site for chosen people, for a week, standing at it", async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    mockLocation.hasServicesEnabledAsync.mockResolvedValue(true);
    mockLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 26.47, longitude: 74.66, accuracy: 12 }, timestamp: 0 });
    const shopPlace = { id: "pl1", name: "Shop", radiusMetres: 150, kind: "PLACE" as const, staffIds: [] };
    mockShop.register.mockResolvedValue(
      registerDay([SURESH_IN, MOHAN], { features: ["PLACE_KINDS", "PLACE_PEOPLE"], places: [shopPlace] }),
    );
    const site = {
      id: "pl2",
      name: "Mehta house",
      radiusMetres: 150,
      kind: "SITE" as const,
      staffIds: ["s2"],
      startsOn: TODAY,
      endsOn: addDays(TODAY, 6),
      openToday: true,
    };
    mockShop.savePlace.mockResolvedValue([shopPlace, site]);
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-pl1-details")).toHaveTextContent("Shop or godown · Everybody"));
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(screen.getByTestId("place-sheet")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-name-site"));
    // A site needs a name of its own.
    fireEvent.press(screen.getByTestId("place-save-confirm"));
    await waitFor(() => expect(screen.getByTestId("place-error")).toHaveTextContent("Give it a name, like Mehta house or Vaishali Nagar."));
    expect(mockShop.savePlace).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByTestId("place-label"), "Mehta house");
    expect(screen.getByTestId("place-days-6").props.accessibilityState).toMatchObject({ checked: true });
    fireEvent.press(screen.getByTestId("place-who-s2"));
    fireEvent.press(screen.getByTestId("place-save-confirm"));

    await waitFor(() =>
      expect(mockShop.savePlace).toHaveBeenCalledWith("o1", {
        name: "Mehta house",
        latitude: 26.47,
        longitude: 74.66,
        accuracyMetres: 12,
        kind: "SITE",
        startsOn: TODAY,
        endsOn: addDays(TODAY, 6),
        staffIds: ["s2"],
      }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("place-pl2-details")).toHaveTextContent(
        `Customer's site · ${shortDay(TODAY)} – ${shortDay(addDays(TODAY, 6))} · Only Mohan`,
      ),
    );
  });

  it("saves an area round the owner, for everybody", async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue({ granted: true });
    mockLocation.hasServicesEnabledAsync.mockResolvedValue(true);
    mockLocation.getCurrentPositionAsync.mockResolvedValue({ coords: { latitude: 26.9, longitude: 75.74, accuracy: 180 }, timestamp: 0 });
    mockShop.register.mockResolvedValue(registerDay([SURESH_IN, MOHAN], { features: ["PLACE_KINDS", "PLACE_PEOPLE"] }));
    mockShop.savePlace.mockResolvedValue([{ id: "pl3", name: "Vaishali Nagar", radiusMetres: 5000, kind: "AREA", staffIds: [] }]);
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-save")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(screen.getByTestId("place-name-area")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-name-area"));
    fireEvent.changeText(screen.getByTestId("place-label"), "Vaishali Nagar");
    fireEvent.press(screen.getByTestId("place-radius-5000"));
    // Somebody ticked and unticked again: it is everybody's.
    fireEvent.press(screen.getByTestId("place-who-s1"));
    fireEvent.press(screen.getByTestId("place-who-s1"));
    fireEvent.press(screen.getByTestId("place-save-confirm"));

    await waitFor(() =>
      expect(mockShop.savePlace).toHaveBeenCalledWith("o1", {
        name: "Vaishali Nagar",
        latitude: 26.9,
        longitude: 75.74,
        accuracyMetres: 180,
        kind: "AREA",
        radiusMetres: 5000,
        staffIds: [],
      }),
    );
    await waitFor(() => expect(screen.getByTestId("place-pl3")).toHaveTextContent(/within 5 km/));
  });

  it("offers no sites, areas or phones marking by themselves where the register can't", async () => {
    renderRouter("./app", { initialUrl: "/shop/staff" });
    await waitFor(() => expect(screen.getByTestId("place-save")).toBeTruthy());
    expect(screen.queryByTestId("auto-marks")).toBeNull();
    expect(screen.queryByTestId("forgot-out")).toBeNull();
    expect(screen.queryByTestId("trends")).toBeNull();
    expect(mockShop.trends).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(screen.getByTestId("place-name-shop")).toBeTruthy());
    expect(screen.queryByTestId("place-name-site")).toBeNull();
    expect(screen.queryByTestId("place-name-area")).toBeNull();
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

  it("saves no place when the phone can't say where it is", async () => {
    mockLocation.getForegroundPermissionsAsync.mockResolvedValue({ granted: false });
    mockLocation.requestForegroundPermissionsAsync.mockResolvedValue({ granted: false });
    renderRouter("./app", { initialUrl: "/shop/staff" });

    await waitFor(() => expect(screen.getByTestId("place-save")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-save"));
    await waitFor(() => expect(screen.getByTestId("place-save-confirm")).toBeTruthy());
    fireEvent.press(screen.getByTestId("place-save-confirm"));

    await waitFor(() => expect(screen.getByTestId("place-error")).toBeTruthy());
    expect(mockShop.savePlace).not.toHaveBeenCalled();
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
