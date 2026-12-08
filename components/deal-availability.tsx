"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import Link from "next/link";
import type { ChatRole } from "@/lib/chat";

export const AVITO_RENTAL_SEARCH_URL = "https://www.avito.ru/rossiya/kvartiry/sdam";

type DealAvailability = {
  loading: boolean;
  setLoading: (loading: boolean) => void;
  accountRole: ChatRole | null;
  setAccountRole: (role: ChatRole | null) => void;
  hasDeals: boolean | null;
  setHasDeals: (available: boolean | null) => void;
};

const DealAvailabilityContext = createContext<DealAvailability | null>(null);

export function DealAvailabilityProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [accountRole, setAccountRole] = useState<ChatRole | null>(null);
  const [hasDeals, setHasDeals] = useState<boolean | null>(null);
  return <DealAvailabilityContext.Provider value={{ loading, setLoading, accountRole, setAccountRole, hasDeals, setHasDeals }}>{children}</DealAvailabilityContext.Provider>;
}

export function useDealAvailability() {
  const value = useContext(DealAvailabilityContext);
  if (!value) throw new Error("DealAvailabilityProvider is missing.");
  return value;
}

function DealActionPlaceholder() {
  return <div aria-hidden="true" className="min-h-13 w-full rounded-button deal-skeleton" />;
}

export function DealPrimaryAction({ chatHref }: { chatHref: string }) {
  const { hasDeals, loading } = useDealAvailability();
  const className = "flex min-h-13 w-full items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed";

  if (loading) return <DealActionPlaceholder />;
  if (hasDeals === null) return null;

  if (hasDeals === false) {
    return <a className={className} href={AVITO_RENTAL_SEARCH_URL} rel="noreferrer" target="_blank">Найти квартиру в аренду</a>;
  }

  return <Link className={className} href={chatHref}>Оформить договор</Link>;
}

export function AddListingLink({ href }: { href: string }) {
  const { accountRole, loading } = useDealAvailability();
  if (!loading && accountRole !== "landlord") return null;

  return (
    <div className="mx-auto w-full max-w-7xl px-gutter pb-2 pt-2 @md:px-8 @md:pb-4 @lg:px-12">
      {loading ? <DealActionPlaceholder /> : (
        <Link className="flex min-h-13 items-center justify-center rounded-button bg-secondary-action px-6 py-3 text-button font-medium text-brand" href={href}>Добавить объявление</Link>
      )}
    </div>
  );
}
