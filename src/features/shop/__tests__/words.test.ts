import { setLanguage } from "@/i18n";

import {
  AUTO_OUT_CHOICES,
  autoOutLabel,
  canDo,
  markNotes,
  outFlagged,
  outWhereLabel,
  placeKind,
  placeKindLabel,
  placePeopleLabel,
  radiusLabel,
  siteDaysLabel,
} from "../words";

afterEach(() => setLanguage("en"));

describe("what TeamVistaa's register adds, in words", () => {
  it("offers a feature only where the register lists it", () => {
    expect(canDo({ features: ["GOING_HOME", "AUTO"] }, "AUTO")).toBe(true);
    expect(canDo({ features: ["GOING_HOME"] }, "AUTO")).toBe(false);
    // HueVistaa's own staff code lists nothing.
    expect(canDo({}, "GOING_HOME")).toBe(false);
    expect(canDo(null, "GOING_HOME")).toBe(false);
  });

  it("says where somebody went home from, and which to look at twice", () => {
    expect(outWhereLabel({ outLocation: "AT_PLACE", outPlaceName: "Godown" })).toBe("Went home from Godown");
    expect(outWhereLabel({ outLocation: "AT_PLACE" })).toBe("Went home from the shop");
    expect(outWhereLabel({ outLocation: "AWAY", outDistanceMetres: 3100 })).toBe("Went home 3.1 km away");
    expect(outWhereLabel({ outLocation: "AWAY" })).toBe("Went home away from the shop");
    expect(outWhereLabel({ outLocation: "NOT_SHARED" })).toBe("Went home without location");
    expect(outWhereLabel({ outLocation: "MACHINE", outPlaceName: "Counter" })).toBe("Punched out on Counter");
    expect(outWhereLabel({ outLocation: "REQUEST" })).toBe("Time out asked, and you OKed it");
    // Never marked: the register put closing time.
    expect(outWhereLabel({ outLocation: "CLOSING_TIME" })).toBe("Marked out at closing time — going home wasn't marked");
    // An old app, or HueVistaa's own staff code: nothing to say.
    expect(outWhereLabel({ outLocation: "NOT_CHECKED" })).toBeNull();
    expect(outWhereLabel({})).toBeNull();

    expect(outFlagged({ outLocation: "AWAY" })).toBe(true);
    expect(outFlagged({ outLocation: "NOT_SHARED" })).toBe(true);
    expect(outFlagged({ outLocation: "CLOSING_TIME" })).toBe(true);
    expect(outFlagged({ outLocation: "AT_PLACE" })).toBe(false);

    setLanguage("hi");
    expect(outWhereLabel({ outLocation: "AWAY", outDistanceMetres: 3100 })).toBe("3.1 कि.मी. दूर से घर गए");
    expect(outWhereLabel({ outLocation: "CLOSING_TIME" })).toBe("जाने का समय नहीं लगाया, इसलिए दुकान बंद होने का समय लगा");
  });

  it("says how long after closing somebody who never marked going home is marked out", () => {
    expect(AUTO_OUT_CHOICES.map(autoOutLabel)).toEqual([
      "Never",
      "1 hour after closing",
      "2 hours after closing",
      "3 hours after closing",
      "4 hours after closing",
    ]);
    // Set some other way: the register keeps anything from half an hour to 12 hours.
    expect(autoOutLabel(45)).toBe("45 minutes after closing");
    expect(autoOutLabel(90)).toBe("1½ hours after closing");
    expect(autoOutLabel(100)).toBe("1 h 40 min after closing");

    setLanguage("hi");
    expect(autoOutLabel(0)).toBe("कभी नहीं");
    expect(autoOutLabel(120)).toBe("बंद होने के 2 घंटे बाद");
    expect(autoOutLabel(90)).toBe("बंद होने के 1½ घंटे बाद");
  });

  it("says when a mark reached the register late, and which their phone made by itself", () => {
    expect(
      markNotes({
        checkedInAt: "2026-11-20T09:58:00",
        inSentAt: "2026-11-20T10:40:00",
        checkedOutAt: "2026-11-20T19:31:00",
        outSentAt: "2026-11-21T08:02:00",
      }),
    ).toEqual(["Marked in 9:58 am with no internet, reached 10:40 am", "Went home 7:31 pm with no internet, reached 8:02 am"]);
    expect(markNotes({ checkedInAt: "2026-11-20T09:58:00", inAuto: true, checkedOutAt: "2026-11-20T19:31:00", outAuto: true })).toEqual([
      "In and out by their phone",
    ]);
    expect(markNotes({ checkedInAt: "2026-11-20T09:58:00", inAuto: true })).toEqual(["In by their phone"]);
    expect(markNotes({ checkedInAt: "2026-11-20T09:58:00", checkedOutAt: "2026-11-20T19:31:00", outAuto: true })).toEqual([
      "Out by their phone",
    ]);
    expect(markNotes({ checkedInAt: "2026-11-20T09:58:00" })).toEqual([]);
  });

  it("says what a place is, how near counts, whose it is, and a site's days", () => {
    expect(placeKind({ kind: "SITE" })).toBe("SITE");
    expect(placeKind({})).toBe("PLACE");
    expect(placeKindLabel("AREA")).toBe("Area for field staff");
    expect(radiusLabel(150)).toBe("within 150 m");
    expect(radiusLabel(2000)).toBe("within 2 km");
    expect(radiusLabel(2500)).toBe("within 2.5 km");

    const names = new Map([
      ["s1", "Suresh"],
      ["s2", "Mohan"],
      ["s3", "Ravi"],
    ]);
    expect(placePeopleLabel([], names)).toBe("Everybody");
    expect(placePeopleLabel(null, names)).toBe("Everybody");
    expect(placePeopleLabel(["s2"], names)).toBe("Only Mohan");
    expect(placePeopleLabel(["s1", "s2"], names)).toBe("Only Suresh and Mohan");
    expect(placePeopleLabel(["s1", "s2", "s3"], names)).toBe("Only Suresh and 2 others");
    expect(placePeopleLabel(["gone"], names)).toBe("Only someone who has left");

    expect(siteDaysLabel({ startsOn: "2026-11-20", endsOn: "2026-12-05", openToday: true })).toBe("20\u00a0Nov – 5\u00a0Dec");
    expect(siteDaysLabel({ startsOn: "2026-12-07", endsOn: "2026-12-07" })).toBe("7\u00a0Dec");
    expect(siteDaysLabel({ startsOn: "2026-10-01", endsOn: "2026-10-10", openToday: false })).toBe("1\u00a0Oct – 10\u00a0Oct · not today");
    expect(siteDaysLabel({})).toBeNull();
  });
});
