"use client";

import { fetchAccountApi } from "@/lib/account-api";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type Listing = { id: string; apartment: string; status: string };

export function DealHomeApartments({ accountMode, editHref }: { accountMode: boolean; editHref: string }) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function loadListings() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) { if (active) setLoading(false); return; }
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        const result = await response.json();
        if (!response.ok) { if (active) setLoading(false); return; }
        if (active) setListings((result.deals ?? [])
          .map((deal: Listing) => ({ id: deal.id, apartment: deal.apartment, status: deal.status }))
          .sort((left: Listing, right: Listing) => Number(left.apartment.toLocaleLowerCase("ru-RU").includes("студи")) - Number(right.apartment.toLocaleLowerCase("ru-RU").includes("студи"))));
      } catch {
        // Keep the rest of the deal home available if the listings endpoint is temporarily offline.
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadListings();
    return () => { active = false; };
  }, [accountMode]);

  return (
    <section aria-labelledby="other-apartments-title" className="rounded-sheet bg-canvas p-4 shadow-card">
      <h2 className="deal-home-section-title" id="other-apartments-title">Моя недвижимость</h2>
      <div className="mt-2 flex flex-col">
        {loading && <div aria-label="Загружаем квартиры" className="grid gap-2" role="status">
          <span className="sr-only">Загружаем квартиры…</span>
          {[0, 1].map((item) => <div aria-hidden="true" className="h-[56px] rounded-control deal-skeleton" key={item} />)}
        </div>}
        {!loading && listings.map((listing) => {
          const isStudio = listing.apartment.toLocaleLowerCase("ru-RU").includes("студи");
          const isOneBedroom = listing.apartment.toLocaleLowerCase("ru-RU").includes("однокомнат");
          const status = isOneBedroom ? "В процессе оформления" : isStudio ? "Выставлена на Авито" : listing.status === "completed" ? "Сдана" : "Сдается";
          return <ApartmentRow href={isStudio ? undefined : `${editHref.slice(0, editHref.lastIndexOf("&edit="))}&edit=${encodeURIComponent(listing.id)}`} key={listing.id} name={listing.apartment} status={status} />;
        })}
      </div>
      <Link className="deal-home-add-link mt-2 flex min-h-[52px] items-center justify-center rounded-control bg-surface text-secondary transition-colors hover:bg-secondary-action hover:text-brand" href={editHref}>
        Добавить квартиру
      </Link>
    </section>
  );
}

function ApartmentRow({ href, name, status }: { href?: string; name: string; status: string }) {
  const content = <>
      <span className="flex size-10 flex-none items-center justify-center rounded-control bg-[#F7F7F8] text-ink">
        <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M14 9C14 11.7614 11.7614 14 9 14C6.23858 14 4 11.7614 4 9C4 6.23858 6.23858 4 9 4C11.7614 4 14 6.23858 14 9Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /><path d="M13 13L19 19L22 15.9999M16.5 15.5L19.5 12.5" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-medium text-ink">{name}</p>
        <p className="deal-home-apartment-status mt-1 text-caption">{status}</p>
      </div>
      {href && <svg aria-hidden="true" className="size-6 flex-none text-ink" fill="none" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>}
    </>;
  return href
    ? <Link aria-label={`Открыть квартиру: ${name}`} className="flex min-h-[56px] items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-brand" href={href}>{content}</Link>
    : <div className="flex min-h-[56px] items-center gap-3 text-left">{content}</div>;
}
