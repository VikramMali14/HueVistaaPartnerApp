/**
 * The painter's points, boards, vouchers and customers (P1–P11) through the partner app's REAL route
 * tree. Only the network, the secure store, the camera, the phone's files and the board reader's
 * WebView are faked — the reader itself is proved in Chromium (scripts/verify-board-reader.mjs) and
 * its conversation in board-reader-protocol.test.ts. Their own account — Me, the card, reviews,
 * deleting it — is in painter-me.test.tsx, and their work books in work-screens.test.tsx.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo, { useNetInfo, type NetInfoState } from "@react-native-community/netinfo";
import { router } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import { AppState, Keyboard, StyleSheet } from "react-native";

import * as WebBrowser from "expo-web-browser";

import { ApiError } from "@/api/errors";
import type { NearbyPlace, WorkAreas } from "@/api/endpoints/nearby";
import type { PainterProfile } from "@/api/endpoints/painter";
import type { PainterWallet, Redemption, Referral, RewardClaim, RewardItem, RewardScan } from "@/api/endpoints/rewards";
import { queryClient } from "@/api/query-client";
import type { UserProfile } from "@/api/types";
import * as env from "@/config/env";
import type { BoardReaderProps } from "@/features/painter/board-reader/protocol";
import { holdSharedBoard, takeSharedBoard } from "@/features/painter/shared-board";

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
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn(), openBrowserAsync: jest.fn(async () => ({})) }));

// The camera: its permission, and a view the test can hand a QR's text to. The permission
// is read on mount and again when the screen asks, as expo-camera's own hook does.
let mockPermission: { granted: boolean; canAskAgain: boolean } | null = { granted: true, canAskAgain: true };
const mockRequestPermission = jest.fn(async () => mockPermission);
jest.mock("expo-camera", () => {
  // jest.mock factories run before imports are set up, so they load their own.
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { useCallback, useState } = require("react");
  const { View } = require("react-native");
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    CameraView: (props: object) => <View {...props} />,
    useCameraPermissions: () => {
      const [permission, setPermission] = useState(mockPermission);
      const get = useCallback(async () => {
        setPermission(mockPermission);
        return mockPermission;
      }, []);
      return [permission, mockRequestPermission, get];
    },
  };
});

// The phone's files: the picker, and reading what it picked.
const mockPicker = { getDocumentAsync: jest.fn() };
jest.mock("expo-document-picker", () => mockPicker);
const mockReadFile = {
  statFile: jest.fn((_uri: string) => ({ name: "board.pdf", mime: "application/pdf", size: 70_000 as number | null })),
  readFileBase64: jest.fn(async (_uri: string) => "JVBERi0xLjQK"),
};
jest.mock("@/features/painter/read-file", () => ({
  get statFile() {
    return mockReadFile.statFile;
  },
  get readFileBase64() {
    return mockReadFile.readFileBase64;
  },
}));

// The board reader: the test plays the page, through the props the screen gives it.
const mockReader: { props: BoardReaderProps | null; mounts: number } = { props: null, mounts: 0 };
jest.mock("@/features/painter/board-reader/BoardReader", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { useEffect } = require("react");
  const { View } = require("react-native");
  /* eslint-enable @typescript-eslint/no-require-imports */
  return {
    BoardReader: function BoardReader(props: BoardReaderProps) {
      mockReader.props = props;
      useEffect(() => {
        mockReader.mounts += 1;
        return () => {
          mockReader.props = null;
        };
      }, []);
      return <View testID="board-reader" />;
    },
  };
});


const mockAuth = {
  profile: jest.fn<Promise<UserProfile>, []>(),
  logout: jest.fn(async () => undefined),
  login: jest.fn(),
};
jest.mock("@/api/endpoints/auth", () => ({ authApi: mockAuth }));
const mockRewards = {
  wallet: jest.fn<Promise<PainterWallet>, []>(),
  catalogue: jest.fn<Promise<RewardItem[]>, []>(),
  redemptions: jest.fn<Promise<Redemption[]>, []>(),
  redeem: jest.fn<Promise<Redemption>, [string, string]>(),
  scan: jest.fn<Promise<RewardScan>, [string]>(),
  claim: jest.fn(),
  referrals: jest.fn<Promise<Referral[]>, []>(),
  referral: jest.fn<Promise<Referral>, [string]>(),
  claimReferral: jest.fn(),
};
jest.mock("@/api/endpoints/rewards", () => ({
  get rewardsApi() {
    return mockRewards;
  },
}));
const mockPainter = {
  becomePainter: jest.fn<Promise<PainterProfile>, []>(),
  profile: jest.fn<Promise<PainterProfile>, []>(),
  updateProfile: jest.fn(),
  updateListing: jest.fn(),
};
jest.mock("@/api/endpoints/painter", () => ({
  get painterApi() {
    return mockPainter;
  },
}));
const mockNearby = { places: jest.fn(), workAreas: jest.fn(), where: jest.fn() };
jest.mock("@/api/endpoints/nearby", () => ({
  get nearbyApi() {
    return mockNearby;
  },
}));

// ── Fixtures ──────────────────────────────────────────────────────────────────

const TOKEN = "0VkTlzUw5CGJ-bTtxixeiS0nVfg";
const DAY = 86_400_000;
/** A server time (India's wall clock, no zone) this far from now. */
const ist = (fromNow: number) => new Date(Date.now() + fromNow + 5.5 * 3600_000).toISOString().slice(0, 19);

function signedInAs(role: "PAINTER" | "CUSTOMER") {
  mockSecure["hvp.access"] = "access-0";
  mockSecure["hvp.refresh"] = "refresh-0";
  mockAuth.profile.mockResolvedValue({ id: "u1", name: "Ravi Kumar", provider: "LOCAL", role, phoneNumber: "+919876543210" });
}

const wallet = (extra: Partial<PainterWallet> = {}): PainterWallet => ({
  balance: 1250,
  lifetimeEarned: 1500,
  canRedeem: true,
  validityDays: 365,
  expiryWarningDays: 10,
  nextExpiringPoints: 120,
  nextExpiryAt: ist(3 * DAY),
  pendingRedemptions: 1,
  lots: [
    { id: "l1", pointsRemaining: 120, expiresAt: ist(DAY) },
    { id: "l2", pointsRemaining: 1130, expiresAt: ist(200 * DAY) },
  ],
  recentActivity: [
    { id: "a1", points: 25, type: "PROJECT_QR_EARNED", label: "Board scanned", createdAt: ist(-DAY) },
    { id: "a2", points: -300, type: "SPENT_ON_PAINTER_REWARD", label: "Redeemed", createdAt: ist(-2 * DAY) },
  ],
  ...extra,
});
const reward = (code: string, extra: Partial<RewardItem> = {}): RewardItem => ({
  code,
  title: "₹500 cash voucher",
  description: "₹500 cash voucher, sent to your mobile by the HueVistaa team.",
  category: "VOUCHER",
  pointsCost: 500,
  stock: null,
  inStock: true,
  affordable: true,
  pointsShort: 0,
  ...extra,
});
/** One the points buy, one they don't yet, one out of stock — and a gift, which isn't on offer. */
const CATALOGUE: RewardItem[] = [
  reward("VOUCHER_2000", { title: "₹2,000 cash voucher", pointsCost: 1900, affordable: false, pointsShort: 650 }),
  reward("VOUCHER_500"),
  reward("VOUCHER_1000", { title: "₹1,000 cash voucher", pointsCost: 950, stock: 0, inStock: false, affordable: false }),
  reward("BRUSH", { title: "Brush set", description: "Three brushes for cutting in.", category: "TOOLS", pointsCost: 300, stock: 40 }),
];
const painter = (extra: Partial<PainterProfile> = {}): PainterProfile => ({
  userId: "u1",
  name: "Ravi Kumar",
  phone: "+919876543210",
  phoneVerified: true,
  pendingPhone: null,
  serviceAreas: ["Thane"],
  specialties: ["Textures"],
  yearsExperience: 12,
  dayRateInr: 1500,
  rating: 4.6,
  ratingCount: 18,
  jobsCompleted: 40,
  listedForCustomers: true,
  about: "",
  latitude: 19.07,
  longitude: 72.88,
  locationUpdatedAt: ist(-10 * DAY),
  // Certified for most of a year: only HueVistaa Certified painters are shown to customers.
  certified: true,
  certifiedUntil: ist(200 * DAY),
  ...extra,
});
/** The catalogue as the server serves it: where HueVistaa is open — Rajasthan, and its divisions. */
const WORK_AREAS: WorkAreas = {
  anywhere: "IN",
  states: [
    {
      code: "RJ",
      name: "Rajasthan",
      nameHi: "राजस्थान",
      divisions: ["Ajmer", "Bharatpur", "Bikaner", "Jaipur", "Jodhpur", "Kota", "Udaipur"].map((name) => ({
        code: `RJ-${name.toUpperCase()}`,
        name,
        nameHi: name,
        hint: name === "Ajmer" ? "Bhilwara, Nagaur, Tonk, Beawar" : null,
        hintHi: name === "Ajmer" ? "भीलवाड़ा, नागौर, टोंक, ब्यावर" : null,
      })),
    },
  ],
};
/** A painter based in Ajmer: their places start at Rajasthan. */
const inAjmer = (extra: Partial<PainterProfile> = {}) =>
  painter({ latitude: 26.45, longitude: 74.64, locationName: "Kaiser Ganj Ajmer, Ajmer, Rajasthan", locationState: "RJ", ...extra });
/** Saved by PIN code, as the server answers once one is: 307510, Shantivan, beside Abu Road. */
const byPin = (extra: Partial<PainterProfile> = {}) =>
  painter({
    latitude: 24.5408,
    longitude: 72.7927,
    pincode: "307510",
    locationCity: "Abu Road",
    locationName: "Abu Road, Sirohi, Rajasthan",
    locationPlace: "Sirohi, Rajasthan",
    locationState: "RJ",
    ...extra,
  });
const ABU_ROAD: NearbyPlace = { name: "307026", region: "Sirohi, Rajasthan", pincode: "307026", city: "Abu Road", latitude: 24.4833, longitude: 72.7531 };
const board = (extra: Partial<RewardScan> = {}): RewardScan => ({
  token: TOKEN,
  projectId: "p1",
  role: "PAINTER",
  points: 25,
  claimable: true,
  reason: null,
  retailerClaimed: true,
  painterClaimed: false,
  expiresAt: ist(300 * DAY),
  ...extra,
});
const voucher = (id: string, extra: Partial<Redemption> = {}): Redemption => ({
  id,
  itemCode: "VOUCHER_500",
  itemTitle: "₹500 cash voucher",
  category: "VOUCHER",
  pointsSpent: 500,
  voucherCode: "HV-AB12-CD34",
  status: "PENDING",
  requestedAt: ist(-DAY),
  ...extra,
});

/** A customer bought the Colour Combination Book with this painter's number. */
const referral = (extra: Partial<Referral> = {}): Referral => ({
  id: "f1",
  product: "SHADE_BOOK",
  referrerKind: "PAINTER",
  status: "CLAIMABLE",
  points: 50,
  buyerName: "Meena",
  soldAt: ist(-DAY),
  claimBy: ist(29 * DAY),
  claimedAt: null,
  claimUrl: `https://huevistaa.com/rf/${TOKEN}`,
  claimable: true,
  refusal: null,
  ...extra,
});

const offline = () => new ApiError("network", 0, "offline");

beforeEach(async () => {
  for (const key of Object.keys(mockSecure)) delete mockSecure[key];
  for (const group of [mockRewards, mockPainter, mockPicker, mockNearby]) {
    for (const fn of Object.values(group)) if (typeof fn === "function" && "mockReset" in fn) (fn as jest.Mock).mockReset();
  }
  mockNearby.workAreas.mockResolvedValue(WORK_AREAS);
  mockNearby.where.mockResolvedValue({ name: null, state: null, division: null });
  mockAuth.profile.mockReset();
  mockReadFile.statFile.mockClear();
  mockReadFile.readFileBase64.mockClear();
  mockReader.props = null;
  mockReader.mounts = 0;
  mockPermission = { granted: true, canAskAgain: true };
  mockRequestPermission.mockClear();
  takeSharedBoard();
  queryClient.clear();
  await AsyncStorage.clear();

  signedInAs("PAINTER");
  mockRewards.wallet.mockResolvedValue(wallet());
  mockRewards.catalogue.mockResolvedValue(CATALOGUE);
  mockRewards.redemptions.mockResolvedValue([]);
  mockRewards.scan.mockResolvedValue(board());
  mockRewards.referrals.mockResolvedValue([]);
  mockRewards.referral.mockResolvedValue(referral());
  mockPainter.profile.mockResolvedValue(painter());
});

/** Lets a query, a sheet's animation or a timer move on. */
const tick = (ms = 50) => act(async () => jest.advanceTimersByTime(ms));

/** The phone gets or loses its connection: what the pages are told, and what the app's own listener is. */
const connection = (on: boolean) => {
  const state = { type: on ? "cellular" : "none", isConnected: on, isInternetReachable: on, details: null } as unknown as NetInfoState;
  jest.mocked(useNetInfo).mockReturnValue(state);
  act(() => jest.mocked(NetInfo.addEventListener).mock.calls.forEach(([told]) => told(state)));
};

// ── No connection ─────────────────────────────────────────────────────────────

describe("No connection", () => {
  const reads = () => [mockRewards.wallet, mockRewards.catalogue, mockRewards.referrals, mockRewards.scan, mockPainter.profile];
  afterEach(() => connection(true));

  it("is said as soon as the app opens, not waited out; the page fills by itself once there is one", async () => {
    for (const read of reads()) read.mockRejectedValue(offline());
    connection(false);
    renderRouter("./app", { initialUrl: "/painter" });
    connection(false);
    await waitFor(() => expect(screen.getByText("No connection. Check your internet and try again.")).toBeTruthy());
    expect(screen.getByTestId("offline")).toHaveTextContent(/No internet right now/);
    expect(screen.queryByTestId("painter-wallet-loading")).toBeNull();
    // The way to the camera is still there.
    expect(screen.getByTestId("painter-scan")).toBeTruthy();

    mockRewards.wallet.mockResolvedValue(wallet());
    mockRewards.catalogue.mockResolvedValue(CATALOGUE);
    connection(true);
    await waitFor(() => expect(screen.getByLabelText("1,250")).toBeTruthy());
    expect(screen.queryByTestId("offline")).toBeNull();
  });

  it("leaves what a page had already loaded where it was", async () => {
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByLabelText("1,250")).toBeTruthy());
    for (const read of reads()) read.mockRejectedValue(offline());
    connection(false);
    await act(async () => queryClient.refetchQueries());
    expect(screen.getByLabelText("1,250")).toBeTruthy();
    expect(screen.queryByText("No connection. Check your internet and try again.")).toBeNull();
  });

  it("holds a board that was scanned without one, and reads it once there is", async () => {
    for (const read of reads()) read.mockRejectedValue(offline());
    connection(false);
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    connection(false);
    await waitFor(() => expect(screen.getByTestId("claim-read-failed")).toHaveTextContent(/No connection\. Check your internet and try again\./));
    mockRewards.scan.mockResolvedValue(board());
    connection(true);
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
  });
});

// ── A slow connection ─────────────────────────────────────────────────────────

describe("A slow connection", () => {
  it("is said once a page has waited a while with nothing to show, and only until it has something", async () => {
    let answer!: (w: PainterWallet) => void;
    mockRewards.wallet.mockReturnValue(new Promise<PainterWallet>((resolve) => (answer = resolve)));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-wallet-loading")).toBeTruthy());
    await tick(5_000);
    expect(screen.queryByTestId("slow")).toBeNull();
    await tick(2_000);
    expect(screen.getByTestId("slow")).toHaveTextContent(/Slow internet\. Still trying…/);

    await act(async () => answer(wallet()));
    await waitFor(() => expect(screen.getByLabelText("1,250")).toBeTruthy());
    expect(screen.queryByTestId("slow")).toBeNull();
  });

  it("isn't said on a page that has its figures and only looks for newer ones", async () => {
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByLabelText("1,250")).toBeTruthy());
    mockRewards.wallet.mockReturnValue(new Promise<PainterWallet>(() => {}));
    act(() => void queryClient.refetchQueries());
    await tick(10_000);
    expect(screen.queryByTestId("slow")).toBeNull();
  });

  it("is said on the button that was pressed, while it waits", async () => {
    let answer!: (c: RewardClaim) => void;
    mockRewards.claim.mockReturnValue(new Promise<RewardClaim>((resolve) => (answer = resolve)));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    fireEvent.press(screen.getByTestId("claim-go"));
    await tick(5_000);
    expect(screen.queryByText("Slow internet. Still trying…")).toBeNull();
    await tick(2_000);
    expect(within(screen.getByTestId("claim-go")).getByText("Slow internet. Still trying…")).toBeTruthy();

    await act(async () => answer({ projectId: "p1", role: "PAINTER", pointsAwarded: 100, balance: 1350, claimedAt: ist(0) }));
    await waitFor(() => expect(screen.getByText("Points added")).toBeTruthy());
    expect(screen.queryByText("Slow internet. Still trying…")).toBeNull();
  });

  it("is given one more try after an answer that never came in time, not two", async () => {
    mockRewards.wallet.mockRejectedValue(new ApiError("timeout", 0, "Request timed out"));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(mockRewards.wallet).toHaveBeenCalledTimes(1));
    for (let i = 0; i < 3; i++) await tick(10_000);
    await waitFor(() => expect(screen.getByText("That took too long. Try again.")).toBeTruthy());
    expect(mockRewards.wallet).toHaveBeenCalledTimes(2);
  });
});

// ── P1 · Home ─────────────────────────────────────────────────────────────────

describe("P1 · Home", () => {
  it("shows the balance, the batch about to lapse, and the voucher in reach", async () => {
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-balance")).toBeTruthy());
    expect(screen.getByLabelText("1,250")).toBeTruthy();
    expect(screen.getByTestId("painter-expiry")).toHaveTextContent(/120 points expire in 3 days\./);
    const next = await waitFor(() => screen.getByTestId("painter-next-reward"));
    expect(within(next).getByText("₹500 cash voucher")).toBeTruthy();
    expect(within(next).getByText("Ready")).toBeTruthy();
    expect(screen.getByText("Board scanned")).toBeTruthy();
    // A painter with boards behind them knows how it works.
    expect(screen.queryByText("How it works")).toBeNull();
    fireEvent.press(next);
    await waitFor(() => expect(screen).toHavePathname("/painter/reward/VOUCHER_500"));
  });

  it("shows a painter who hasn't scanned a board yet how it works, and the two ways in", async () => {
    mockRewards.wallet.mockResolvedValue(wallet({ balance: 0, lifetimeEarned: 0, nextExpiringPoints: 0, nextExpiryAt: null, pendingRedemptions: 0, lots: [], recentActivity: [] }));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByText("How it works")).toBeTruthy());
    expect(screen.getByText("Scan a finished board to start earning")).toBeTruthy();
    fireEvent.press(screen.getByTestId("painter-upload"));
    await waitFor(() => expect(screen).toHavePathname("/painter/upload-board"));
    act(() => router.back());
    await waitFor(() => expect(screen).toHavePathname("/painter"));
    fireEvent.press(screen.getByTestId("painter-scan"));
    await waitFor(() => expect(screen).toHavePathname("/painter/scan"));
  });

  // Nothing else tells a painter who wasn't there when the customer paid.
  it("shows the points a customer's purchase earned, only while they can be taken, and opens them", async () => {
    mockRewards.referrals.mockResolvedValue([
      referral(),
      referral({ id: "f2", product: "ROOM", status: "CLAIMED", claimable: false, claimUrl: null, points: 100 }),
      referral({ id: "f3", status: "EXPIRED", claimable: false, claimUrl: null, refusal: "This link has expired." }),
    ]);
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByText("Points waiting for you")).toBeTruthy());
    expect(screen.getByText("Take 50 points")).toBeTruthy();
    expect(screen.getByText(/^Meena bought the Colour Combination Book with your number\. Take them by /)).toBeTruthy();
    expect(screen.queryByTestId("referral-f2")).toBeNull();
    expect(screen.queryByTestId("referral-f3")).toBeNull();
    fireEvent.press(screen.getByTestId("referral-f1"));
    await waitFor(() => expect(screen).toHavePathname(`/painter/referral/${TOKEN}`));
  });

  it("nudges a hidden painter to be found nearby", async () => {
    mockPainter.profile.mockResolvedValue(painter({ listedForCustomers: false }));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-nudge")).toBeTruthy());
    fireEvent.press(screen.getByText("Set up"));
    await waitFor(() => expect(screen).toHavePathname("/painter/nearby"));
  });

  it("tells a painter who isn't certified that customers only see certified painters", async () => {
    mockPainter.profile.mockResolvedValue(painter({ certified: false, certifiedUntil: null }));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-certification")).toBeTruthy());
    expect(screen.getByText("Get HueVistaa Certified")).toBeTruthy();
    expect(screen.getByText("Only certified painters are shown to customers looking for a painter nearby.")).toBeTruthy();
  });

  it("asks for the renewal a month before the year ends, and not before", async () => {
    mockPainter.profile.mockResolvedValue(painter({ certifiedUntil: ist(12 * DAY) }));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-certification")).toBeTruthy());
    expect(screen.getByText("Renew HueVistaa Certified")).toBeTruthy();
  });

  it("says nothing about certification while a year has long to run", async () => {
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(screen.getByTestId("painter-balance")).toBeTruthy());
    await waitFor(() => expect(mockPainter.profile).toHaveBeenCalled());
    expect(screen.queryByTestId("painter-certification")).toBeNull();
  });

  it("says so when the points won't load", async () => {
    mockRewards.wallet.mockRejectedValue(new ApiError("http", 503, "busy"));
    renderRouter("./app", { initialUrl: "/painter" });
    await waitFor(() => expect(mockRewards.wallet).toHaveBeenCalled());
    // Past the query's own retries.
    for (let i = 0; i < 6; i++) await tick(10_000);
    await waitFor(() => expect(screen.getByText("Couldn't load your points.")).toBeTruthy());
    expect(screen.queryByTestId("painter-balance")).toBeNull();
  });
});

// ── P2 · Points ───────────────────────────────────────────────────────────────

describe("P2 · Points", () => {
  it("lists batches by date, rewards on their way and the latest movements", async () => {
    const rows = Array.from({ length: 20 }, (_, i) => ({ id: `m${i}`, points: i === 1 ? -300 : 25, type: i === 1 ? "SPENT_ON_PAINTER_REWARD" : "PROJECT_QR_EARNED", label: `Row ${i}`, createdAt: ist(-i * DAY) }));
    mockRewards.wallet.mockResolvedValue(wallet({ recentActivity: rows }));
    renderRouter("./app", { initialUrl: "/painter/points" });
    await waitFor(() => expect(screen.getByTestId("points-batches")).toBeTruthy());
    expect(screen.getByText("Tomorrow")).toBeTruthy();
    expect(screen.getByText("200 days")).toBeTruthy();
    expect(screen.getByText("Your latest 20 movements.")).toBeTruthy();
    expect(screen.getByText("−300")).toBeTruthy();
    fireEvent.press(screen.getByText("1 reward on its way"));
    await waitFor(() => expect(screen).toHavePathname("/painter/vouchers"));
  });

  // Google Play: an app with a rewards programme publishes its rules, and the rate, inside the app.
  it("has its rules in the app: what earns points, what they buy, and where the full terms are", async () => {
    renderRouter("./app", { initialUrl: "/painter/points" });
    await waitFor(() => expect(screen.getByTestId("points-rules-link")).toBeTruthy());
    fireEvent.press(screen.getByTestId("points-rules-link"));
    await waitFor(() => expect(screen).toHavePathname("/painter/points-rules"));
    expect(within(screen.getByTestId("rules-board")).getByLabelText("100 points")).toBeTruthy();
    await waitFor(() => expect(within(screen.getByTestId("rules-VOUCHER_500")).getByLabelText("500 points")).toBeTruthy());
    expect(within(screen.getByTestId("rules-VOUCHER_2000")).getByLabelText("1,900 points")).toBeTruthy();
    // What isn't on offer isn't promised.
    expect(screen.queryByText("Brush set")).toBeNull();
    expect(screen.getByText("Points last 365 days")).toBeTruthy();
    // Points a customer's purchase earns are paid with the purchase: nothing sends a painter to scan for them.
    expect(screen.getByText("Points for your number come by themselves")).toBeTruthy();
    expect(screen.queryByText(/customer's screen/)).toBeNull();
    expect(screen.getByText(/^They can't be bought, sold or given to someone else\./)).toBeTruthy();
    jest.mocked(WebBrowser.openBrowserAsync).mockClear();
    fireEvent.press(screen.getByTestId("rules-terms"));
    await waitFor(() => expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1));
    expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls[0]![0]).toMatch(/\/legal\/terms#painter-points$/);
  });
});

// ── P3 · Scan, P8 · Type the code ─────────────────────────────────────────────

describe("P3 · Scan", () => {
  it("asks for the camera first", async () => {
    mockPermission = { granted: false, canAskAgain: true };
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByTestId("scan-permission")).toBeTruthy());
    fireEvent.press(screen.getByTestId("scan-allow"));
    expect(mockRequestPermission).toHaveBeenCalled();
  });

  it("once the camera is refused, says how to turn it back on, and keeps the other ways in", async () => {
    mockPermission = { granted: false, canAskAgain: false };
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByText("The camera is off")).toBeTruthy());
    expect(screen.getByText("Open settings")).toBeTruthy();
    expect(screen.queryByTestId("scan-allow")).toBeNull();
    fireEvent.press(screen.getByTestId("scan-pdf"));
    await waitFor(() => expect(screen).toHavePathname("/painter/upload-board"));
  });

  it("turns the camera on once it's allowed in the phone's Settings", async () => {
    const appState = AppState.addEventListener as jest.Mock;
    const from = appState.mock.calls.length;
    mockPermission = { granted: false, canAskAgain: false };
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByText("The camera is off")).toBeTruthy());
    mockPermission = { granted: true, canAskAgain: true };
    await act(async () => {
      for (const [type, listener] of appState.mock.calls.slice(from)) if (type === "change") listener("active");
    });
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
  });

  // Tabs stay mounted: the scan tab reads the permission again each time it is shown.
  it("reads the permission again on coming back to the tab", async () => {
    mockPermission = { granted: false, canAskAgain: false };
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByText("The camera is off")).toBeTruthy());
    fireEvent.press(screen.getByTestId("scan-pdf"));
    await waitFor(() => expect(screen).toHavePathname("/painter/upload-board"));
    mockPermission = { granted: true, canAskAgain: true };
    act(() => router.back());
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
  });

  it("says so when the camera won't open, and tries it again on coming back", async () => {
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
    fireEvent(screen.getByTestId("camera"), "mountError", { message: "in use" });
    await waitFor(() => expect(screen.getByText(/^There's no camera here\./)).toBeTruthy());
    fireEvent.press(screen.getByTestId("scan-pdf"));
    await waitFor(() => expect(screen).toHavePathname("/painter/upload-board"));
    act(() => router.back());
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
  });

  it("turns away someone else's QR on the spot, and takes a board's to the claim", async () => {
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
    fireEvent(screen.getByTestId("camera"), "barcodeScanned", { data: "upi://pay?pa=shop@okbank" });
    expect(screen.getByTestId("scan-not-ours")).toBeTruthy();
    expect(mockRewards.scan).not.toHaveBeenCalled();
    fireEvent(screen.getByTestId("camera"), "barcodeScanned", { data: `https://app.huevista.org/r/${TOKEN}` });
    await waitFor(() => expect(screen).toHavePathname(`/painter/claim/${TOKEN}`));
  });

  it("takes the QR on a customer's screen to the points it holds", async () => {
    renderRouter("./app", { initialUrl: "/painter/scan" });
    await waitFor(() => expect(screen.getByTestId("camera")).toBeTruthy());
    fireEvent(screen.getByTestId("camera"), "barcodeScanned", { data: `https://huevistaa.com/rf/${TOKEN}` });
    await waitFor(() => expect(screen).toHavePathname(`/painter/referral/${TOKEN}`));
    expect(mockRewards.scan).not.toHaveBeenCalled();
  });

  it("takes a typed code or a pasted link, and refuses anything else", async () => {
    renderRouter("./app", { initialUrl: "/painter/type-code" });
    await waitFor(() => expect(screen.getByTestId("type-code-field")).toBeTruthy());
    const putAway = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    fireEvent.changeText(screen.getByTestId("type-code-field"), "https://example.com/menu");
    fireEvent.press(screen.getByTestId("type-code-check"));
    expect(screen.getByText(/That isn't one of our codes/)).toBeTruthy();
    expect(putAway).not.toHaveBeenCalled();
    fireEvent.changeText(screen.getByTestId("type-code-field"), ` app.huevista.org/r/${TOKEN} `);
    fireEvent.press(screen.getByTestId("type-code-check"));
    await waitFor(() => expect(screen).toHavePathname(`/painter/claim/${TOKEN}`));
    expect(putAway).toHaveBeenCalled();
    putAway.mockRestore();
  });
});

// ── P6 · Claim a board ────────────────────────────────────────────────────────

describe("P6 · Claim a board", () => {
  // HueVistaa (the homeowners' app) hands a painter here at a board's claim
  // (huevistaapartner://painter/claim/{token}). Signed out, the board waits through the sign-in.
  it("opens a board's claim after signing in, when its link arrived while signed out", async () => {
    for (const key of Object.keys(mockSecure)) delete mockSecure[key];
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen).toHavePathname("/welcome"));

    mockAuth.login.mockResolvedValue({ accessToken: "access-1", refreshToken: "refresh-1" });
    fireEvent.press(screen.getByTestId("welcome-email"));
    await waitFor(() => expect(screen.getByTestId("email-input")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("email-input"), "ravi@example.com");
    fireEvent.changeText(screen.getByTestId("password-input"), "secret123");
    fireEvent.press(screen.getByTestId("email-submit"));

    await waitFor(() => expect(screen).toHavePathname(`/painter/claim/${TOKEN}`));
    await waitFor(() => expect(screen.getByText("This board gives you 25 points")).toBeTruthy());
  });

  it("says what the board is worth, claims it and counts it in", async () => {
    mockRewards.claim.mockResolvedValue({ projectId: "p1", role: "PAINTER", pointsAwarded: 25, balance: 1275, claimedAt: ist(0) });
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByText("This board gives you 25 points")).toBeTruthy());
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    expect(mockRewards.claim).toHaveBeenCalledWith(TOKEN);
    expect(screen.getByLabelText("+25")).toBeTruthy();
    expect(screen.getByText("You now have 1,275 points.")).toBeTruthy();
    fireEvent.press(screen.getByTestId("claim-scan-another"));
    await waitFor(() => expect(screen).toHavePathname("/painter/scan"));
  });

  it("shows the points whole on a short phone: the splash over them gives way", async () => {
    mockRewards.claim.mockResolvedValue({ projectId: "p1", role: "PAINTER", pointsAwarded: 25, balance: 1275, claimedAt: ist(0) });
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    const layout = (height: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height } } });
    const splash = () => (StyleSheet.flatten(screen.getByTestId("splash", { includeHiddenElements: true }).props.style) as { height: number }).height;
    const full = splash();
    fireEvent(screen.getByTestId("landed-words"), "layout", layout(150));
    fireEvent(screen.getByTestId("landed-room"), "layout", layout(700));
    expect(splash()).toBe(full);
    fireEvent(screen.getByTestId("landed-room"), "layout", layout(310));
    expect(splash()).toBeLessThan(310 - 150);
    expect(splash()).toBeGreaterThan(60);
  });

  it("shows the points whole on the smallest phone too: the splash goes, then the voucher under them", async () => {
    mockRewards.claim.mockResolvedValue({ projectId: "p1", role: "PAINTER", pointsAwarded: 25, balance: 1275, claimedAt: ist(0) });
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-next-reward")).toBeTruthy());
    const measured = (id: string, height: number) => fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 320, height } } });
    const splash = () => screen.queryByTestId("splash", { includeHiddenElements: true });
    // A screen 320 wide: room for the words, and none for a splash.
    measured("landed-room", 206);
    measured("landed-words", 147);
    expect(splash()).toBeNull();
    expect(screen.getByTestId("claim-next-reward")).toBeTruthy();
    // The same phone with the largest text: the words need the voucher's room.
    measured("landed-words", 190);
    expect(screen.queryByTestId("claim-next-reward")).toBeNull();
    // Which leaves room for a splash again. The voucher stays away, or the two would take turns for ever.
    measured("landed-room", 344);
    expect(splash()).toBeTruthy();
    expect(screen.queryByTestId("claim-next-reward")).toBeNull();
    expect(screen.getByTestId("claim-scan-another")).toBeTruthy();
  });

  it("says in the server's words why a board can't be claimed", async () => {
    mockRewards.scan.mockResolvedValue(board({ claimable: false, painterClaimed: true, reason: "This board has already paid a painter." }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByText("No points on this board")).toBeTruthy());
    expect(screen.getByTestId("claim-reason")).toHaveTextContent("This board has already paid a painter.");
    expect(screen.queryByTestId("claim-go")).toBeNull();
  });

  it("says it in Hindi to somebody reading Hindi, though the server writes in English", async () => {
    await AsyncStorage.setItem("hv.language", "hi");
    mockRewards.scan.mockResolvedValue(board({ claimable: false, retailerClaimed: false, reason: "This room wasn't bought, so its board carries no points." }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-reason")).toHaveTextContent("यह कमरा ख़रीदा नहीं गया था, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।"));
  });

  // No answer is not no: the points are looked at before anything is said.
  it("after a lost answer, finds the points landed and says so", async () => {
    mockRewards.claim.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    const paid = wallet({ balance: 1275, recentActivity: [{ id: "new", points: 25, type: "PROJECT_QR_EARNED", label: "Board", createdAt: ist(0) }, ...wallet().recentActivity] });
    mockRewards.wallet.mockResolvedValue(paid);
    mockRewards.scan.mockResolvedValue(board({ claimable: false, painterClaimed: true, reason: "Claimed by you." }));
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    expect(screen.getByText("You now have 1,275 points.")).toBeTruthy();
  });

  // Another board's 25 points, a minute ago, look just like this one's in the statement.
  it("after a lost answer, doesn't take another board's points for this one's", async () => {
    mockRewards.claim.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    mockRewards.wallet.mockResolvedValue(wallet({ recentActivity: [{ id: "other", points: 25, type: "PROJECT_QR_EARNED", label: "Another board", createdAt: ist(-60_000) }] }));
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-error")).toHaveTextContent(/this board hasn't paid you/));
    expect(screen.queryByTestId("claim-landed")).toBeNull();
  });

  it("after a lost answer with nothing landed, says the board hasn't paid", async () => {
    mockRewards.claim.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-error")).toHaveTextContent(/this board hasn't paid you\. Try again\./));
    expect(screen.queryByTestId("claim-landed")).toBeNull();
  });

  it("after a refusal, reads the board again and shows how it stands now", async () => {
    mockRewards.claim.mockRejectedValue(new ApiError("http", 409, "Someone has just claimed this board."));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    mockRewards.scan.mockResolvedValue(board({ claimable: false, painterClaimed: true, reason: "This board has already paid a painter." }));
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByText("No points on this board")).toBeTruthy());
    expect(screen.getByTestId("claim-reason")).toHaveTextContent("This board has already paid a painter.");
    // Said once, by the board — not again in a banner.
    expect(screen.queryByTestId("claim-error")).toBeNull();
  });

  // A board pays once: whoever scanned it first is named, and nothing is offered.
  it("names the shop that scanned the board first, and who at its counter", async () => {
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      retailerClaimed: true,
      points: 100,
      reason: "Already scanned by Ramesh Kumar at Sharma Paints on 18 Nov 2026.",
      claimedBy: { role: "RETAILER", name: "Sharma Paints", person: "Ramesh Kumar", points: 100, claimedAt: ist(-DAY), yours: false },
    }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByText("No points on this board")).toBeTruthy());
    expect(screen.getByTestId("claim-reason")).toHaveTextContent(
      /^Ramesh Kumar, Sharma Paints \(shop\) scanned this board first, on .+, so its 100 points went to them\./,
    );
    expect(screen.getByText("Scanned by")).toBeTruthy();
    expect(screen.getByText("Ramesh Kumar, Sharma Paints (shop)")).toBeTruthy();
    expect(screen.queryByTestId("claim-go")).toBeNull();
  });

  it("tells the painter when the board was theirs", async () => {
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      painterClaimed: true,
      retailerClaimed: false,
      claimedBy: { role: "PAINTER", name: "Suresh Verma", person: null, points: 100, claimedAt: ist(-DAY), yours: true },
    }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-reason")).toHaveTextContent(/^You scanned this board on .+ and got its 100 points\.$/));
    expect(screen.getByText("You")).toBeTruthy();
  });

  // A room bought with a certified painter's number paid that painter as the customer paid: its
  // board says whose the points are, not that somebody scanned it, and offers nothing.
  it.each([
    [false, /^Suresh Verma \(painter\) already has this board's 100 points\. They were added to their account on .+, when the room was bought\. A board gives its points only once\.$/],
    [true, /^You already have this board's 100 points\. They were added to your account on .+, when the room was bought with your number\.$/],
  ])("says who got the points when the room was bought with a painter's number (theirs: %s)", async (yours, words) => {
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      painterClaimed: true,
      retailerClaimed: false,
      paidAtSale: true,
      reason: "The server's own English sentence.",
      claimedBy: { role: "PAINTER", name: "Suresh Verma", person: null, points: 100, claimedAt: ist(-DAY), yours },
    }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-reason")).toHaveTextContent(words));
    expect(screen.queryByTestId("claim-go")).toBeNull();
    // Nobody scanned it, and scanning sooner would have changed nothing.
    expect(screen.getByText("Points went to")).toBeTruthy();
    expect(screen.getByText(yours ? "You" : "Suresh Verma (painter)")).toBeTruthy();
    expect(screen.queryByText("Scanned by")).toBeNull();
    expect(screen.queryByText(/^Next time, scan the board/)).toBeNull();
    expect(Boolean(screen.queryByText(/^If you're HueVistaa Certified, give customers your number\./))).toBe(!yours);
  });

  it("names nobody once that room's money went back: the server says why", async () => {
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      painterClaimed: false,
      retailerClaimed: false,
      paidAtSale: true,
      claimedBy: null,
      reason: "This room's payment was refunded, so its board carries no points.",
    }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-reason")).toHaveTextContent("This room's payment was refunded, so its board carries no points."));
    expect(screen.queryByText("Points went to")).toBeNull();
    expect(screen.queryByText("Scanned by")).toBeNull();
    expect(screen.queryByTestId("claim-go")).toBeNull();
  });

  it("says nobody has scanned a free board yet", async () => {
    mockRewards.scan.mockResolvedValue(board({ retailerClaimed: false }));
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    expect(screen.getByText("Nobody yet")).toBeTruthy();
  });

  it("after a lost answer, never takes the shop's claim for this painter's", async () => {
    mockRewards.claim.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    // Another board's 25 points, just now — and this board taken by the shop.
    mockRewards.wallet.mockResolvedValue(wallet({ recentActivity: [{ id: "other", points: 25, type: "PROJECT_QR_EARNED", label: "Another board", createdAt: ist(0) }] }));
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      claimedBy: { role: "RETAILER", name: "Sharma Paints", person: null, points: 25, claimedAt: ist(0), yours: false },
    }));
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-reason")).toHaveTextContent(/^Sharma Paints \(shop\) scanned this board first/));
    expect(screen.queryByTestId("claim-landed")).toBeNull();
  });

  it("after a lost answer, counts it landed when the board names this painter", async () => {
    mockRewards.claim.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: `/painter/claim/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("claim-go")).toBeTruthy());
    mockRewards.wallet.mockResolvedValue(wallet({ balance: 1275 }));
    mockRewards.scan.mockResolvedValue(board({
      claimable: false,
      painterClaimed: true,
      claimedBy: { role: "PAINTER", name: "Suresh Verma", person: null, points: 25, claimedAt: ist(0), yours: true },
    }));
    fireEvent.press(screen.getByTestId("claim-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    expect(screen.getByText("You now have 1,275 points.")).toBeTruthy();
  });

  it("refuses a link that carries none of our codes without asking the server", async () => {
    renderRouter("./app", { initialUrl: "/painter/claim/nope" });
    await waitFor(() => expect(screen.getByText("That link doesn't carry one of our codes.")).toBeTruthy());
    expect(mockRewards.scan).not.toHaveBeenCalled();
  });
});

// ── Referral points ───────────────────────────────────────────────────────────

describe("Referral points", () => {
  const open = async () => {
    renderRouter("./app", { initialUrl: `/painter/referral/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("referral-go")).toBeTruthy());
  };

  it("says who bought and what it pays, and takes it", async () => {
    mockRewards.claimReferral.mockResolvedValue({ referralId: "f1", pointsAwarded: 50, balance: 1300, claimedAt: ist(0) });
    await open();
    expect(screen.getByText("You earned 50 points")).toBeTruthy();
    expect(screen.getByTestId("referral-line")).toHaveTextContent("Meena bought the Colour Combination Book with your number.");
    fireEvent.press(screen.getByTestId("referral-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    expect(mockRewards.claimReferral).toHaveBeenCalledWith(TOKEN);
    expect(screen.getByLabelText("+50")).toBeTruthy();
    expect(screen.getByText("You now have 1,300 points.")).toBeTruthy();
  });

  it("after a lost answer, reads the referral: one that is now taken landed", async () => {
    mockRewards.claimReferral.mockRejectedValue(offline());
    await open();
    mockRewards.referral.mockResolvedValue(referral({ status: "CLAIMED", claimable: false, claimUrl: null, claimedAt: ist(0), refusal: "You have already taken these points." }));
    mockRewards.wallet.mockResolvedValue(wallet({ balance: 1300 }));
    fireEvent.press(screen.getByTestId("referral-go"));
    await waitFor(() => expect(screen.getByTestId("claim-landed")).toBeTruthy());
    expect(screen.getByText("You now have 1,300 points.")).toBeTruthy();
    expect(mockRewards.claimReferral).toHaveBeenCalledTimes(1);
  });

  it("after a lost answer with nothing landed, says so and can be asked again", async () => {
    mockRewards.claimReferral.mockRejectedValue(offline());
    await open();
    fireEvent.press(screen.getByTestId("referral-go"));
    await waitFor(() => expect(screen.getByTestId("referral-error")).toHaveTextContent(/you don't have these points yet\. Try again\./));
    expect(screen.queryByTestId("claim-landed")).toBeNull();
    expect(screen.getByTestId("referral-go")).toBeTruthy();
  });

  it.each([
    ["somebody else's", { claimUrl: null, buyerName: null, refusal: "This link is for the painter whose number the customer used. Sign in with that painter account to take the points." }, /^This code is for someone else/],
    ["one already taken", { status: "CLAIMED", claimUrl: null, refusal: "You have already taken these points." }, /^You've already taken these points\.$/],
    ["a refunded one", { status: "CANCELLED", claimUrl: null, refusal: "This purchase was refunded, so it no longer earns points." }, /^The customer got their money back/],
    ["one whose time is up", { status: "EXPIRED", claimUrl: null, refusal: "This link has expired." }, /^These points had to be taken by .+\. They can't be taken now\.$/],
    ["one whose painter is no longer certified", { refusal: "Only HueVistaa Certified painters earn referral points." }, /^Only HueVistaa Certified painters can take these points\./],
    ["one refused for a reason it doesn't know", { status: "PAUSED", claimUrl: null, refusal: "Referral points are paused today." }, /^Referral points are paused today\.$/],
  ])("offers nothing on %s, and says why", async (_, extra, why) => {
    mockRewards.referral.mockResolvedValue(referral({ claimable: false, ...extra }));
    renderRouter("./app", { initialUrl: `/painter/referral/${TOKEN}` });
    await waitFor(() => expect(screen.getByTestId("referral-reason")).toHaveTextContent(why));
    expect(screen.getByText("No points to take here")).toBeTruthy();
    expect(screen.queryByTestId("referral-go")).toBeNull();
  });

  it("refuses a link that carries none of our codes without asking the server", async () => {
    renderRouter("./app", { initialUrl: "/painter/referral/nope" });
    await waitFor(() => expect(screen.getByText("That link doesn't carry one of our codes.")).toBeTruthy());
    expect(mockRewards.referral).not.toHaveBeenCalled();
  });
});

// ── P7 · Board came as a PDF ──────────────────────────────────────────────────

describe("P7 · Board came as a PDF", () => {
  const picked = (extra: object = {}) =>
    mockPicker.getDocumentAsync.mockResolvedValue({ canceled: false, assets: [{ uri: "file:///cache/Sharma board.pdf", name: "Sharma board.pdf", mimeType: "application/pdf", size: 70_000, ...extra }] });

  it("reads a picked PDF on the phone, last page first, and goes on to the claim", async () => {
    picked();
    renderRouter("./app", { initialUrl: "/painter/upload-board" });
    await waitFor(() => expect(screen.getByTestId("upload-choose")).toBeTruthy());
    fireEvent.press(screen.getByTestId("upload-choose"));
    await waitFor(() => expect(mockReader.props).not.toBeNull());
    expect(mockReader.props!.job).toEqual({ base64: "JVBERi0xLjQK", kind: "pdf", mime: "application/pdf" });
    expect(screen.getByText("Sharma board.pdf")).toBeTruthy();
    await act(async () => mockReader.props!.onProgress({ page: 4, pages: 4 }));
    expect(screen.getByText("Reading the board… Page 4 of 4")).toBeTruthy();
    await act(async () => mockReader.props!.onDone({ kind: "found", token: TOKEN }));
    await waitFor(() => expect(screen).toHavePathname(`/painter/claim/${TOKEN}`));
  });

  it("says when there's no board code in it, and offers the other ways", async () => {
    picked();
    renderRouter("./app", { initialUrl: "/painter/upload-board" });
    await waitFor(() => expect(screen.getByTestId("upload-choose")).toBeTruthy());
    fireEvent.press(screen.getByTestId("upload-choose"));
    await waitFor(() => expect(mockReader.props).not.toBeNull());
    await act(async () => mockReader.props!.onDone({ kind: "none" }));
    expect(screen.getByText(/We couldn't find a board code in Sharma board.pdf\./)).toBeTruthy();
    expect(screen.getByTestId("upload-another")).toBeTruthy();
    expect(screen.getByText("Type the code")).toBeTruthy();
    expect(screen.queryByTestId("board-reader")).toBeNull();
  });

  it("refuses a file over 25 MB before reading a byte of it", async () => {
    picked({ size: 30 * 1024 * 1024 });
    renderRouter("./app", { initialUrl: "/painter/upload-board" });
    await waitFor(() => expect(screen.getByTestId("upload-choose")).toBeTruthy());
    fireEvent.press(screen.getByTestId("upload-choose"));
    await waitFor(() => expect(screen.getByTestId("upload-problem")).toHaveTextContent(/over 25 MB/));
    expect(mockReadFile.readFileBase64).not.toHaveBeenCalled();
  });

  it("says a password-protected PDF needs unlocking", async () => {
    picked();
    renderRouter("./app", { initialUrl: "/painter/upload-board" });
    await waitFor(() => expect(screen.getByTestId("upload-choose")).toBeTruthy());
    fireEvent.press(screen.getByTestId("upload-choose"));
    await waitFor(() => expect(mockReader.props).not.toBeNull());
    await act(async () => mockReader.props!.onDone({ kind: "error", code: "locked" }));
    expect(screen.getByTestId("upload-problem")).toHaveTextContent(/password-protected/);
  });

  it("stops reading when asked, and a late answer changes nothing", async () => {
    picked();
    renderRouter("./app", { initialUrl: "/painter/upload-board" });
    await waitFor(() => expect(screen.getByTestId("upload-choose")).toBeTruthy());
    fireEvent.press(screen.getByTestId("upload-choose"));
    await waitFor(() => expect(mockReader.props).not.toBeNull());
    const late = mockReader.props!.onDone;
    fireEvent.press(screen.getByTestId("upload-stop"));
    expect(screen.queryByTestId("board-reader")).toBeNull();
    await act(async () => late({ kind: "found", token: TOKEN }));
    expect(screen).toHavePathname("/painter/upload-board");
    expect(screen.getByTestId("upload-choose")).toBeTruthy();
  });

  it("reads a PDF another app opened us with, straight away", async () => {
    const to = holdSharedBoard("content://com.whatsapp.provider.media/item/42");
    mockReadFile.statFile.mockReturnValue({ name: "Board from Sharma.pdf", mime: "application/pdf", size: 70_000 });
    renderRouter("./app", { initialUrl: to });
    await waitFor(() => expect(mockReader.props).not.toBeNull());
    expect(mockReadFile.readFileBase64).toHaveBeenCalledWith("content://com.whatsapp.provider.media/item/42");
    expect(screen.getByText("Opened from another app")).toBeTruthy();
    expect(screen.getByText("Board from Sharma.pdf")).toBeTruthy();
    expect(mockPicker.getDocumentAsync).not.toHaveBeenCalled();
  });
});

// ── P4 · Rewards, P9 · Reward, P10/P11 · Vouchers ─────────────────────────────

describe("P4 · Rewards", () => {
  it("prices each voucher against the balance, the cheapest first", async () => {
    renderRouter("./app", { initialUrl: "/painter/rewards" });
    await waitFor(() => expect(screen.getByTestId("reward-VOUCHER_500")).toBeTruthy());
    expect(screen.getAllByTestId(/^reward-VOUCHER_/).map((ticket) => ticket.props.testID)).toEqual(["reward-VOUCHER_500", "reward-VOUCHER_1000", "reward-VOUCHER_2000"]);
    expect(within(screen.getByTestId("reward-VOUCHER_500")).getByText("Ready")).toBeTruthy();
    expect(within(screen.getByTestId("reward-VOUCHER_1000")).getByText("Out of stock")).toBeTruthy();
    expect(within(screen.getByTestId("reward-VOUCHER_2000")).getByText("650 points to go")).toBeTruthy();
    fireEvent.press(screen.getByTestId("reward-VOUCHER_2000"));
    await waitFor(() => expect(screen).toHavePathname("/painter/reward/VOUCHER_2000"));
  });

  /** The catalogue holds gifts, and the painter website offers none of them yet: nor does the app. */
  it("says the gifts are coming, and offers none", async () => {
    renderRouter("./app", { initialUrl: "/painter/rewards" });
    await waitFor(() => expect(screen.getByTestId("reward-VOUCHER_500")).toBeTruthy());
    expect(screen.queryByTestId("reward-BRUSH")).toBeNull();
    expect(screen.queryByText("Brush set")).toBeNull();
    expect(screen.getByText("Gifts are coming soon")).toBeTruthy();
  });

  it("asks for a mobile number before anything is redeemed", async () => {
    mockPainter.profile.mockResolvedValue(painter({ phone: null, phoneVerified: false }));
    renderRouter("./app", { initialUrl: "/painter/rewards" });
    await waitFor(() => expect(screen.getByTestId("rewards-no-phone")).toBeTruthy());
  });
});

describe("P9 · Reward", () => {
  const confirm = () => fireEvent.press(screen.getByTestId("redeem-sheet-confirm"));

  it("redeems after a confirm that says who will call, and opens the voucher", async () => {
    mockRewards.redeem.mockResolvedValue(voucher("r1"));
    renderRouter("./app", { initialUrl: "/painter/reward/VOUCHER_500" });
    await waitFor(() => expect(screen.getByTestId("reward-redeem")).not.toBeDisabled());
    fireEvent.press(screen.getByTestId("reward-redeem"));
    await waitFor(() => expect(screen.getByText("We'll call +91 98765 43210 to arrange delivery.")).toBeTruthy());
    expect(screen.getByText(/500 points come off your balance now\./)).toBeTruthy();
    confirm();
    await waitFor(() => expect(screen).toHavePathname("/painter/voucher/r1"));
    expect(mockRewards.redeem).toHaveBeenCalledWith("VOUCHER_500", expect.any(String));
    await waitFor(() => expect(screen.getByText("HV-AB12-CD34")).toBeTruthy());
    // Said over the title, and ticked off as the first of the three steps.
    expect(screen.getAllByText("Redeemed")).toHaveLength(2);
    expect(screen.getByTestId("voucher-next")).toHaveTextContent(/call you on \+91 98765 43210/);
  });

  // The same key twice: the server hands back the redemption it made, never a second one.
  it("tries a lost answer again with the same key", async () => {
    mockRewards.redeem.mockRejectedValueOnce(offline()).mockResolvedValueOnce(voucher("r1"));
    renderRouter("./app", { initialUrl: "/painter/reward/VOUCHER_500" });
    await waitFor(() => expect(screen.getByTestId("reward-redeem")).not.toBeDisabled());
    fireEvent.press(screen.getByTestId("reward-redeem"));
    await waitFor(() => expect(screen.getByTestId("redeem-sheet-confirm")).toBeTruthy());
    confirm();
    await waitFor(() => expect(screen.getByText("We couldn't hear back. Press Redeem again — it won't be spent twice.")).toBeTruthy());
    confirm();
    await waitFor(() => expect(screen).toHavePathname("/painter/voucher/r1"));
    const keysSent = mockRewards.redeem.mock.calls.map((call) => call[1]);
    expect(keysSent).toHaveLength(2);
    expect(keysSent[1]).toBe(keysSent[0]);
  });

  it("can't be pressed short of points, and says how many more", async () => {
    renderRouter("./app", { initialUrl: "/painter/reward/VOUCHER_2000" });
    await waitFor(() => expect(screen.getByTestId("reward-redeem")).toHaveTextContent("650 points to go"));
    expect(screen.getByTestId("reward-redeem")).toBeDisabled();
  });

  it("offers no gift, whatever link leads to it", async () => {
    renderRouter("./app", { initialUrl: "/painter/reward/BRUSH" });
    await waitFor(() => expect(screen.getByText("This voucher isn't on offer any more.")).toBeTruthy());
    expect(screen.queryByTestId("reward-redeem")).toBeNull();
  });
});

describe("P10 · P11 · Vouchers", () => {
  it("puts what's on its way first, and says why a refund happened", async () => {
    mockRewards.redemptions.mockResolvedValue([
      voucher("r2", { itemTitle: "Safety gloves", status: "REJECTED", rejectionReason: "Out of stock at the depot", voucherCode: "HV-ZZ99-YY88", pointsSpent: 150 }),
      voucher("r1"),
    ]);
    renderRouter("./app", { initialUrl: "/painter/vouchers" });
    await waitFor(() => expect(screen.getByText("On their way")).toBeTruthy());
    expect(screen.getByText(/^Refunded · \d+ \w+ \d{4}\s150 points went back on your balance\.\sOut of stock at the depot$/)).toBeTruthy();
    fireEvent.press(screen.getByTestId("voucher-r1"));
    await waitFor(() => expect(screen).toHavePathname("/painter/voucher/r1"));
    expect(screen.getByText("On its way")).toBeTruthy();
  });

  it("says so when a voucher isn't on this account", async () => {
    mockRewards.redemptions.mockResolvedValue([voucher("r1")]);
    renderRouter("./app", { initialUrl: "/painter/voucher/someone-elses" });
    await waitFor(() => expect(screen.getByText("This voucher isn't on your account.")).toBeTruthy());
  });
});

// ── P5 · Nearby ───────────────────────────────────────────────────────────────

describe("P5 · Customers near you", () => {
  /**
   * Where the painter works is one question: the PIN code. Nothing asks the phone where it is, so
   * location can stay off; there is no map and there are no divisions.
   */
  it("needs a PIN code before being shown, names its town as it is typed, and saves it", async () => {
    mockPainter.profile.mockResolvedValue(painter({ listedForCustomers: false, latitude: null, longitude: null, locationUpdatedAt: null }));
    mockPainter.updateListing.mockImplementation(async (body) => byPin({ ...body, pincode: body.pincode ?? null }));
    mockNearby.places.mockResolvedValue([ABU_ROAD]);
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-switch")).toBeTruthy());
    expect(screen.getByText("Customers can't see you")).toBeTruthy();
    expect(screen.getByText("First, do what's marked below.")).toBeTruthy();
    expect(screen.getByTestId("nearby-switch")).toBeDisabled();
    expect(screen.getByTestId("nearby-location-status")).toHaveTextContent("Type its 6 digits. No map is needed.");
    await waitFor(() => expect(screen.getByTestId("nearby-only-in")).toHaveTextContent("HueVistaa is only in Rajasthan for now, so it must be a PIN code there."));
    // Nothing to save, so nothing says Save.
    expect(screen.queryByTestId("nearby-save")).toBeNull();
    expect(screen.queryByTestId("pin-map")).toBeNull();
    expect(screen.queryByTestId("nearby-areas")).toBeNull();
    expect(screen.queryByText(/division/i)).toBeNull();

    // Four digits are not a PIN code: nothing is looked up.
    fireEvent.changeText(screen.getByTestId("nearby-pincode"), "3070");
    expect(screen.getByTestId("nearby-location-status")).toHaveTextContent("A PIN code has 6 digits.");
    expect(mockNearby.places).not.toHaveBeenCalled();

    await act(async () => fireEvent.changeText(screen.getByTestId("nearby-pincode"), "307026"));
    expect(mockNearby.places).toHaveBeenCalledWith("307026");
    await waitFor(() => expect(screen.getByTestId("nearby-location-status")).toHaveTextContent("Abu Road, Sirohi, Rajasthan"));
    expect(screen.getByTestId("nearby-pending-save")).toHaveTextContent("Is this your area?");
    // On the card before it is saved.
    expect(within(screen.getByTestId("nearby-preview")).getByText("Abu Road, Sirohi, Rajasthan · 307026")).toBeTruthy();

    fireEvent.press(screen.getByTestId("nearby-save"));
    await waitFor(() => expect(mockPainter.updateListing).toHaveBeenCalledWith({ listedForCustomers: false, pincode: "307026" }));
    await waitFor(() => expect(screen.getByText("PIN code saved.")).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId("nearby-switch")).not.toBeDisabled());
    expect(screen.queryByText(/GPS/)).toBeNull();
  });

  /** One switch, saved the moment it is moved. */
  it("shows the painter to customers with one press of the switch, and hides them again", async () => {
    mockPainter.profile.mockResolvedValue(byPin({ listedForCustomers: false }));
    mockPainter.updateListing.mockImplementation(async (body) => byPin(body));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByText("Customers can't see you")).toBeTruthy());

    fireEvent(screen.getByTestId("nearby-switch"), "valueChange", true);
    await waitFor(() => expect(mockPainter.updateListing).toHaveBeenLastCalledWith({ listedForCustomers: true }));
    await waitFor(() => expect(screen.getByText("Customers near you can see you now.")).toBeTruthy());
    // Straight on, not back to where it was for a moment first.
    expect(screen.getByText("Customers can see you")).toBeTruthy();
    expect(screen.getByTestId("nearby-switch").props.value).toBe(true);

    fireEvent(screen.getByTestId("nearby-switch"), "valueChange", false);
    await waitFor(() => expect(mockPainter.updateListing).toHaveBeenLastCalledWith({ listedForCustomers: false }));
    await waitFor(() => expect(screen.getByText("Customers can't see you")).toBeTruthy());
  });

  it("puts the switch back, and says why, when it couldn't be saved", async () => {
    mockPainter.profile.mockResolvedValue(byPin({ listedForCustomers: false }));
    mockPainter.updateListing.mockRejectedValue(new ApiError("http", 400, "Confirm your mobile number first."));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-switch")).toBeTruthy());
    fireEvent(screen.getByTestId("nearby-switch"), "valueChange", true);
    await waitFor(() => expect(screen.getByTestId("nearby-error")).toHaveTextContent(/Confirm your mobile number first\./));
    expect(screen.getByText("Customers can't see you")).toBeTruthy();
    expect(screen.getByTestId("nearby-switch").props.value).toBe(false);
  });

  it("shows the saved PIN code and its town, without looking it up again", async () => {
    mockPainter.profile.mockResolvedValue(byPin());
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-pincode").props.value).toBe("307510"));
    expect(screen.getByTestId("nearby-location-status")).toHaveTextContent("Abu Road, Sirohi, Rajasthan");
    await waitFor(() => expect(mockNearby.workAreas).toHaveBeenCalled());
    expect(mockNearby.places).not.toHaveBeenCalled();
    expect(screen.queryByTestId("nearby-save")).toBeNull();
    // A PIN code that is saved is in Rajasthan already.
    expect(screen.queryByTestId("nearby-only-in")).toBeNull();
  });

  it("keeps letters out of the PIN code, and reads Hindi digits", async () => {
    mockPainter.profile.mockResolvedValue(byPin());
    mockNearby.places.mockResolvedValue([ABU_ROAD]);
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-pincode")).toBeTruthy());
    await act(async () => fireEvent.changeText(screen.getByTestId("nearby-pincode"), "३०a७ ०-२६"));
    expect(screen.getByTestId("nearby-pincode").props.value).toBe("307026");
    expect(mockNearby.places).toHaveBeenCalledWith("307026");
  });

  /** A PIN code in another state isn't found: the server finds PIN codes in the open states alone. */
  it("says when a PIN code isn't one in Rajasthan, and has nothing to save", async () => {
    mockPainter.profile.mockResolvedValue(byPin());
    mockNearby.places.mockResolvedValue([]);
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-pincode")).toBeTruthy());
    await waitFor(() => expect(mockNearby.workAreas).toHaveBeenCalled());
    await act(async () => fireEvent.changeText(screen.getByTestId("nearby-pincode"), "380001"));
    await waitFor(() =>
      expect(screen.getByTestId("nearby-pin-problem")).toHaveTextContent(
        /We don't know the PIN code 380001 in Rajasthan\. Check the six digits\. HueVistaa is only in Rajasthan for now\./,
      ),
    );
    expect(screen.queryByTestId("nearby-save")).toBeNull();
  });

  it("says so when a PIN code can't be looked up", async () => {
    mockPainter.profile.mockResolvedValue(byPin());
    mockNearby.places.mockRejectedValue(new ApiError("network", 0, ""));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-pincode")).toBeTruthy());
    await act(async () => fireEvent.changeText(screen.getByTestId("nearby-pincode"), "307026"));
    await waitFor(() => expect(screen.getByTestId("nearby-pin-problem")).toBeTruthy());
    expect(screen.queryByTestId("nearby-save")).toBeNull();
  });

  /** A pin put on the map before PIN codes still works; the painter is asked for their PIN code. */
  it("keeps a location pinned on the map before, and asks for the PIN code", async () => {
    mockPainter.profile.mockResolvedValue(inAjmer({ listedForCustomers: true, locationPlace: "Ajmer, Rajasthan" }));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-location-status")).toHaveTextContent("Near Kaiser Ganj Ajmer, Ajmer, Rajasthan"));
    expect(screen.getByTestId("nearby-add-pin")).toHaveTextContent("Type your PIN code, so customers who search by PIN code find you.");
    expect(screen.getByTestId("nearby-pincode").props.value).toBe("");
    expect(within(screen.getByTestId("nearby-preview")).getByText("Ajmer, Rajasthan")).toBeTruthy();
    expect(screen.getByText("Customers can see you")).toBeTruthy();
  });

  it("asks before removing the PIN code, and takes the listing with it", async () => {
    mockPainter.profile.mockResolvedValue(byPin({ listedForCustomers: true }));
    mockPainter.updateListing.mockImplementation(async (body) => painter({ ...body, latitude: null, longitude: null }));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-remove")).toBeTruthy());
    fireEvent.press(screen.getByTestId("nearby-remove"));
    await waitFor(() => expect(screen.getByText("Remove your PIN code?")).toBeTruthy());
    expect(mockPainter.updateListing).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId("nearby-remove-sheet-confirm"));
    await waitFor(() => expect(mockPainter.updateListing).toHaveBeenCalledWith({ listedForCustomers: false, clearLocation: true }));
    await waitFor(() => expect(screen.getByText("PIN code removed. You're hidden from customers.")).toBeTruthy());
    await waitFor(() => expect(screen.getByTestId("nearby-pincode").props.value).toBe(""));
  });

  it("previews the card a customer sees: photo, name, place, address and reviews, and nothing else", async () => {
    mockPainter.profile.mockResolvedValue(
      painter({ address: "Naupada, Thane", photoVersion: "1730000000000", about: "Twenty years in Thane", locationPlace: "Thane, Maharashtra" }),
    );
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-preview")).toBeTruthy());
    const card = within(screen.getByTestId("nearby-preview"));
    expect(card.getByText("Ravi Kumar")).toBeTruthy();
    expect(card.getByText("Naupada, Thane")).toBeTruthy();
    expect(card.getByLabelText("Photo of Ravi Kumar")).toBeTruthy();
    expect(card.getByText(/4\.6/)).toBeTruthy();
    expect(card.getByTestId("painter-certified")).toBeTruthy();
    // Where they work — not a distance, nor any divisions.
    expect(card.getByText("Thane, Maharashtra")).toBeTruthy();
    expect(card.queryByText(/Works in|km away/)).toBeNull();
    expect(screen.getByText("They see your town and PIN code, never your exact place.")).toBeTruthy();
    // The old line about them, their kinds of work, years and day rate stay off it.
    expect(card.queryByText(/Twenty years|Textures|12 yrs|1,500/)).toBeNull();
    fireEvent.press(screen.getByText("Change"));
    await waitFor(() => expect(screen).toHavePathname("/painter/card"));
  });

  /**
   * Only certified painters are shown, but the switch stays the painter's: the listing is
   * saved, and goes live once they're certified. The way to the year is offered only where
   * the app may send a painter to the website to pay — never in the Play build.
   */
  it("lets a painter switch it on before certification, and says it goes live once certified", async () => {
    mockPainter.profile.mockResolvedValue(painter({ listedForCustomers: false, certified: false, certifiedUntil: null }));
    mockPainter.updateListing.mockImplementation(async (body) => painter({ ...body, certified: false, certifiedUntil: null }));
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-certified")).toBeTruthy());
    expect(screen.getByText(/^Customers are shown certified painters only/)).toBeTruthy();
    // Nothing promised that isn't so: the card has no certified mark yet, and the switch alone isn't enough.
    expect(screen.getByText("What customers will see")).toBeTruthy();
    expect(screen.queryByTestId("painter-certified")).toBeNull();
    expect(screen.getByText("Switch this on. You also need to be certified.")).toBeTruthy();

    fireEvent(screen.getByTestId("nearby-switch"), "valueChange", true);
    await waitFor(() => expect(screen.getByText("Switched on. Customers will see you once you're HueVistaa Certified.")).toBeTruthy());
    expect(screen.getByText("Almost there")).toBeTruthy();
  });

  it("sends a painter to the website to pay only where the app may: from the Play build, to our help page", async () => {
    mockPainter.profile.mockResolvedValue(painter({ certified: false, certifiedUntil: null }));
    const mode = jest.spyOn(env, "paymentsMode").mockReturnValue("play");
    try {
      renderRouter("./app", { initialUrl: "/painter/nearby" });
      await waitFor(() => expect(screen.getByTestId("nearby-certified")).toBeTruthy());
      expect(screen.queryByText("Get HueVistaa Certified")).toBeNull();
      jest.mocked(WebBrowser.openBrowserAsync).mockClear();
      fireEvent.press(screen.getByTestId("nearby-certified"));
      await waitFor(() => expect(WebBrowser.openBrowserAsync).toHaveBeenCalledTimes(1));
      expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls[0]![0]).not.toMatch(/certified|painter\./);
    } finally {
      mode.mockRestore();
    }
  });

  it("opens the painter website's certification page in a web-payments build", async () => {
    mockPainter.profile.mockResolvedValue(painter({ certified: false, certifiedUntil: null }));
    const mode = jest.spyOn(env, "paymentsMode").mockReturnValue("web");
    try {
      renderRouter("./app", { initialUrl: "/painter/nearby" });
      await waitFor(() => expect(screen.getByText("Get HueVistaa Certified")).toBeTruthy());
      fireEvent.press(screen.getByTestId("nearby-certified"));
      await waitFor(() =>
        expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(
          expect.stringMatching(/\/certified$/),
          expect.anything(),
        ),
      );
    } finally {
      mode.mockRestore();
    }
  });

  it("shows a certified painter until when, with the badge on their preview", async () => {
    renderRouter("./app", { initialUrl: "/painter/nearby" });
    await waitFor(() => expect(screen.getByTestId("nearby-certified")).toHaveTextContent(/HueVistaa Certified.*Until /));
    expect(screen.getByTestId("painter-certified")).toBeTruthy();
  });
});
