import { useRouter, type Href } from "expo-router";

/** Where a claim leaves to, a board's or a referral's: back to the camera, or Home. */
export function useLeaveClaim() {
  const router = useRouter();
  const to = (href: Href) => {
    if (router.canDismiss()) router.dismissTo(href);
    else router.replace(href);
  };
  return { scanAnother: () => to("/painter/scan"), done: () => to("/painter") };
}
