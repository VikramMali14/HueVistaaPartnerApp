import { useWindowDimensions } from "react-native";

/** The narrowest screen, in the text's own measure, that is as wide as most phones'. */
const ROOMY = 350;

/** False on an old, small phone (320 wide), and on any phone set to large text: words need more of a line there. */
export function useRoomy(): boolean {
  const { width, fontScale } = useWindowDimensions();
  return width / fontScale >= ROOMY;
}
