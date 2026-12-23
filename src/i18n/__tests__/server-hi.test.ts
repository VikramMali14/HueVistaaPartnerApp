import { ApiError, messageFor } from "@/api/errors";

import { fromServer, setLanguage, t } from "..";
import { serverHindi } from "../server-hi";

/** As the server words them, each with the values it would fill in. */
const SAID = [
  "Incorrect code. 0 attempts left.",
  "Incorrect code. 1 attempt left.",
  "Incorrect code. 4 attempts left.",
  "Too many incorrect attempts. Ask for a new code.",
  "Too many incorrect attempts. Request a new code.",
  "Too many incorrect attempts — sign in again to get a new code.",
  "That code has expired. Ask for a new one.",
  "That code has expired. Request a new one.",
  "This code has expired — sign in again to get a new one.",
  "This sign-in has expired — please sign in again.",
  "Ask for a code first.",
  "Request a code first.",
  "Please wait 24 seconds before asking for another code.",
  "Please wait 24s before requesting another code.",
  "We've sent this code a few times already — sign in again to start over.",
  "You've asked for too many codes for this number. Try again in an hour.",
  "This number has had its codes for today. Try again tomorrow, or sign in with your email.",
  "Too many codes have been requested from your network. Try again in an hour.",
  "Too many codes have been requested from your network today. Try again tomorrow.",
  "We can't send sign-in codes at the moment. Please sign in with your email, or try again later.",
  "Signing in with a mobile number isn't available.",
  "Too many failed attempts. Try again in about 1 minute.",
  "Too many failed attempts. Try again in about 14 minutes.",
  "Too many attempts from your network. Please wait a while and try again.",
  "Too many of these from your account. Please wait a while and try again.",
  "That account is closed. Please sign up again.",
  "This mobile number is already verified.",
  "That mobile number is already in use on another account. Sign in with it, or use a different number.",
  "That mobile number already signs in to a separate customer account. If it's yours, move that account into your customer profile and the number will sign in to your painter account instead.",
  "That mobile number already signs in to a separate customer account. If it's yours, move that account into this shop's customer profile and the number will sign in to the shop instead.",
  "That code isn't one of ours.",
  "This board came from a free library room, so there are no points on it.",
  "This room was bought with points, not money, so its board carries no points.",
  "This room came with the shop's plan rather than being bought, so its board carries no points.",
  "This room wasn't bought, so its board carries no points.",
  "This room's payment was refunded, so its board carries no points.",
  "This room came free with a shop's redeem code rather than being bought by the customer, so its board carries no points.",
  "This board is more than 90 days old, so its reward has closed.",
  "This is your own room, so its board doesn't pay a painter's points to you.",
  "This code opens your review of the finished room. There is nothing on it to claim.",
  "This job isn't finished yet: no colour board has been handed over from this room. Scan the board once it has been downloaded.",
  "Board rewards aren't switched on yet. Nothing has been used up — scan again once they are.",
  "Somebody scanned this board a moment before you, so its points have gone to them. A board gives its points once — to the first shop or painter who scans it.",
  "These points have already been taken.",
  "No such referral link.",
  "Not enough points (40 left, 500 needed). Scan more boards to earn them.",
  "\"₹500 cash voucher\" has just gone out of stock. Nothing has been taken off your balance.",
  "Confirm your mobile number on your Profile first — it's how our team reaches you to deliver what you redeem. Nothing has been taken off your balance.",
  "Confirm your mobile number in your account first — it's how our team reaches you to send the voucher. Nothing has been taken off your balance.",
  "Couldn't mint a voucher code just now. Try again in a moment.",
  "Write your area and town, so customers know where you are.",
  "Enter the PIN code you work in first, so customers near you can find you.",
  "We couldn't find that PIN code. Check the six digits and try again.",
  "That isn't a PIN code. A PIN has six digits, like 307026.",
  "Couldn't read that photo.",
  "File size exceeds the maximum allowed limit of 10MB.",
  "This isn't available yet.",
  "Your team, estimates and site books aren't switched on for you yet. HueVistaa is opening them to painters a few at a time.",
  "This account owns an organization, so it can't be deleted from here — its shop, staff, customer codes and payouts would be left without an owner. Contact support to transfer or close the organization first.",
  "One of your shops or your distributor account is still open, so this account can't be deleted from here — its staff, customer codes and payouts would be left without an owner. Contact support to transfer or close it first.",
];

afterEach(() => setLanguage("en"));

describe("what the server says, to somebody reading Hindi", () => {
  it.each(SAID)("%s", (sentence) => {
    const hindi = serverHindi(sentence);
    expect(hindi).toMatch(/[\u0900-\u097f]/);
    // Nothing of the English is left over but the name and "MB", and nothing unfilled.
    expect(hindi.replace(/HueVistaa|MB/g, "")).not.toMatch(/[A-Za-z$!]/);
  });

  it("keeps its numbers", () => {
    expect(serverHindi("Incorrect code. 4 attempts left.")).toBe("कोड ग़लत है। 4 बार और कोशिश कर सकते हैं।");
    expect(serverHindi("Not enough points (40 left, 500 needed). Scan more boards to earn them.")).toBe("पॉइंट्स कम हैं: आपके पास 40 हैं, और 500 चाहिए।");
  });

  it("leaves one it doesn't know as it came, and every one as it came in English", () => {
    setLanguage("hi");
    expect(fromServer("Referral points are paused today.")).toBe("Referral points are paused today.");
    expect(messageFor(new ApiError("http", 400, "Incorrect code. 4 attempts left."))).toBe("कोड ग़लत है। 4 बार और कोशिश कर सकते हैं।");
    expect(messageFor(new ApiError("http", 429, ""))).toBe(t("errors.tooMany"));
    setLanguage("en");
    expect(messageFor(new ApiError("http", 400, "Incorrect code. 4 attempts left."))).toBe("Incorrect code. 4 attempts left.");
  });
});
