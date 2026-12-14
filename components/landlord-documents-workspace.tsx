"use client";

import { isContractShared } from "@/lib/contract-stage";
import { fetchAccountApi } from "@/lib/account-api";
import { normalizeRussianUiText } from "@/lib/ui-text";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { ChatRole } from "@/lib/chat";
import { CONTRACT_AWAITING_SIGNATURE, getContractSignatureNotificationStorageKey, getContractStageStorageKey } from "@/lib/contract-stage";

type Deal = { id: string; apartment: string; district?: string; contract_status?: string };
type Proposal = { id: string; deal_id?: string; clause: string; comment: string; status: "pending" | "accepted" | "rejected"; created_at: string; author_role?: ChatRole };
const proposalsKey = "avito:contract-change-proposals";
const documents = [
  ["Договор найма квартиры", "Основной документ"],
  ["Дополнительное соглашение", "Изменения к договору"],
  ["Акт приема-передачи", "Передача квартиры"],
  ["Опись имущества", "Имущество в квартире"],
  ["Подтверждения оплаты", "Платежи по договору"],
  ["Полномочия арендодателя", "Право сдавать квартиру"],
];
const signingDocuments = [
  ["Договор найма квартиры", "Основной документ"],
  ["Дополнительное соглашение", "Будет подписано вместе с договором"],
  ["Соглашение о бронировании", "Будет подписано вместе с договором"],
];

export function LandlordDocumentsWorkspace({ accountMode }: { accountMode: boolean }) {
  const [deals, setDeals] = useState<Deal[]>([]);
  const [isLoading, setIsLoading] = useState(accountMode);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [signatureDealId, setSignatureDealId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    let loadedDeals: Deal[] = [];
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (session) {
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (response.ok) {
          const result = await response.json();
          loadedDeals = (result.deals ?? []).map((deal: Deal) => ({ id: deal.id, apartment: deal.apartment, district: deal.district, contract_status: deal.contract_status }))
            .sort((a: Deal, b: Deal) => Number(a.apartment.toLocaleLowerCase("ru-RU").includes("студи")) - Number(b.apartment.toLocaleLowerCase("ru-RU").includes("студи")));
          if (loadedDeals.length) {
            setDeals(loadedDeals);
            setIsLoading(false);
          }
          const all: Proposal[] = [];
          await Promise.all(loadedDeals.map(async (deal) => {
            const proposalResponse = await fetchAccountApi(`/api/deals/${encodeURIComponent(deal.id)}/contract-changes`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
            if (!proposalResponse.ok) return;
            const result = await proposalResponse.json();
            all.push(...(result.proposals ?? []).map((proposal: Proposal) => ({ ...proposal, deal_id: deal.id })));
          }));
          setProposals(all.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)));
        }
      }
    } catch { /* Local demo documents stay usable when the account API is unavailable. */ }
    if (loadedDeals.length === 0 && !accountMode) loadedDeals = [{ id: "demo", apartment: "Лесная улица, 8, кв. 24", district: "Санкт-Петербург" }];
    setDeals(loadedDeals);
    setIsLoading(false);
    if (loadedDeals.length === 0 && accountMode) {
      setProposals([]);
    } else if (loadedDeals[0]?.id === "demo") {
      try { setProposals(JSON.parse(localStorage.getItem(proposalsKey) ?? "[]") as Proposal[]); }
      catch { setProposals([]); }
    } else if (loadedDeals.length === 0 || loadedDeals[0]?.id === "demo") {
      try {
        const local = JSON.parse(localStorage.getItem(proposalsKey) ?? "[]") as Proposal[];
        if (local.length) setProposals((current) => [...current, ...local].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)));
      } catch { /* Ignore malformed optional demo data. */ }
    }
  }, []);

  useEffect(() => {
    void load();
    const refresh = () => { void load(); };
    const interval = window.setInterval(refresh, 10000);
    window.addEventListener("focus", refresh);
    window.addEventListener("contract-change-update", refresh);
    window.addEventListener("deal-notification-update", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("contract-change-update", refresh);
      window.removeEventListener("deal-notification-update", refresh);
    };
  }, [load]);

  useEffect(() => {
    const syncSignatureDeal = () => {
      try {
        const notification = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { deal_id?: string | null; kind?: string } | null;
        const stage = window.localStorage.getItem(getContractStageStorageKey(accountMode));
        setSignatureDealId(notification?.kind === "signature_sent" || stage === CONTRACT_AWAITING_SIGNATURE ? notification?.deal_id ?? null : null);
      } catch { setSignatureDealId(null); }
    };
    syncSignatureDeal();
    window.addEventListener("storage", syncSignatureDeal);
    window.addEventListener("contract-ready-update", syncSignatureDeal);
    return () => {
      window.removeEventListener("storage", syncSignatureDeal);
      window.removeEventListener("contract-ready-update", syncSignatureDeal);
    };
  }, [accountMode]);

  const decide = async (proposal: Proposal, status: "accepted" | "rejected") => {
    setBusyId(proposal.id);
    setError("");
    try {
      const deal = deals.find((item) => item.id === proposal.deal_id);
      if (deal && deal.id !== "demo") {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) throw new Error("Войдите в аккаунт, чтобы сохранить решение.");
        const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(deal.id)}/contract-changes`, { method: "PATCH", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ proposalId: proposal.id, status }) });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Не удалось сохранить решение.");
      } else {
        const local = JSON.parse(localStorage.getItem(proposalsKey) ?? "[]") as Proposal[];
        localStorage.setItem(proposalsKey, JSON.stringify(local.map((item) => item.id === proposal.id ? { ...item, status, resolved_at: new Date().toISOString() } : item)));
        window.dispatchEvent(new Event("contract-change-update"));
      }
      await load();
      const remaining = proposals.some((item) => item.id !== proposal.id && item.status === "pending");
      if (!remaining) {
        const stageKey = getContractStageStorageKey(accountMode);
        const signatureNotice = JSON.parse(localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { kind?: string; deal_id?: string | null } | null;
        if (signatureNotice?.kind === "signature_sent" && signatureNotice.deal_id) localStorage.setItem(stageKey, CONTRACT_AWAITING_SIGNATURE);
        else localStorage.removeItem(stageKey);
        window.dispatchEvent(new Event("storage"));
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось сохранить решение.");
    } finally { setBusyId(""); }
  };

  const pending = proposals
    .filter((proposal) => proposal.status === "pending" && proposal.author_role !== "landlord")
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const pendingAddresses = [...new Set(pending.map((proposal) => {
    const deal = deals.find((item) => item.id === proposal.deal_id) ?? deals[0];
    return formatDealAddress(deal);
  }).filter(Boolean))];
  if (isLoading) return <div aria-label="Загружаем квартиры" className="mx-auto grid max-w-3xl gap-3" role="status">
    <span className="sr-only">Загружаем квартиры…</span>
    <div aria-hidden="true" className="h-[88px] rounded-sheet deal-skeleton" />
    <div aria-hidden="true" className="h-[88px] rounded-sheet deal-skeleton" />
  </div>;

  return <div className="mx-auto max-w-3xl">
    {pending.length > 0 && <section aria-labelledby="incoming-changes-title" className="mb-6 rounded-sheet border border-[#F2F1F0] bg-canvas p-4 shadow-card">
      <h2 className="text-[20px] font-medium leading-7" id="incoming-changes-title">Правки по договору</h2>
      <p className="mt-1 text-caption text-secondary">
        <span className="block">Новые предложения от Анны Смирновой</span>
        <span className="block">по объекту аренды: {pendingAddresses.join("; ")}</span>
        <span className="mt-1 block">Подтвердите или отклоните каждое.</span>
      </p>
      {error && <p className="mt-3 text-caption text-[#E84B4B]" role="alert">{error}</p>}
      <div className="mt-3 grid gap-3">
        {pending.map((proposal) => {
          return <ProposalCard key={proposal.id} proposal={proposal} busy={busyId === proposal.id} onDecide={decide} />;
        })}
      </div>
    </section>}
    <div className="grid gap-3">
      {deals.map((deal, index) => {
        const address = parseDealAddress(deal.district);
        const dealProposals = proposals.filter((proposal) => proposal.deal_id === deal.id || (!proposal.deal_id && index === 0));
        const isFillerStudio = deal.apartment.toLocaleLowerCase("ru-RU").includes("студи");
        const isSigningDeal = accountMode && (signatureDealId === deal.id || deal.contract_status === "prepared" || isContractShared(deal.contract_status));
        const availableDocuments = accountMode
          ? isSigningDeal ? signingDocuments.map(([name, status]) => ({ name, status, history: documentHistory(name, dealProposals) })) : []
          : documents.map(([name, status]) => ({ name, status, history: documentHistory(name, dealProposals) })).filter(({ history }) => history.length > 0);
        const apartmentContent = <>
          <img alt={`Квартира «${deal.apartment}»`} className="size-16 flex-none rounded-control object-cover" height={64} src={isFillerStudio ? "/assets/studio-apartment.png" : "/assets/apartment-photo.png"} width={64} />
          <span className="min-w-0 flex-1">
            <span className="block text-body font-medium text-ink">{deal.apartment}</span>
            <span className="mt-1 block text-caption text-secondary">{address.city}</span>
            <span className="block text-caption text-secondary">{address.street}</span>
            {(address.floor || address.area) && <span className="mt-1 block text-[12px] text-secondary">{[address.floor && `Этаж ${address.floor}`, address.area && `${address.area} м²`].filter(Boolean).join(" · ")}</span>}
          </span>
        </>;
        if (isFillerStudio && availableDocuments.length === 0) return <article className="flex items-center gap-3 rounded-sheet border border-line bg-canvas p-3 shadow-card" key={deal.id}>{apartmentContent}</article>;
        return <details className="group/apartment rounded-sheet border border-line bg-canvas shadow-card" key={deal.id}>
        <summary className="flex cursor-pointer list-none items-center gap-3 p-3 [&::-webkit-details-marker]:hidden">
          {apartmentContent}
          <ExpandChevron group="apartment" />
        </summary>
        <div className="grid gap-2 px-4 pb-4">
          {availableDocuments.map(({ name, status, history }) => {
            const documentHref = accountMode
              ? `/contract?role=landlord&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=document&document=${encodeURIComponent(name)}&readonly=1`
              : `/contract?role=landlord&step=document&document=${encodeURIComponent(name)}&readonly=1`;
            return <article className="flex items-start gap-3 rounded-[16px] border border-line p-3" key={name}>
            <div className="min-w-0 flex-1">
              <Link className="flex items-start gap-3 rounded-control transition-colors hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={documentHref}>
                <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-surface"><img alt="" className="size-5" src="/assets/footer-documents.svg" /></span>
                <span className="min-w-0 flex-1"><span className="block text-body font-medium leading-5">{name}</span><span className="block text-caption text-secondary">{status}</span></span>
                <img alt="" aria-hidden="true" className="size-5 flex-none" src="/assets/icon-chevron.svg" />
              </Link>
              {history.length > 0 && <details className="group/history mt-3 border-t border-line pt-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-caption font-medium text-secondary [&::-webkit-details-marker]:hidden"><span>История правок · {history.length}</span><ExpandChevron group="history" /></summary>
                <div className="mt-2 grid gap-2">{history.map((proposal) => <div className="rounded-control bg-surface p-2" key={proposal.id}>
                  <div className="flex items-start justify-between gap-2"><p className="text-[12px] font-medium text-ink">{normalizeRussianUiText(proposal.clause)}</p><span className={`flex-none text-[11px] ${proposal.status === "accepted" ? "text-[#166536]" : proposal.status === "rejected" ? "text-[#E84B4B]" : "text-secondary"}`}>{proposal.status === "accepted" ? "Подтверждено" : proposal.status === "rejected" ? "Отклонено" : "На рассмотрении"}</span></div>
                  <p className="mt-1 whitespace-pre-wrap text-[12px] leading-4 text-secondary">{proposal.comment}</p><p className="mt-1 text-[11px] text-secondary">Анна Смирнова · {new Date(proposal.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</p>
                </div>)}</div>
              </details>}
            </div>
          </article>;
          })}
        </div>
      </details>;
      })}
    </div>
  </div>;
}

function parseDealAddress(value?: string) {
  if (!value) return { city: "", street: "", floor: "", area: "" };
  const [version, city, street, floor, area] = value.split("|");
  if (version === "v2") return { city: city?.replaceAll("|", " ") ?? "", street: street?.replaceAll("|", " ") ?? "", floor: floor ?? "", area: area ?? "" };
  return { city: value, street: "", floor: "", area: "" };
}

function formatDealAddress(deal?: Deal) {
  if (!deal) return "";
  const address = parseDealAddress(deal.district);
  return [address.city, address.street || deal.apartment].filter(Boolean).join(", ");
}

function documentHistory(name: string, proposals: Proposal[]) {
  if (name === "Договор найма квартиры") return proposals;
  if (name === "Дополнительное соглашение") return proposals.filter((proposal) => /дополнительн|соглашени|приложени/i.test(proposal.clause));
  return proposals.filter((proposal) => name === "Акт приема-передачи" ? /акт|передач/i.test(proposal.clause) : name === "Опись имущества" ? /имущество|опись/i.test(proposal.clause) : name === "Подтверждения оплаты" ? /оплат|плат[её]ж/i.test(proposal.clause) : /полномоч|представител/i.test(proposal.clause));
}

function ExpandChevron({ group }: { group: "apartment" | "history" }) {
  const rotation = group === "apartment" ? "group-open/apartment:rotate-90" : "group-open/history:rotate-90";
  return <svg aria-hidden="true" className={`size-5 flex-none text-ink transition-transform ${rotation}`} fill="none" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}

function ProposalCard({ proposal, busy, onDecide }: { proposal: Proposal; busy: boolean; onDecide: (proposal: Proposal, status: "accepted" | "rejected") => void }) {
  return <article className="rounded-[16px] border border-line p-3">
    <div className="flex items-start justify-between gap-2"><h3 className="text-[14px] font-medium text-ink">{normalizeRussianUiText(proposal.clause)}</h3><span className="flex-none text-[12px] text-secondary">На рассмотрении</span></div>
    <p className="mt-2 whitespace-pre-wrap text-[14px] leading-5 text-ink">{proposal.comment}</p>
    <p className="mt-2 text-[12px] text-secondary">{new Date(proposal.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</p>
    <div className="mt-3 grid grid-cols-2 gap-2">
      <button className="min-h-10 rounded-control bg-[#FFF6F6] px-2 text-[14px] font-medium text-[#E84B4B] disabled:opacity-50" disabled={busy} onClick={() => onDecide(proposal, "rejected")} type="button">Отклонить</button>
      <button className="min-h-10 rounded-control bg-[#F2FFF6] px-2 text-[14px] font-medium text-[#166536] disabled:opacity-50" disabled={busy} onClick={() => onDecide(proposal, "accepted")} type="button">Подтвердить</button>
    </div>
  </article>;
}
