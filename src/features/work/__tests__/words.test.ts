import { setLanguage } from "@/i18n";

import { shopTerms, unitWord } from "../words";

afterEach(() => setLanguage("en"));

describe("the work books' words", () => {
  it("says what a line of work is measured in", () => {
    expect((["SQ_FT", "R_FT", "PIECE", "DAY", "JOB"] as const).map(unitWord)).toEqual(["sq ft", "running ft", "pcs", "days", "job"]);
    setLanguage("hi");
    expect(unitWord("SQ_FT")).toBe("स्क्वेयर फ़ीट");
    // One a later server adds: nothing, rather than its code.
    expect(unitWord("LITRE" as never)).toBe("");
  });

  it("says what a shop pays in the painter's language", () => {
    const share = { commissionType: "PERCENT_OF_BILL" as const, percentBp: 250, terms: "2.5% of the bill" };
    expect(shopTerms(share)).toBe("2.5% of the bill");
    expect(shopTerms({ ...share, percentBp: 300 })).toBe("3% of the bill");
    expect(shopTerms({ commissionType: "PRODUCT_WISE", percentBp: null, terms: "By product" })).toBe("Fixed ₹ for each pack");
    setLanguage("hi");
    expect(shopTerms(share)).toBe("बिल का 2.5%");
    // A server that doesn't send the share: its own words.
    expect(shopTerms({ ...share, percentBp: undefined })).toBe("2.5% of the bill");
  });
});
