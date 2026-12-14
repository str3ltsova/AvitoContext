"use client";

import { isContractShared } from "@/lib/contract-stage";
import { fetchAccountApi } from "@/lib/account-api";
import { normalizeRussianUiText } from "@/lib/ui-text";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { RentalInfoPanel } from "@/components/rental-info-panel";
import type { ChatRole } from "@/lib/chat";

type Proposal = {
  id: string;
  deal_id?: string;
  clause: string;
  comment: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  resolved_at?: string | null;
  author_role?: ChatRole;
};

type Deal = { id: string; apartment: string; contract_status?: string };
const proposalsKey = "avito:contract-change-proposals";
const signingDocuments = [
  { name: "Договор найма квартиры", subtitle: "Основной документ", matches: (clause: string) => !/дополнительн|приложени|бронирован/i.test(clause) },
  { name: "Дополнительное соглашение", subtitle: "Будет подписано вместе с договором", matches: (clause: string) => /дополнительн|приложени/i.test(clause) },
  { name: "Соглашение о бронировании", subtitle: "Будет подписано вместе с договором", matches: (clause: string) => /бронирован/i.test(clause) },
];

export function TenantDocumentsWorkspace({ accountMode }: { accountMode: boolean }) {
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [deals, setDeals] = useState<Deal[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    let loaded: Proposal[] = [];
    let apiLoaded = false;
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (session) {
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (response.ok) {
          apiLoaded = true;
          const result = await response.json() as { deals?: Deal[] };
          const loadedDeals = result.deals ?? [];
          setDeals(loadedDeals);
          if (loadedDeals.some((deal) => isContractShared(deal.contract_status))) setLoading(false);
          await Promise.all(loadedDeals.map(async (deal) => {
            const historyResponse = await fetchAccountApi(`/api/deals/${encodeURIComponent(deal.id)}/contract-changes`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
            if (!historyResponse.ok) return;
            const historyResult = await historyResponse.json() as { proposals?: Proposal[] };
            loaded.push(...(historyResult.proposals ?? []).map((proposal) => ({ ...proposal, deal_id: deal.id })));
          }));
        }
      }
    } catch { /* Local demo history remains available without the account API. */ }

    if (loaded.length === 0 && !apiLoaded && !accountMode) {
      try { loaded = JSON.parse(localStorage.getItem(proposalsKey) ?? "[]") as Proposal[]; }
      catch { loaded = []; }
    }
    setProposals(loaded.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)));
    setLoading(false);
  }, [accountMode]);

  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    window.addEventListener("storage", refresh);
    window.addEventListener("contract-change-update", refresh);
    const interval = window.setInterval(refresh, 12000);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("contract-change-update", refresh);
      window.clearInterval(interval);
    };
  }, [load]);

  if (loading) return <div aria-label="Загружаем правки" className="h-24 rounded-sheet deal-skeleton" role="status" />;

  const availableDeals = deals.filter((deal) => isContractShared(deal.contract_status)
    || (deal.contract_status !== "prepared" && proposals.some((proposal) => proposal.deal_id === deal.id)));
  const ungroupedProposals = proposals.filter((proposal) => !proposal.deal_id || !deals.some((deal) => deal.id === proposal.deal_id));
  return <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5">
    {availableDeals.map((deal) => {
      const dealProposals = proposals.filter((proposal) => proposal.deal_id === deal.id);
      const hasSentDocuments = isContractShared(deal.contract_status) || dealProposals.length > 0;
      return <section aria-label="Документы по сделке" className="grid gap-3" key={deal.id}>
        {signingDocuments.map((document) => {
          const documentProposals = dealProposals.filter((proposal) => document.matches(proposal.clause));
          if (!hasSentDocuments && documentProposals.length === 0) return null;
          return <article className="rounded-sheet border border-line bg-canvas p-4" key={document.name}>
            <Link className="flex items-start gap-3 rounded-control transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={`/contract?role=tenant&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=document&document=${encodeURIComponent(document.name)}&readonly=1`}>
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-surface"><img alt="" className="size-5" src="/assets/footer-documents.svg" /></span>
              <span className="min-w-0 flex-1"><span className="block text-body font-medium leading-5">{document.name}</span><span className="block text-caption text-secondary">{document.subtitle}</span></span>
              <img alt="" aria-hidden="true" className="size-5 flex-none" src="/assets/icon-chevron.svg" />
            </Link>
            {documentProposals.length > 0 && <details className="group/history mt-3 border-t border-line pt-2">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-caption font-medium text-secondary [&::-webkit-details-marker]:hidden"><span>Правки · {documentProposals.length}</span><svg aria-hidden="true" className="size-5 flex-none transition-transform group-open/history:rotate-90" fill="none" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></summary>
              <div className="mt-2 grid gap-2">{documentProposals.map((proposal) => <div className="rounded-control bg-surface p-3" key={proposal.id}>
                <div className="flex items-start justify-between gap-2"><p className="text-[14px] font-medium text-ink">{normalizeRussianUiText(proposal.clause)}</p><span className={`flex-none text-[12px] ${proposal.status === "accepted" ? "text-[#166536]" : proposal.status === "rejected" ? "text-[#E84B4B]" : "text-secondary"}`}>{proposal.status === "accepted" ? "Подтверждено" : proposal.status === "rejected" ? "Отклонено" : "На рассмотрении"}</span></div>
                <p className="mt-1 whitespace-pre-wrap text-caption leading-5 text-secondary">{proposal.comment}</p>
                <p className="mt-2 text-[12px] text-secondary">{new Date(proposal.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</p>
              </div>)}</div>
            </details>}
          </article>;
        })}
      </section>;
    })}
    {ungroupedProposals.length > 0 && <section aria-label="Документы по сделке" className="grid gap-3">{signingDocuments.map((document) => {
      const documentProposals = ungroupedProposals.filter((proposal) => document.matches(proposal.clause));
      if (documentProposals.length === 0) return null;
      return <article className="rounded-sheet border border-line bg-canvas p-4" key={document.name}>
        <div className="flex items-start gap-3"><span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-surface"><img alt="" className="size-5" src="/assets/footer-documents.svg" /></span><span className="min-w-0 flex-1"><span className="block text-body font-medium leading-5">{document.name}</span><span className="block text-caption text-secondary">{document.subtitle}</span></span></div>
        <div className="mt-3 grid gap-2">{documentProposals.map((proposal) => <div className="rounded-control bg-surface p-3" key={proposal.id}><div className="flex items-start justify-between gap-2"><p className="text-[14px] font-medium text-ink">{normalizeRussianUiText(proposal.clause)}</p><span className={`flex-none text-[12px] ${proposal.status === "accepted" ? "text-[#166536]" : proposal.status === "rejected" ? "text-[#E84B4B]" : "text-secondary"}`}>{proposal.status === "accepted" ? "Подтверждено" : proposal.status === "rejected" ? "Отклонено" : "На рассмотрении"}</span></div><p className="mt-1 whitespace-pre-wrap text-caption leading-5 text-secondary">{proposal.comment}</p><p className="mt-2 text-[12px] text-secondary">{new Date(proposal.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</p></div>)}</div>
      </article>;
    })}</section>}
    {availableDeals.length === 0 && ungroupedProposals.length === 0 && <div className="flex flex-1 items-center justify-center"><RentalInfoPanel description="После загрузки договора и приложений они появятся здесь." icon="/assets/empty-documents.svg" title={<>Документов<br />пока нет</>} /></div>}
  </div>;
}
