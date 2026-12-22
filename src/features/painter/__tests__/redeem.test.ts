import { ApiError } from "@/api/errors";

import { isUnanswered, RequestKey } from "../redeem";

describe("redeeming (P9)", () => {
  // The server answers a repeated key with the redemption it already made, so a retry
  // after a lost answer must reuse the key — and a new press must not.
  it("keeps one key across retries, and makes a new one once settled", () => {
    const key = new RequestKey();
    const first = key.current();
    expect(key.current()).toBe(first);
    key.settled();
    const second = key.current();
    expect(second).not.toBe(first);
    expect(second.length).toBeGreaterThan(8);
  });

  it("treats no answer, a timeout and a server fault as unanswered — never a refusal", () => {
    expect(isUnanswered(new ApiError("network", 0, "offline"))).toBe(true);
    expect(isUnanswered(new ApiError("http", 503, "busy"))).toBe(true);
    expect(isUnanswered(new Error("boom"))).toBe(true);
    // The server said yes, and the rest of its answer was lost on the way.
    expect(isUnanswered(new ApiError("http", 200, "unreadable"))).toBe(true);
    expect(isUnanswered(new ApiError("http", 402, "short"))).toBe(false);
    expect(isUnanswered(new ApiError("http", 409, "out of stock"))).toBe(false);
  });
});
