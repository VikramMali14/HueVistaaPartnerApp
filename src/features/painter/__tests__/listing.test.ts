import { addressProblem, listingBody, listingNeeds, ownPhotoUrl } from "../listing";

const profile = { latitude: 19.07, longitude: 72.88, phoneVerified: true, phone: "+919876543210" };

describe("listing (P5)", () => {
  // The PIN code is the whole of where: the server makes the middle of it the painter's location.
  it("sends the PIN code, and nothing else about where", () => {
    expect(listingBody(true, { pincode: "307026", place: "Abu Road, Sirohi, Rajasthan" })).toEqual({
      listedForCustomers: true,
      pincode: "307026",
    });
  });

  // Customers see only the painter's card (name, photo, address), so no line about them goes.
  it("sends nothing about the painter, and clears the location only when asked", () => {
    expect(listingBody(false, null)).toEqual({ listedForCustomers: false });
    expect(listingBody(false, "clear")).toEqual({ listedForCustomers: false, clearLocation: true });
  });

  it("addresses the painter's own photo by its version", () => {
    expect(ownPhotoUrl("1730000000000")).toBe("/api/painters/me/photo?v=1730000000000");
    expect(ownPhotoUrl(null)).toBeNull();
  });

  it("needs a PIN code and a confirmed mobile", () => {
    expect(listingNeeds(profile, null)).toEqual({ location: true, mobile: true, ready: true });
    expect(listingNeeds(profile, "clear").ready).toBe(false);
    expect(listingNeeds({ ...profile, latitude: null, longitude: null }, null).location).toBe(false);
    expect(listingNeeds({ ...profile, latitude: null, longitude: null }, { pincode: "307026", place: "Abu Road" }).location).toBe(true);
    expect(listingNeeds({ ...profile, phoneVerified: false }, null)).toEqual({ location: true, mobile: false, ready: false });
  });
});

describe("my card", () => {
  // As the server refuses it (PainterService#address): under three characters is no address, none at all is fine.
  it("won't take an address too short to go by, and lets one be taken off", () => {
    expect(addressProblem("Ab")).toBe(true);
    expect(addressProblem("  a    b ")).toBe(false);
    expect(addressProblem(" a ")).toBe(true);
    expect(addressProblem("Civil Lines, Ajmer")).toBe(false);
    expect(addressProblem("")).toBe(false);
    expect(addressProblem("   ")).toBe(false);
  });
});
