import { render, screen, within } from "@testing-library/react-native";
import { Dimensions } from "react-native";

import { ToastProvider } from "@/components/ui";

import { PaymentCard } from "../PaymentCard";

const phone = Dimensions.get("window");
afterEach(() => Dimensions.set({ window: phone }));

async function card(width: number, fontScale: number) {
  Dimensions.set({ window: { ...phone, width, fontScale } });
  await render(
    <ToastProvider>
      <PaymentCard
        payment={{ id: "p1", amountPaise: 1_500_00, mode: "CASH", paidOn: "2026-11-23", painterStatus: "RECEIVED" }}
        shopName="Sharma Paints"
        busy={null}
        onReceived={() => undefined}
        onNotReceived={async () => true}
        onNote={async () => true}
      />
    </ToastProvider>,
  );
  return within(screen.getByTestId("payment-words"));
}

it.each([
  ["beside the amount on most phones", 360, 1, false],
  ["under it on a small one, so the amount isn't broken in two", 320, 1, true],
  ["under it with large text", 392, 1.3, true],
])("says that a payment arrived %s", async (_, width, fontScale, under) => {
  const words = await card(width, fontScale);
  expect(words.getByText("₹1,500")).toBeTruthy();
  expect(words.queryByText("Got it") !== null).toBe(under);
  expect(screen.getByText("Got it")).toBeTruthy();
});
