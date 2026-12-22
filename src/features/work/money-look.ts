import type { SiteMoneyCategory, SiteMoneyMode } from "@/api/endpoints/work";
import type { IconName } from "@/components/ui";
import type { Hue } from "@/theme";

/** A picture for what a site's money was for. Money that came in is green; what was spent has its thing's own. */
export const CATEGORY_LOOK: Record<SiteMoneyCategory, { icon: IconName; hue: Hue }> = {
  ADVANCE: { icon: "money-in", hue: "customers" },
  PART: { icon: "money-in", hue: "customers" },
  FINAL: { icon: "money-in", hue: "customers" },
  MATERIAL: { icon: "paint", hue: "points" },
  LABOUR: { icon: "labour", hue: "team" },
  TRANSPORT: { icon: "truck", hue: "estimates" },
  FOOD: { icon: "food", hue: "sites" },
  OTHER: { icon: "money-out", hue: "plain" },
};

export const MODE_ICON: Record<SiteMoneyMode, IconName> = { CASH: "cash", UPI: "mobile", BANK: "bank", OTHER: "rupee" };
