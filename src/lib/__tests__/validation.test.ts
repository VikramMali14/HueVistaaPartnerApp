import { displayPhone } from "../validation";

describe("a phone number on a page", () => {
  it("is written the way it is said, and never breaks across two lines", () => {
    expect(displayPhone("+919876543210")).toBe("+91\u00a098765\u00a043210");
    expect(displayPhone("9876543210")).toBe("+91\u00a098765\u00a043210");
  });

  it("leaves a number from elsewhere as the server wrote it, and none as nothing", () => {
    expect(displayPhone("+447700900123")).toBe("+447700900123");
    expect(displayPhone(null)).toBe("");
  });
});
