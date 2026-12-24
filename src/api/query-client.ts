import NetInfo from "@react-native-community/netinfo";
import { MutationCache, QueryCache, QueryClient, focusManager, onlineManager } from "@tanstack/react-query";
import { AppState, Platform } from "react-native";

import { isApiError, isRetryable } from "./errors";

/** A failure that isn't the server's answer or a dropped connection is a fault in the app. */
const reportFault = (where: string) => (error: unknown) => {
  if (!isApiError(error) && __DEV__) console.warn(`[${where}]`, error);
};

/**
 * True while a failed read is worth asking again, and only while the phone has a connection: without
 * one there is nothing to wait for, and the page says so at once. Twice more, but only once after an
 * answer that never came in time: that try alone kept the person waiting for 20 seconds.
 */
export function mayAskAgain(failures: number, error: unknown): boolean {
  const late = isApiError(error) && error.kind === "timeout";
  return failures < (late ? 1 : 2) && onlineManager.isOnline();
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: reportFault("query") }),
  mutationCache: new MutationCache({ onError: reportFault("mutation") }),
  defaultOptions: {
    queries: {
      // Patchy 4G: try twice more, but only when trying again could help.
      retry: (failures, error) => mayAskAgain(failures, error) && isRetryable(error),
      staleTime: 30_000,
      // Left to itself the library waits, without a word, for a phone with no connection to have one
      // again: a page would stay grey. Asked anyway, the page says there is no connection, keeps
      // whatever it had, and fills by itself once there is one.
      networkMode: "always",
      refetchOnReconnect: true,
    },
    mutations: {
      // Never silently repeat something that may have changed state (or spent money).
      retry: false,
    },
  },
});

/**
 * Tell React Query when the phone goes online/offline and when the app comes back to
 * the foreground, so data refreshes then. Call once from the root layout.
 */
export function connectQueryClientToApp(): () => void {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => setOnline(state.isConnected !== false)),
  );
  const sub = AppState.addEventListener("change", (status) => {
    if (Platform.OS !== "web") focusManager.setFocused(status === "active");
  });
  return () => sub.remove();
}
