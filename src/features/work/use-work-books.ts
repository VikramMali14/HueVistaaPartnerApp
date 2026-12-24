import { useSession } from "@/auth/session";

import { useEstimates, useRegister, useShops, useSites } from "./use-work";
import { hasShops, hasWorkBooks, todayInIndia } from "./words";

/**
 * What Home says about the painter's work: only the books they have — their own once the HueVistaa
 * team switched them on, the shops' once one has asked — so nothing is asked for that would be refused.
 */
export function useWorkBooks() {
  const { profile } = useSession();
  const books = hasWorkBooks(profile);
  const withShops = hasShops(profile);
  const register = useRegister(todayInIndia(), books);
  const estimates = useEstimates(books);
  const sites = useSites(books);
  const shops = useShops(withShops);
  const refetch = () =>
    Promise.all([...(books ? [register.refetch(), estimates.refetch(), sites.refetch()] : []), ...(withShops ? [shops.refetch()] : [])]);
  return { books, withShops, register, estimates, sites, shops, refetch };
}

export type WorkBooks = ReturnType<typeof useWorkBooks>;
