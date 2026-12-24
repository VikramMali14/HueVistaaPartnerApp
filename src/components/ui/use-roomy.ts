import { useWindowDimensions } from "react-native";

/** The narrowest screen, in the text's own measure, that is as wide as most phones'. */
const ROOMY = 350;

/** Below this a column can be narrower than one long word, or than a phone number. */
const TIGHT = 260;

export const isRoomy = (width: number, fontScale: number) => width / fontScale >= ROOMY;
export const isTight = (width: number, fontScale: number) => width / fontScale < TIGHT;

/** False on an old, small phone (320 wide), and on any phone set to large text: words need more of a line there. */
export function useRoomy(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return isRoomy(width, fontScale);
}

/** True on a small phone set to large text, and on most set to the largest: words need the whole line there. */
export function useTight(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return isTight(width, fontScale);
}
