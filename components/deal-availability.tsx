"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";

export const AVITO_RENTAL_SEARCH_URL = "https://www.avito.ru/rossiya/kvartiry/sdam";

type DealAvailability = {
  hasDeals: boolean | null;
  setHasDeals: (available: boolean | null) => void;
};

const DealAvailabilityContext = createContext<DealAvailability | null>(null);

export function DealAvailabilityProvider({ children }: { children: ReactNode }) {
  const [hasDeals, setHasDeals] = useState<boolean | null>(null);
  return <DealAvailabilityContext.Provider value={{ hasDeals, setHasDeals }}>{children}</DealAvailabilityContext.Provider>;
}

export function useDealAvailability() {
  const value = useContext(DealAvailabilityContext);
  if (!value) throw new Error("DealAvailabilityProvider is missing.");
  return value;
}

export function DealPrimaryAction({ chatHref }: { chatHref: string }) {
  const { hasDeals } = useDealAvailability();
  const className = "flex min-h-13 w-full items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed";

  if (hasDeals === false) {
    return <a className={className} href={AVITO_RENTAL_SEARCH_URL} rel="noreferrer" target="_blank">Найти квартиру в аренду</a>;
  }

  return <Link className={className} href={chatHref}>Оформить договор</Link>;
}
