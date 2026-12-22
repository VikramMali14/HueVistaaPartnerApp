import { AppState } from "react-native";

import { openWebPage } from "@/lib/open-web";

const mockOpen = jest.fn<Promise<{ type: string }>, [string, object]>();
jest.mock("expo-web-browser", () => ({
  WebBrowserResultType: { OPENED: "opened", CANCEL: "cancel" },
  openBrowserAsync: (url: string, options: object) => mockOpen(url, options),
}));

const listen = AppState.addEventListener as jest.Mock;
const remove = jest.fn();

beforeEach(() => {
  jest.clearAllMocks();
  listen.mockReturnValue({ remove });
});

/** Whether the app is in front of the person, as the phone tells it. */
const hear = (state: "active" | "background") => (listen.mock.calls[0] as [string, (state: string) => void])[1](state);

describe("opening the website", () => {
  it("opens a page of the main website by its path, and any other by its address", async () => {
    mockOpen.mockResolvedValue({ type: "opened" });
    await openWebPage("/legal/terms");
    await openWebPage("https://painter.huevistaa.com/register");
    expect(mockOpen.mock.calls.map(([url]) => url)).toEqual([expect.stringMatching(/^https?:.*\/legal\/terms$/), "https://painter.huevistaa.com/register"]);
    expect(listen).not.toHaveBeenCalled();
  });

  it("on Android, changes the page once the browser lies over the app, and only that once", async () => {
    mockOpen.mockResolvedValue({ type: "opened" });
    const onAway = jest.fn();
    await openWebPage("/legal/terms", onAway);
    expect(onAway).not.toHaveBeenCalled();
    hear("background");
    expect(onAway).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it("on an iPhone, where the browser lies inside the app, changes it when that is closed", async () => {
    let close = (_: { type: string }) => {};
    mockOpen.mockReturnValue(new Promise((resolve) => (close = resolve)));
    const onAway = jest.fn();
    const opened = openWebPage("/legal/terms", onAway);
    expect(onAway).not.toHaveBeenCalled();
    close({ type: "cancel" });
    await opened;
    expect(onAway).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalled();
  });

  it("changes nothing when no browser opens, and throws nothing", async () => {
    mockOpen.mockRejectedValue(new Error("No browser"));
    const onAway = jest.fn();
    await openWebPage("/legal/terms", onAway);
    expect(onAway).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
  });
});
