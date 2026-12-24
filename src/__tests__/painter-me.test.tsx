/**
 * The painter's own account through the partner app's REAL route tree: Me, the card customers see and
 * its photo, their reviews, and deleting the account from inside the app — which Google Play asks
 * for. Only the network, the secure store, and the phone's camera, photos and files are faked.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import * as WebBrowser from "expo-web-browser";
import { Keyboard, Linking, TextInput } from "react-native";

import type { OwnReviews, PainterProfile } from "@/api/endpoints/painter";
import { ApiError } from "@/api/errors";
import { queryClient } from "@/api/query-client";
import type { UserProfile } from "@/api/types";
import * as env from "@/config/env";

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
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn(), openBrowserAsync: jest.fn(async () => ({})) }));

// The phone's camera and its photos: what each hands over, and what is asked for first.
const mockPicker = {
  launchImageLibraryAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  requestCameraPermissionsAsync: jest.fn(),
  getPendingResultAsync: jest.fn(),
  CameraType: { front: "front", back: "back" },
};
jest.mock("expo-image-picker", () => mockPicker);
const mockResize = jest.fn();
jest.mock("expo-image-manipulator", () => ({
  SaveFormat: { JPEG: "jpeg" },
  ImageManipulator: {
    manipulate: () => ({
      resize: mockResize,
      renderAsync: async () => ({ width: 3000, height: 4000, saveAsync: async () => ({ uri: "file:///cache/small.jpg" }) }),
    }),
  },
}));

// What the phone keeps: the copies its pickers make, and the pictures already shown.
const mockDropCopies = jest.fn();
let mockUnderWay: { uri: string | null } | null = null;
jest.mock("@/lib/phone-copies", () => ({
  dropCopies: (of: string) => {
    mockDropCopies(of);
    if (of === "photos") mockUnderWay = null;
  },
  photoStarts: () => {
    mockUnderWay = { uri: null };
  },
  photoUnderWay: () => mockUnderWay,
}));
const clearedPictures = jest.spyOn(Image, "clearDiskCache").mockResolvedValue(true);

const mockAuth = {
  profile: jest.fn<Promise<UserProfile>, []>(),
  logout: jest.fn(async () => undefined),
  updateProfile: jest.fn(),
  deleteAccount: jest.fn(),
};
jest.mock("@/api/endpoints/auth", () => ({ authApi: mockAuth }));
const mockNoAnswer = () => new Promise<never>(() => {});
const mockWallet = jest.fn();
jest.mock("@/api/endpoints/rewards", () => ({
  rewardsApi: { wallet: () => mockWallet(), catalogue: mockNoAnswer, redemptions: mockNoAnswer, referrals: mockNoAnswer, redeem: mockNoAnswer, scan: mockNoAnswer, claim: mockNoAnswer },
}));
const mockPainter = {
  becomePainter: jest.fn<Promise<PainterProfile>, []>(),
  profile: jest.fn<Promise<PainterProfile>, []>(),
  updateProfile: jest.fn(),
  updatePhoto: jest.fn(),
  updateListing: jest.fn(),
  reviews: jest.fn<Promise<OwnReviews>, []>(),
};
jest.mock("@/api/endpoints/painter", () => ({
  get painterApi() {
    return mockPainter;
  },
}));

// ── Fixtures ──────────────────────────────────────────────────────────────────

const painter = (extra: Partial<PainterProfile> = {}): PainterProfile => ({
  userId: "u1",
  name: "Ravi Kumar",
  phone: "+919876543210",
  phoneVerified: true,
  pendingPhone: null,
  rating: 4.6,
  ratingCount: 18,
  jobsCompleted: 40,
  listedForCustomers: true,
  address: "Civil Lines, Ajmer",
  photoVersion: null,
  latitude: 26.45,
  longitude: 74.64,
  pincode: "305001",
  locationName: "Ajmer, Rajasthan",
  locationPlace: "Ajmer, Rajasthan",
  certified: true,
  certifiedUntil: "2027-06-30T00:00:00",
  ...extra,
});

function signedIn(extra: Partial<UserProfile> = {}) {
  mockSecure["hvp.access"] = "access-0";
  mockSecure["hvp.refresh"] = "refresh-0";
  mockAuth.profile.mockResolvedValue({ id: "u1", name: "Ravi Kumar", provider: "LOCAL", role: "PAINTER", phoneNumber: "+919876543210", ...extra });
}

const offline = () => new ApiError("network", 0, "offline");
/** A photo from a phone: larger than is worth sending. */
const PHOTO = { canceled: false, assets: [{ uri: "file:///cache/me.heic", width: 3000, height: 4000 }] };

beforeEach(async () => {
  for (const key of Object.keys(mockSecure)) delete mockSecure[key];
  for (const group of [mockAuth, mockPainter, mockPicker]) {
    for (const fn of Object.values(group)) if (typeof fn === "function" && "mockReset" in fn) (fn as jest.Mock).mockReset();
  }
  mockWallet.mockReset();
  mockResize.mockClear();
  mockDropCopies.mockClear();
  mockUnderWay = null;
  clearedPictures.mockClear();
  jest.mocked(WebBrowser.openBrowserAsync).mockClear();
  queryClient.clear();
  await AsyncStorage.clear();

  signedIn();
  mockAuth.logout.mockResolvedValue(undefined);
  mockPainter.profile.mockResolvedValue(painter());
  mockPicker.getPendingResultAsync.mockResolvedValue(null);
  mockWallet.mockImplementation(mockNoAnswer);
});

// ── Me ────────────────────────────────────────────────────────────────────────

describe("Me", () => {
  it("shows who they are, and opens their card, reviews and listing", async () => {
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("profile-card")).toBeTruthy());
    expect(screen.getByRole("header", { name: "Ravi Kumar" })).toBeTruthy();
    expect(screen.getByTestId("me-certified")).toHaveTextContent(/Certified until 30 Jun 2027/);
    expect(screen.getByTestId("profile-reviews")).toHaveTextContent(/4\.6/);
    expect(screen.getByTestId("profile-listing")).toHaveTextContent(/Customers can see you/);
    fireEvent.press(screen.getByTestId("profile-card"));
    await waitFor(() => expect(screen).toHavePathname("/painter/card"));
  });

  /** The painter's own home is the customer side of the same sign-in: this app opens it on the website. */
  it("opens the painter's own home on the website", async () => {
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("painter-own-home")).toBeTruthy());
    fireEvent.press(screen.getByTestId("painter-own-home"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith("https://huevistaa.com/choose-profile?next=%2Fmy-projects", expect.anything());
  });

  /** That page sells rooms, and Google Play lets no app open a page to pay on. */
  it("leaves the painter's own home out of the Google Play build", async () => {
    const mode = jest.spyOn(env, "paymentsMode").mockReturnValue("play");
    try {
      renderRouter("./app", { initialUrl: "/painter/profile" });
      await waitFor(() => expect(screen.getByTestId("profile-card")).toBeTruthy());
      expect(screen.getByTestId("settings-help")).toBeTruthy();
      expect(screen.queryByTestId("painter-own-home")).toBeNull();
    } finally {
      mode.mockRestore();
    }
  });

  it("sets up a painter account that has no profile behind it, in one tap", async () => {
    mockPainter.profile.mockRejectedValue(new ApiError("http", 404, "No painter profile."));
    mockPainter.becomePainter.mockResolvedValue(painter());
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("profile-missing")).toBeTruthy());
    fireEvent.press(screen.getByTestId("profile-set-up"));
    await waitFor(() => expect(screen.getByTestId("profile-card")).toBeTruthy());
    expect(mockPainter.becomePainter).toHaveBeenCalledTimes(1);
  });

  it("puts the privacy policy and the terms a tap away", async () => {
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("settings-privacy")).toBeTruthy());
    fireEvent.press(screen.getByTestId("settings-privacy"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(expect.stringMatching(/\/legal\/privacy$/), expect.anything());
    fireEvent.press(screen.getByTestId("settings-terms"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenLastCalledWith(expect.stringMatching(/\/legal\/terms$/), expect.anything());
  });
});

// ── My card ───────────────────────────────────────────────────────────────────

describe("My card", () => {
  it("draws the name and address as they are typed, and saves each where it lives", async () => {
    mockAuth.updateProfile.mockResolvedValue({ id: "u1", name: "Ravi K. Sharma", provider: "LOCAL", role: "PAINTER", phoneNumber: "+919876543210" });
    mockPainter.updateProfile.mockImplementation(async (body) => painter(body));
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-name").props.value).toBe("Ravi Kumar"));
    // Nothing changed yet: nothing to save.
    expect(screen.getByTestId("card-save")).toBeDisabled();

    fireEvent.changeText(screen.getByTestId("card-name"), " Ravi K. Sharma ");
    fireEvent.changeText(screen.getByTestId("card-address"), "Vaishali Nagar, Ajmer");
    const card = within(screen.getByTestId("card-preview"));
    expect(card.getByText("Ravi K. Sharma")).toBeTruthy();
    expect(card.getByText("Vaishali Nagar, Ajmer")).toBeTruthy();

    const putAway = jest.spyOn(Keyboard, "dismiss").mockImplementation(() => {});
    fireEvent.press(screen.getByTestId("card-save"));
    await waitFor(() => expect(screen.getByText("Your card is saved.")).toBeTruthy());
    expect(putAway).toHaveBeenCalled();
    putAway.mockRestore();
    // The name is the account's, the address the painter profile's.
    expect(mockAuth.updateProfile).toHaveBeenCalledWith({ name: "Ravi K. Sharma" });
    expect(mockPainter.updateProfile).toHaveBeenCalledWith({ address: "Vaishali Nagar, Ajmer" });
    await waitFor(() => expect(screen).toHavePathname("/painter/profile"));
    expect(screen.getByRole("header", { name: "Ravi K. Sharma" })).toBeTruthy();
  });

  it("sends only what changed, and takes an emptied address off the card", async () => {
    mockPainter.updateProfile.mockImplementation(async (body) => painter(body));
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-address").props.value).toBe("Civil Lines, Ajmer"));
    fireEvent.changeText(screen.getByTestId("card-address"), "  ");
    fireEvent.press(screen.getByTestId("card-save"));
    await waitFor(() => expect(mockPainter.updateProfile).toHaveBeenCalledWith({ address: null }));
    expect(mockAuth.updateProfile).not.toHaveBeenCalled();
  });

  it("won't send a name or an address too short to go by", async () => {
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-name")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("card-name"), "R");
    fireEvent.changeText(screen.getByTestId("card-address"), "Aj");
    focused();
    fireEvent.press(screen.getByTestId("card-save"));
    expect(screen.getByText("Your name needs at least two letters.")).toBeTruthy();
    expect(screen.getByText("Write your area and town.")).toBeTruthy();
    // The button is pinned far below the fields, and nothing new is said the second time: the first one
    // to put right gets the cursor, which brings it into view.
    expect(focused()).toEqual(["card-name"]);
    fireEvent.press(screen.getByTestId("card-save"));
    expect(focused()).toEqual(["card-name"]);
    fireEvent.changeText(screen.getByTestId("card-name"), "Ramesh");
    fireEvent.press(screen.getByTestId("card-save"));
    expect(focused()).toEqual(["card-address"]);
    expect(mockAuth.updateProfile).not.toHaveBeenCalled();
    expect(mockPainter.updateProfile).not.toHaveBeenCalled();
  });

  it("keeps what was typed when it couldn't be saved", async () => {
    mockPainter.updateProfile.mockRejectedValue(offline());
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-address")).toBeTruthy());
    fireEvent.changeText(screen.getByTestId("card-address"), "Vaishali Nagar, Ajmer");
    fireEvent.press(screen.getByTestId("card-save"));
    await waitFor(() => expect(screen.getByTestId("card-error")).toBeTruthy());
    expect(screen.getByTestId("card-address").props.value).toBe("Vaishali Nagar, Ajmer");
    expect(screen).toHavePathname("/painter/card");
  });

  /** The phone's own picker hands over one photo, so nothing is asked for; it goes shrunk, and at once. */
  it("sends a chosen photo at once, shrunk, asking for no permission", async () => {
    mockPicker.launchImageLibraryAsync.mockResolvedValue(PHOTO);
    mockPainter.updatePhoto.mockResolvedValue(painter({ photoVersion: "7" }));
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-choose-photo")).toBeTruthy());
    fireEvent.press(screen.getByTestId("card-choose-photo"));
    await waitFor(() => expect(screen.getByText("Photo saved.")).toBeTruthy());
    expect(mockPainter.updatePhoto).toHaveBeenCalledWith(expect.any(FormData));
    expect(mockResize).toHaveBeenCalledWith({ height: 1600 });
    expect(mockPicker.requestCameraPermissionsAsync).not.toHaveBeenCalled();
    // The phone's own copies of it, which say where it was taken, go once it is sent.
    expect(mockDropCopies.mock.calls).toEqual([["photos"]]);
    expect(mockDropCopies.mock.invocationCallOrder[0]).toBeGreaterThan(mockPainter.updatePhoto.mock.invocationCallOrder[0]!);
    // The photo is theirs now, on the card above.
    await waitFor(() => expect(within(screen.getByTestId("card-preview")).getByLabelText("Photo of Ravi Kumar")).toBeTruthy());
  });

  it("says how to turn the camera back on, and leaves choosing a photo", async () => {
    mockPicker.requestCameraPermissionsAsync.mockResolvedValue({ granted: false });
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-take-photo")).toBeTruthy());
    fireEvent.press(screen.getByTestId("card-take-photo"));
    await waitFor(() => expect(screen.getByTestId("card-camera-off")).toHaveTextContent(/This app can't use your camera\./));
    expect(mockPicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(mockPainter.updatePhoto).not.toHaveBeenCalled();
    expect(screen.getByTestId("card-choose-photo")).not.toBeDisabled();
    const settings = jest.spyOn(Linking, "openSettings").mockResolvedValue(undefined);
    fireEvent.press(screen.getByTestId("card-open-settings"));
    expect(settings).toHaveBeenCalledTimes(1);
    settings.mockRestore();
  });

  /** Up to Android 9 the camera also needs leave to save its photo, asked for after its own. */
  it("says the same when the phone doesn't let the camera save, and clears it with the next try", async () => {
    mockPicker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true });
    mockPicker.launchCameraAsync.mockRejectedValueOnce(new Error("User rejected permissions")).mockResolvedValueOnce({ canceled: true, assets: null });
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-take-photo")).toBeTruthy());
    fireEvent.press(screen.getByTestId("card-take-photo"));
    await waitFor(() => expect(screen.getByTestId("card-camera-off")).toBeTruthy());
    expect(screen.queryByTestId("card-photo-problem")).toBeNull();
    fireEvent.press(screen.getByTestId("card-take-photo"));
    await waitFor(() => expect(mockPicker.launchCameraAsync).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByTestId("card-camera-off")).toBeNull());
  });

  it("does nothing when no photo was chosen, and says so when one couldn't be sent", async () => {
    mockPicker.launchImageLibraryAsync.mockResolvedValueOnce({ canceled: true, assets: null }).mockResolvedValueOnce(PHOTO);
    mockPainter.updatePhoto.mockRejectedValue(new ApiError("http", 400, "Choose a photo under 10 MB."));
    renderRouter("./app", { initialUrl: "/painter/card" });
    await waitFor(() => expect(screen.getByTestId("card-choose-photo")).toBeTruthy());
    fireEvent.press(screen.getByTestId("card-choose-photo"));
    await waitFor(() => expect(mockPicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("card-choose-photo")).not.toBeDisabled());
    expect(mockPainter.updatePhoto).not.toHaveBeenCalled();
    expect(screen.queryByTestId("card-photo-problem")).toBeNull();

    fireEvent.press(screen.getByTestId("card-choose-photo"));
    await waitFor(() => expect(screen.getByTestId("card-photo-problem")).toHaveTextContent(/Choose a photo under 10 MB\./));
  });

  /** A phone with little memory closes the app to make room for its own camera, and opens it anew after. */
  describe("when the phone closed the app while a photo was on its way", () => {
    it("opens the card again and sends the photo the camera left", async () => {
      mockUnderWay = { uri: "file:///cache/ImagePicker/left.jpeg" };
      mockPainter.updatePhoto.mockResolvedValue(painter({ photoVersion: "8" }));
      renderRouter("./app", { initialUrl: "/" });
      await waitFor(() => expect(screen).toHavePathname("/painter/card"));
      await waitFor(() => expect(screen.getByText("Photo saved.")).toBeTruthy());
      expect(mockPainter.updatePhoto).toHaveBeenCalledTimes(1);
      expect(mockResize).toHaveBeenCalledWith({ height: 1600 });
      // Sent once, and none of it kept.
      expect(mockDropCopies.mock.calls).toEqual([["photos"]]);
      expect(screen.getByTestId("card-take-photo")).not.toBeDisabled();
    });

    it("sends one of the phone's photos when Android hands it over itself", async () => {
      mockUnderWay = { uri: null };
      mockPicker.getPendingResultAsync.mockResolvedValue(PHOTO);
      mockPainter.updatePhoto.mockResolvedValue(painter({ photoVersion: "8" }));
      renderRouter("./app", { initialUrl: "/painter" });
      await waitFor(() => expect(screen).toHavePathname("/painter/card"));
      await waitFor(() => expect(screen.getByText("Photo saved.")).toBeTruthy());
      expect(mockPainter.updatePhoto).toHaveBeenCalledTimes(1);
    });

    it("says that no photo came, and what to do", async () => {
      mockUnderWay = { uri: null };
      renderRouter("./app", { initialUrl: "/painter" });
      await waitFor(() => expect(screen.getByTestId("card-photo-problem")).toHaveTextContent(/closed the app before the photo came\. Take it again/));
      expect(mockPainter.updatePhoto).not.toHaveBeenCalled();
      expect(mockDropCopies.mock.calls).toEqual([["photos"]]);
    });

    it("stays on Home when there was none", async () => {
      renderRouter("./app", { initialUrl: "/painter" });
      await waitFor(() => expect(screen.getByTestId("painter-avatar")).toBeTruthy());
      expect(screen).toHavePathname("/painter");
      expect(mockPicker.getPendingResultAsync).not.toHaveBeenCalled();
    });

    /** The note is there while the camera is open, and gone when nothing was taken. */
    it("notes that the camera is open, and that it no longer is", async () => {
      mockPicker.requestCameraPermissionsAsync.mockResolvedValue({ granted: true });
      const noted: unknown[] = [];
      mockPicker.launchCameraAsync.mockImplementation(async () => {
        noted.push(mockUnderWay);
        return { canceled: true, assets: null };
      });
      renderRouter("./app", { initialUrl: "/painter/card" });
      await waitFor(() => expect(screen.getByTestId("card-take-photo")).toBeTruthy());
      fireEvent.press(screen.getByTestId("card-take-photo"));
      await waitFor(() => expect(noted).toEqual([{ uri: null }]));
      await waitFor(() => expect(mockUnderWay).toBeNull());
      expect(screen.queryByTestId("card-photo-problem")).toBeNull();
    });
  });
});

// ── Reviews ───────────────────────────────────────────────────────────────────

describe("Reviews", () => {
  it("shows the average, what each customer wrote, and how many are still being read", async () => {
    mockPainter.reviews.mockResolvedValue({
      averageRating: 4.5,
      published: 2,
      waiting: 1,
      items: [
        { id: "v1", rating: 5, body: " Neat work, on time. ", displayName: "Mr Gupta", createdAt: "2026-11-20T10:00:00" },
        { id: "v2", rating: 4, body: null, displayName: null, createdAt: "2026-10-02T10:00:00" },
      ],
    });
    renderRouter("./app", { initialUrl: "/painter/reviews" });
    await waitFor(() => expect(screen.getByTestId("reviews-average")).toHaveTextContent(/4\.5.*from 2 reviews/));
    expect(screen.getByTestId("reviews-waiting")).toHaveTextContent(/1 more is being checked by our team\./);
    const first = within(screen.getByTestId("review-v1"));
    expect(first.getByText("Neat work, on time.")).toBeTruthy();
    expect(first.getByText("Mr Gupta")).toBeTruthy();
    expect(first.getByLabelText("5 out of 5 stars")).toBeTruthy();
    expect(within(screen.getByTestId("review-v2")).getByText("A customer")).toBeTruthy();
  });

  it("says how reviews come, to a painter with none", async () => {
    mockPainter.reviews.mockResolvedValue({ averageRating: null, published: 0, waiting: 0, items: [] });
    renderRouter("./app", { initialUrl: "/painter/reviews" });
    await waitFor(() => expect(screen.getByText("No reviews yet")).toBeTruthy());
    expect(screen.queryByTestId("reviews-average")).toBeNull();
    expect(screen.queryByTestId("reviews-waiting")).toBeNull();
  });
});

// ── Deleting the account ──────────────────────────────────────────────────────

describe("Delete my account", () => {
  it("is reached from Me, says what goes, and deletes only once that is understood", async () => {
    mockWallet.mockResolvedValue({ balance: 1250, pendingRedemptions: 1, recentActivity: [], lots: [] });
    mockAuth.deleteAccount.mockResolvedValue(undefined);
    renderRouter("./app", { initialUrl: "/painter/profile" });
    await waitFor(() => expect(screen.getByTestId("settings-delete-account")).toBeTruthy());
    fireEvent.press(screen.getByTestId("settings-delete-account"));
    await waitFor(() => expect(screen).toHavePathname("/delete-account"));

    await waitFor(() => expect(within(screen.getByTestId("delete-goes")).getByText(/1,250 points/)).toBeTruthy());
    // A voucher already paid for with points is lost: said before, not after.
    expect(screen.getByTestId("delete-pending")).toBeTruthy();
    expect(screen.getByTestId("delete-confirm")).toBeDisabled();
    fireEvent.press(screen.getByTestId("delete-understand"));
    expect(screen.getByTestId("delete-understand")).toBeChecked();
    fireEvent.press(screen.getByTestId("delete-confirm"));

    await waitFor(() => expect(screen).toHavePathname("/welcome"));
    expect(mockAuth.deleteAccount).toHaveBeenCalledTimes(1);
    // The account is gone, and its sessions with it: the server isn't asked to sign it out.
    expect(mockAuth.logout).not.toHaveBeenCalled();
    expect(mockSecure["hvp.refresh"]).toBeUndefined();
    expect(mockSecure["hvp.access"]).toBeUndefined();
    // Nor does their photo stay on the phone, or a board they picked.
    expect(clearedPictures).toHaveBeenCalled();
    expect(mockDropCopies.mock.calls).toEqual(expect.arrayContaining([["photos"], ["boards"]]));
  });

  it("says why when the server refuses, and leaves the painter signed in", async () => {
    mockAuth.deleteAccount.mockRejectedValue(new ApiError("http", 409, "We couldn't reach your work books. Try again in a few minutes."));
    renderRouter("./app", { initialUrl: "/delete-account" });
    await waitFor(() => expect(screen.getByTestId("delete-understand")).toBeTruthy());
    fireEvent.press(screen.getByTestId("delete-understand"));
    fireEvent.press(screen.getByTestId("delete-confirm"));
    await waitFor(() => expect(screen.getByTestId("delete-error")).toHaveTextContent(/We couldn't reach your work books\./));
    expect(screen).toHavePathname("/delete-account");
    expect(mockSecure["hvp.refresh"]).toBe("refresh-0");
  });

  /** The server refuses whoever owns a shop, so the app says whom to write to instead of offering a button that fails. */
  it("sends a shop's owner to us", async () => {
    signedIn({ role: "RETAILER", name: "Ramesh Sharma" });
    renderRouter("./app", { initialUrl: "/delete-account" });
    await waitFor(() => expect(screen.getByTestId("delete-not-here")).toBeTruthy());
    expect(screen.queryByTestId("delete-confirm")).toBeNull();
    fireEvent.press(screen.getByTestId("delete-write"));
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(expect.stringMatching(/contact/), expect.anything());
    expect(mockWallet).not.toHaveBeenCalled();
  });

  it("asks someone signed out to sign in first", async () => {
    for (const key of Object.keys(mockSecure)) delete mockSecure[key];
    renderRouter("./app", { initialUrl: "/delete-account" });
    await waitFor(() => expect(screen).toHavePathname("/welcome"));
  });
});
