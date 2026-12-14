"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { RentalInfoPanel } from "@/components/rental-info-panel";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { ChatRole } from "@/lib/chat";
import { getActiveDealIdStorageKey } from "@/lib/contract-stage";

type TabState = "loading" | "empty" | "ready" | "error" | "signedOut";
type RentalDeal = {
  id: string;
  apartment?: string;
  photo_urls?: string[];
  tenant_id: string | null;
  service_status: string;
  contract_status?: string;
  current_stage?: string;
  move_in?: string;
};
type RentalAccount = { userId: string; role?: ChatRole; deals: RentalDeal[]; selectedDealId: string | null };
const RentalAccountContext = createContext<RentalAccount | null>(null);

export function useRentalAccount() {
  return useContext(RentalAccountContext);
}

const emptyCopy = {
  documents: {
    title: <>Документов<br />пока нет</>,
    description: "После подключения аренды здесь появится список договора и приложений к нему.",
    image: "/assets/empty-documents.svg",
  },
  plan: {
    title: "Плана пока нет",
    description: "После подключения аренды здесь появятся этапы переезда и личный чек-лист.",
    image: "/assets/empty-plan.svg",
  },
};

export function RentalTabContent({ active, accountMode, previewEmpty, dealsHref, role, children }: {
  active: keyof typeof emptyCopy;
  accountMode: boolean;
  previewEmpty: boolean;
  dealsHref: string;
  role: ChatRole;
  children: ReactNode;
}) {
  const [state, setState] = useState<TabState>(accountMode ? "loading" : "ready");
  const [account, setAccount] = useState<RentalAccount | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!accountMode || previewEmpty) return;
    const controller = new AbortController();

    async function load() {
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (controller.signal.aborted) return;
        if (!session) {
          setState("signedOut");
          return;
        }
        const response = await fetchAccountApi("/api/deals", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        if (response.status === 401) {
          setState("signedOut");
          return;
        }
        if (!response.ok) throw new Error("Unable to load deals");
        const { deals, role: accountRole } = await response.json() as { deals: RentalDeal[]; role?: ChatRole };
        if (!controller.signal.aborted) {
          let selectedDealId = new URLSearchParams(window.location.search).get("deal");
          if (active === "plan" && !selectedDealId) {
            try { selectedDealId = localStorage.getItem(getActiveDealIdStorageKey(accountMode)); }
            catch { /* The plan can use the current paid deal without local storage. */ }
          }
          setAccount({ userId: session.user.id, role: accountRole, deals, selectedDealId });
          setState(role === "landlord" ? (deals.length ? "ready" : "empty") : (deals.some((deal) => deal.tenant_id && deal.service_status === "connected") ? "ready" : "empty"));
        }
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }

    void load();
    return () => controller.abort();
  }, [accountMode, active, previewEmpty, retry, role]);

  const current = previewEmpty ? "empty" : state;
  if (current === "ready") return <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col">
    <RentalAccountContext.Provider value={account}>{children}</RentalAccountContext.Provider>
  </div>;
  if (current === "loading") {
    const placeholderHeight = active === "documents" && role === "landlord" ? "h-[88px]" : "h-24";
    return (
      <div role="status" className="mx-auto grid max-w-3xl gap-3">
        <span className="sr-only">Загружаем данные аренды…</span>
        <div aria-hidden="true" className={`${placeholderHeight} rounded-sheet deal-skeleton`} />
        <div aria-hidden="true" className={`${placeholderHeight} rounded-sheet deal-skeleton`} />
      </div>
    );
  }

  const copy = emptyCopy[active];
  const actionClass = "mt-5 inline-flex min-h-11 items-center justify-center rounded-button bg-secondary-action px-5 text-button-small font-medium text-brand";

  if (current === "empty") {
    return (
      <div className="mx-auto flex min-h-full max-w-3xl flex-col items-center justify-center">
        <RentalInfoPanel description={copy.description} icon={copy.image} tintIcon title={copy.title}>
          <Link className="mt-4 inline-flex min-h-11 w-full max-w-[297px] items-center justify-center rounded-button bg-secondary-action px-5 text-button font-medium text-brand" href={dealsHref}>
            К сделкам
          </Link>
        </RentalInfoPanel>
      </div>
    );
  }

  return (
    <section className="mx-auto flex min-h-full max-w-sm flex-col items-center justify-center px-4 py-8 text-center">
      <span className="mb-4 grid size-14 place-items-center rounded-sheet bg-surface">
        <img alt="" className="size-7" src={copy.image} />
      </span>
      <h2 className="text-heading-small font-medium">
        {current === "error" ? "Не удалось загрузить данные" : "Войдите в аккаунт"}
      </h2>
      <p className="mt-2 text-body leading-5 text-secondary">
        {current === "error" ? "Проверьте соединение и попробуйте еще раз." : "После входа здесь будут данные вашей аренды."}
      </p>
      {current === "error" ? (
        <button className={actionClass} onClick={() => { setState("loading"); setRetry(retry + 1); }} type="button">Попробовать еще раз</button>
      ) : (
        <Link className={actionClass} href="/auth">Войти</Link>
      )}
    </section>
  );
}
