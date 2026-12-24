import { Platform } from "react-native";

/**
 * A field's box shows that it is being typed in. In the web preview the browser would draw a ring of
 * its own round the words inside it.
 */
export const noRing = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : null;
