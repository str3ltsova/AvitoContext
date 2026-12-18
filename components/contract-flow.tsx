"use client";

import { RentalAssistant } from "@/components/rental-assistant";
import { ProfileAvatar } from "@/components/profile-avatar";

import contractPages from "@/lib/contract-template.json";
import { fetchAccountApi } from "@/lib/account-api";
import { normalizeRussianUiText } from "@/lib/ui-text";
import { findContractMismatches, rentalConditions, repairClause } from "@/lib/contract-review";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import type { ChatRole } from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { CONTRACT_AWAITING_SIGNATURE, CONTRACT_CHANGES_PENDING, CONTRACT_GOSKEY_SIGNING, CONTRACT_LANDLORD_SIGNED, CONTRACT_SIGNED, CONTRACT_TENANT_SIGNED, getActiveDealIdStorageKey, getContractReadyStorageKey, getContractSignatureNotificationStorageKey, getContractStageStorageKey, mergeContractSignatureStatus } from "@/lib/contract-stage";

export type ContractView = "terms" | "full-terms" | "suggest-changes" | "document" | "prepare-documents" | "generating" | "goskey" | "goskey-waiting" | "goskey-complete" | "payment";
// Keep sections together even when they continue onto the next page.
const contractSections = (() => {
  let section = 1;
  return contractPages.map((paragraphs) => {
    const groups: { section: number; paragraphs: string[] }[] = [];
    for (const paragraph of paragraphs) {
      const heading = paragraph.match(/^([1-9])\. /);
      if (heading) section = Number(heading[1]);
      let group = groups[groups.length - 1];
      if (!group || group.section !== section) {
        group = { section, paragraphs: [] };
        groups.push(group);
      }
      group.paragraphs.push(paragraph);
    }
    return groups;
  });
})();

type DocumentSection = 1 | 2 | 3 | 5 | 8 | 9;
type DocumentHighlight = { section: DocumentSection };
type ContractProposal = { id: string; clause: string; comment: string; status: "pending" | "accepted" | "rejected"; created_at: string; resolved_at?: string | null; author_role?: ChatRole };
const localContractProposalsKey = "avito:contract-change-proposals";

async function postWithFreshSession(path: string, body: Record<string, unknown>) {
  const supabase = getSupabaseBrowserClient();
  let { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    const refreshed = await supabase.auth.refreshSession();
    session = refreshed.data.session;
  }
  if (!session) throw new Error("Сессия истекла. Войдите в аккаунт и попробуйте снова.");

  const send = (accessToken: string) => fetchAccountApi(path, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  let response = await send(session.access_token);
  if (response.status === 401) {
    const refreshed = await supabase.auth.refreshSession();
    if (!refreshed.data.session) throw new Error("Сессия истекла. Войдите в аккаунт и попробуйте снова.");
    response = await send(refreshed.data.session.access_token);
  }
  if (response.status === 401) throw new Error("Сессия истекла. Войдите в аккаунт и попробуйте снова.");

  const result = await response.json() as { error?: string; contract_status?: string };
  if (!response.ok) throw new Error(result.error ?? "Не удалось выполнить действие через Госключ.");
  return result;
}

export function ContractFlow({ backHref, role, accountMode = false, initialView, initialPage = 1, initialDocumentTitle = "Договор найма жилого помещения", readOnly = false }: { backHref: string; role: ChatRole; accountMode?: boolean; responsive?: boolean; initialView?: ContractView; initialPage?: number; initialDocumentTitle?: string; readOnly?: boolean }) {
  const router = useRouter();
  const [view, setViewState] = useState<ContractView>(initialView ?? (role === "landlord" ? "prepare-documents" : "terms"));
  const [documentPage, setDocumentPageState] = useState(initialPage);
  const documentPageRef = useRef(initialPage);
  const [consent, setConsent] = useState(false);
  const [documentTitle, setDocumentTitle] = useState(initialDocumentTitle);
  const [documentReturnView, setDocumentReturnView] = useState<ContractView>(role === "landlord" ? "prepare-documents" : "full-terms");
  const [documentHighlight, setDocumentHighlight] = useState<DocumentHighlight | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyAfterSubmit, setHistoryAfterSubmit] = useState(false);
  const [conditionsCorrected, setConditionsCorrected] = useState(false);
  const [contractDealId, setContractDealId] = useState<string | null>(null);
  const [dealResolved, setDealResolved] = useState(!accountMode);
  const [proposalHistory, setProposalHistory] = useState<ContractProposal[]>([]);
  const [proposalHistoryDealId, setProposalHistoryDealId] = useState<string | null>(null);
  const [proposalError, setProposalError] = useState("");
  const [proposalBusy, setProposalBusy] = useState(false);
  const [signatureSent, setSignatureSent] = useState(false);
  const [signatureSending, setSignatureSending] = useState(false);
  const [signatureError, setSignatureError] = useState("");
  const [confirmMismatchOpen, setConfirmMismatchOpen] = useState(false);
  const [govKeyHelpOpen, setGovKeyHelpOpen] = useState(false);
  useEffect(() => {
    if (!govKeyHelpOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setGovKeyHelpOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [govKeyHelpOpen]);
  const [tenantSigning, setTenantSigning] = useState(false);
  const [tenantSignError, setTenantSignError] = useState("");
  const [govKeyBusy, setGovKeyBusy] = useState(false);
  const [govKeyError, setGovKeyError] = useState("");
  const [govKeyStatus, setGovKeyStatus] = useState("signing");
  const [paymentMethod, setPaymentMethod] = useState("wallet");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [rentAmount, setRentAmount] = useState(45000);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [proposalReturnView, setProposalReturnView] = useState<"terms" | "full-terms" | "document">("terms");
  const [selectedClause, setSelectedClause] = useState("");
  const [proposalComment, setProposalComment] = useState("");
  const touchStartX = useRef<number | null>(null);
  const initialSigningStarted = useRef(false);

  useEffect(() => {
    if (view !== "generating") return;
    let active = true;
    async function prepareContract() {
      try {
        if (accountMode) {
          if (!contractDealId) throw new Error("Не удалось определить сделку для договора.");
          await postWithFreshSession(`/api/deals/${encodeURIComponent(contractDealId)}/notifications`, { event: "contract_prepared" });
        }
        if (active) setView("document");
      } catch (error) {
        if (!active) return;
        setSignatureError(error instanceof Error ? error.message : "Не удалось подготовить договор.");
        setView("prepare-documents");
      }
    }
    const timeout = window.setTimeout(() => void prepareContract(), 1500);
    return () => { active = false; window.clearTimeout(timeout); };
  }, [view, accountMode, contractDealId]);

  useEffect(() => {
    let active = true;
    const resolveDeal = async () => {
      try {
        const requestedDeal = new URLSearchParams(window.location.search).get("deal");
        if (requestedDeal) {
          if (active) setContractDealId(requestedDeal);
          return;
        }
        const savedDealId = window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
        if (savedDealId) {
          if (active) {
            setContractDealId(savedDealId);
            const params = new URLSearchParams(window.location.search);
            params.set("deal", savedDealId);
            router.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
          }
          return;
        }
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        const localNotice = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { deal_id?: string | null; kind?: string } | null;
        let dealId = localNotice?.kind === "signature_sent" ? localNotice.deal_id ?? undefined : undefined;
        if (!session) {
          if (dealId && active) {
            setContractDealId(dealId);
            window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), dealId);
            const params = new URLSearchParams(window.location.search);
            params.set("deal", dealId);
            router.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
          }
          return;
        }
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        const result = response.ok ? await response.json() as { deals?: { id: string; tenant_id?: string | null; service_status?: string; apartment?: string }[] } : {};
        const deals = result.deals ?? [];
        dealId = deals.find((deal) => deal.service_status === "connected")?.id
          ?? deals.find((deal) => deal.service_status === "invited")?.id
          ?? deals.find((deal) => deal.apartment === "Однокомнатная квартира")?.id
          ?? deals[0]?.id
          ?? dealId;

        // A signature notification is also a reliable link to the deal when
        // the account's deals list has not refreshed yet.
        if (!dealId) {
          const notificationsResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
          if (notificationsResponse.ok) {
            const notificationsResult = await notificationsResponse.json() as { notifications?: { deal_id?: string | null; kind?: string }[] };
            const relevant = (notificationsResult.notifications ?? []).find((notification) =>
              notification.deal_id && ["signature_sent", "service_connected", "contract_change_proposed"].includes(notification.kind ?? ""),
            );
            dealId = relevant?.deal_id ?? undefined;
          }
        }
        if (active && typeof dealId === "string") {
          setContractDealId(dealId);
          window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), dealId);
          const params = new URLSearchParams(window.location.search);
          params.set("deal", dealId);
          router.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
        }
      } catch { /* The local demo history remains available without an account. */ }
      finally { if (active) setDealResolved(true); }
    };
    void resolveDeal();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (!accountMode || !["goskey", "goskey-waiting", "goskey-complete"].includes(view) || !contractDealId) return;
    let active = true;
    const refreshGovKeyStatus = async () => {
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) return;
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { deals?: { id: string; contract_status?: string }[] };
        let status = result.deals?.find((deal) => deal.id === contractDealId)?.contract_status;
        const noticesResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (noticesResponse.ok) {
          const notices = await noticesResponse.json() as { notifications?: { deal_id: string; kind: string; title: string }[] };
          status = mergeContractSignatureStatus(status, notices.notifications ?? [], contractDealId) ?? status;
        }
        const localStage = window.localStorage.getItem(getContractStageStorageKey(accountMode));
        const localParticipantStatus = localStage === CONTRACT_LANDLORD_SIGNED ? "landlord_signed" : localStage === CONTRACT_TENANT_SIGNED ? "tenant_signed" : localStage === CONTRACT_SIGNED ? "signed" : null;
        const statusStage = status === "signed" ? CONTRACT_SIGNED : status === "tenant_signed" ? CONTRACT_TENANT_SIGNED : status === "landlord_signed" ? CONTRACT_LANDLORD_SIGNED : null;
        if (active && status) {
          setGovKeyStatus(status);
          window.dispatchEvent(new CustomEvent("deal-contract-status", { detail: { dealId: contractDealId, status } }));
          if (statusStage && localStage !== statusStage) {
            window.localStorage.setItem(getContractStageStorageKey(accountMode), statusStage);
            window.dispatchEvent(new Event("storage"));
          }
          if (status === "signed" && view !== "goskey-complete" && view !== "payment") {
            setView(role === "tenant" ? "goskey-complete" : "payment");
          }
        } else if (active && localParticipantStatus) setGovKeyStatus(localParticipantStatus);
      } catch { /* Keep the signing screen usable while status is loading. */ }
    };
    void refreshGovKeyStatus();
    const timer = window.setInterval(() => { void refreshGovKeyStatus(); }, 5000);
    return () => { active = false; window.clearInterval(timer); };
  }, [accountMode, contractDealId, role, view]);

  useEffect(() => {
    if (!accountMode || view !== "payment" || role !== "tenant" || !contractDealId) return;
    let active = true;
    const loadPaymentDetails = async () => {
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) return;
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { deals?: { id: string; rent_amount?: number | string | null; current_stage?: string }[] };
        const deal = result.deals?.find((item) => item.id === contractDealId);
        const amount = Number(deal?.rent_amount);
        if (active && Number.isFinite(amount) && amount > 0) setRentAmount(amount);
        if (active && deal?.current_stage && deal.current_stage !== "contract") setPaymentComplete(true);
        const noticesResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (active && noticesResponse.ok) {
          const notices = await noticesResponse.json() as { notifications?: { deal_id: string; kind: string }[] };
          setPaymentComplete((notices.notifications ?? []).some((notice) => notice.deal_id === contractDealId && notice.kind === "payment_completed"));
        }
      } catch { /* Keep the demonstrated rent amount available if the account API is offline. */ }
    };
    void loadPaymentDetails();
    return () => { active = false; };
  }, [accountMode, contractDealId, role, view]);

  useEffect(() => {
    if (readOnly || !accountMode || role !== "tenant" || initialView !== "goskey" || !dealResolved || !contractDealId || initialSigningStarted.current) return;
    initialSigningStarted.current = true;
    void markTenantSigning();
  }, [accountMode, contractDealId, dealResolved, initialView, readOnly, role]);

  const loadProposalHistory = useCallback(async () => {
    setProposalError("");
    try {
      if (!contractDealId) {
        if (accountMode && !dealResolved) return;
        if (accountMode) {
          setProposalHistory([]);
          setConditionsCorrected(false);
          setProposalHistoryDealId(null);
          return;
        }
        const local = JSON.parse(localStorage.getItem(localContractProposalsKey) ?? "[]") as ContractProposal[];
        setProposalHistory(local);
        setConditionsCorrected(local.some((proposal) => proposal.status === "accepted"));
        setProposalHistoryDealId(null);
        return;
      }
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) throw new Error("Войдите в аккаунт, чтобы открыть историю правок.");
      const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(contractDealId)}/contract-changes`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok && (response.status === 404 || response.status >= 500)) {
        if (accountMode) {
          setProposalHistory([]);
          setConditionsCorrected(false);
          setProposalHistoryDealId(contractDealId);
          return;
        }
        const local = JSON.parse(localStorage.getItem(localContractProposalsKey) ?? "[]") as ContractProposal[];
        setProposalHistory(local);
        setConditionsCorrected(local.some((proposal) => proposal.status === "accepted"));
        setProposalHistoryDealId(contractDealId);
        return;
      }
      if (!response.ok) throw new Error(result.error ?? "Не удалось загрузить историю правок.");
      const proposals = result.proposals as ContractProposal[];
      setProposalHistory(proposals);
      setConditionsCorrected(proposals.some((proposal) => proposal.status === "accepted"));
      setProposalHistoryDealId(contractDealId);
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : "Не удалось загрузить историю правок.");
    }
  }, [accountMode, contractDealId, dealResolved]);

  useEffect(() => { void loadProposalHistory(); }, [loadProposalHistory]);
  useEffect(() => {
    const refresh = () => { void loadProposalHistory(); };
    window.addEventListener("storage", refresh);
    window.addEventListener("contract-change-update", refresh);
    const interval = window.setInterval(refresh, 12000);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("contract-change-update", refresh);
      window.clearInterval(interval);
    };
  }, [loadProposalHistory]);

  const updateUrl = useCallback((updates: { step?: ContractView; page?: number | null }) => {
    const params = new URLSearchParams(window.location.search);
    if (updates.step) params.set("step", updates.step);
    if (updates.page === null) params.delete("page");
    else if (updates.page !== undefined) params.set("page", String(updates.page));
    router.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
  }, [router]);

  function setView(nextView: ContractView) {
    setViewState(nextView);
    setConsent(false);
    if (nextView !== "document") setDocumentHighlight(null);
    if (nextView === "document") {
      documentPageRef.current = 1;
      setDocumentPageState(1);
      updateUrl({ step: nextView, page: 1 });
    } else {
      updateUrl({ step: nextView, page: null });
    }
  }

  const setDocumentPage = useCallback((page: number) => {
    setDocumentPageState(page);
    if (documentPageRef.current === page) return;
    documentPageRef.current = page;
    updateUrl({ page });
  }, [updateUrl]);

  function highlightDocumentSection(section: DocumentSection) {
    setDocumentHighlight({ section });
    const root = document.querySelector<HTMLElement>("[data-contract-scroll]");
    const target = document.querySelector<HTMLElement>(`[data-contract-section="${section}"]`);
    if (!root || !target) return;
    const top = target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
    root.scrollTo({ top: Math.max(0, top - 48), behavior: "smooth" });
  }

  function acceptTerms() {
    if (role === "tenant") {
      openGovKeySigning();
      return;
    }
    if (view === "terms") {
      setView("full-terms");
      return;
    }
    if (view === "full-terms") {
      setDocumentTitle("Договор найма жилого помещения");
      setDocumentReturnView("full-terms");
      setView("document");
      return;
    }
    router.push(backHref);
  }

  function openGovKeySigning() {
    setGovKeyError("");
    setView("goskey");
    if (role === "tenant" && accountMode) void markTenantSigning();
  }

  async function markTenantSigning() {
    if (govKeyBusy) return;
    setGovKeyBusy(true);
    try {
      if (!contractDealId) throw new Error("Не удалось определить сделку для Госключа.");
      await postWithFreshSession(`/api/deals/${encodeURIComponent(contractDealId)}/notifications`, { event: "tenant_signing", signer_role: "tenant" });
      localStorage.setItem(getContractStageStorageKey(accountMode), CONTRACT_GOSKEY_SIGNING);
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("contract-ready-update"));
    } catch (error) {
      setGovKeyError(error instanceof Error ? error.message : "Не удалось открыть Госключ.");
    } finally {
      setGovKeyBusy(false);
    }
  }

  async function completeGovKeySigning() {
    if (govKeyBusy) return;
    setGovKeyBusy(true);
    setGovKeyError("");
    try {
      if (accountMode) {
        if (!contractDealId) throw new Error("Не удалось определить сделку для Госключа.");
        const result = await postWithFreshSession(`/api/deals/${encodeURIComponent(contractDealId)}/notifications`, { event: "goskey_signed", signer_role: role });
        const nextStatus = result.contract_status ?? "signed";
        setGovKeyStatus(nextStatus);
        localStorage.setItem(getContractStageStorageKey(accountMode), nextStatus === "signed" ? CONTRACT_SIGNED : nextStatus === "tenant_signed" ? CONTRACT_TENANT_SIGNED : nextStatus === "landlord_signed" ? CONTRACT_LANDLORD_SIGNED : CONTRACT_GOSKEY_SIGNING);
        window.dispatchEvent(new Event("storage"));
        if (nextStatus !== "signed") {
          window.dispatchEvent(new Event("contract-ready-update"));
          setView("goskey-waiting");
          return;
        }
      }
      setGovKeyStatus("signed");
      localStorage.setItem(getContractStageStorageKey(accountMode), CONTRACT_SIGNED);
      localStorage.setItem(getContractReadyStorageKey(accountMode), "true");
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("contract-ready-update"));
      setView(role === "tenant" ? "goskey-complete" : "payment");
    } catch (error) {
      setGovKeyError(error instanceof Error ? error.message : "Не удалось подписать договор через Госключ.");
    } finally {
      setGovKeyBusy(false);
    }
  }

  async function completeFirstPayment() {
    if (paymentBusy) return;
    setPaymentBusy(true);
    setPaymentError("");
    try {
      if (accountMode) {
        if (!contractDealId) throw new Error("Не удалось определить сделку для оплаты.");
        await postWithFreshSession(`/api/deals/${encodeURIComponent(contractDealId)}/notifications`, { event: "payment_completed" });
      }
      setPaymentComplete(true);
      window.dispatchEvent(new CustomEvent("deal-payment-status", { detail: { dealId: contractDealId, status: "paid" } }));
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : "Не удалось подтвердить оплату.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function retryGovKeyAction() {
    setGovKeyError("");
    if (role === "tenant" && accountMode) {
      await markTenantSigning();
      return;
    }
    try {
      const { data, error } = await getSupabaseBrowserClient().auth.refreshSession();
      if (error || !data.session) throw new Error("Сессия истекла. Войдите в аккаунт и попробуйте снова.");
    } catch (error) {
      setGovKeyError(error instanceof Error ? error.message : "Не удалось обновить сессию.");
    }
  }

  function goToLogin() {
    const next = `${window.location.pathname}${window.location.search}`;
    router.push(`/auth?next=${encodeURIComponent(next)}`);
  }

  function openProposal() {
    setProposalReturnView(view === "document" && role === "landlord" ? "document" : view === "full-terms" ? "full-terms" : "terms");
    setSelectedClause("");
    setProposalComment("");
    setView("suggest-changes");
  }

  async function submitProposal() {
    if (!selectedClause || !proposalComment.trim()) return;
    setProposalBusy(true);
    setProposalError("");
    const localProposal: ContractProposal = { id: crypto.randomUUID(), clause: selectedClause, comment: proposalComment.trim(), status: "pending", created_at: new Date().toISOString(), author_role: role };
    try {
      let proposal = localProposal;
      let targetDealId = contractDealId;
      if (accountMode && !targetDealId) {
        targetDealId = new URLSearchParams(window.location.search).get("deal")
          ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode))
          ?? (JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { deal_id?: string | null } | null)?.deal_id
          ?? null;
        if (!targetDealId) {
          const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
          if (session) {
            const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
            if (response.ok) {
              const result = await response.json() as { deals?: { id: string; service_status?: string; apartment?: string }[] };
              const deals = result.deals ?? [];
              targetDealId = deals.find((deal) => deal.service_status === "connected")?.id
                ?? deals.find((deal) => deal.service_status === "invited")?.id
                ?? deals.find((deal) => deal.apartment === "Однокомнатная квартира")?.id
                ?? deals[0]?.id
                ?? null;
            }
          }
        }
        if (!targetDealId) throw new Error("Не удалось определить сделку. Вернитесь на экран «Сделки», чтобы обновить данные, и попробуйте снова.");
        setContractDealId(targetDealId);
        window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), targetDealId);
        const params = new URLSearchParams(window.location.search);
        params.set("deal", targetDealId);
        router.replace(`${window.location.pathname}?${params.toString()}`, { scroll: false });
      }
      if (targetDealId) {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) throw new Error("Войдите в аккаунт, чтобы отправить предложение.");
        const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(targetDealId)}/contract-changes`, { method: "POST", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ clause: selectedClause, comment: proposalComment.trim() }) });
        const result = await response.json();
        if (!response.ok && (accountMode || (response.status !== 404 && response.status < 500))) throw new Error(result.error ?? "Не удалось отправить предложение.");
        if (response.ok) proposal = { ...(result.proposal as ContractProposal), author_role: role };
        else setContractDealId(null);
      }
      if (!targetDealId || proposal === localProposal) {
        const local = JSON.parse(localStorage.getItem(localContractProposalsKey) ?? "[]") as ContractProposal[];
        localStorage.setItem(localContractProposalsKey, JSON.stringify([localProposal, ...local]));
        window.dispatchEvent(new Event("contract-change-update"));
      }
      setProposalHistory((current) => [proposal, ...current]);
      localStorage.setItem(getContractStageStorageKey(accountMode), CONTRACT_CHANGES_PENDING);
      window.dispatchEvent(new Event("storage"));
      setView(proposalReturnView);
      setHistoryAfterSubmit(true);
      setHistoryOpen(true);
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : "Не удалось отправить предложение.");
    } finally {
      setProposalBusy(false);
    }
  }

  async function resolveProposal(proposalId: string, status: "accepted" | "rejected") {
    setProposalBusy(true);
    setProposalError("");
    try {
      if (contractDealId) {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) throw new Error("Войдите в аккаунт, чтобы ответить на предложение.");
        const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(contractDealId)}/contract-changes`, { method: "PATCH", headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" }, body: JSON.stringify({ proposalId, status }) });
        const result = await response.json();
        if (!response.ok && response.status !== 404 && response.status < 500) throw new Error(result.error ?? "Не удалось сохранить решение.");
        if (!response.ok) setContractDealId(null);
        if (!response.ok) {
          const local = JSON.parse(localStorage.getItem(localContractProposalsKey) ?? "[]") as ContractProposal[];
          const existing = proposalHistory.find((proposal) => proposal.id === proposalId);
          const updated = local.some((proposal) => proposal.id === proposalId)
            ? local.map((proposal) => proposal.id === proposalId ? { ...proposal, status, resolved_at: new Date().toISOString() } : proposal)
            : existing ? [{ ...existing, status, resolved_at: new Date().toISOString() }, ...local] : local;
          localStorage.setItem(localContractProposalsKey, JSON.stringify(updated));
          window.dispatchEvent(new Event("contract-change-update"));
        }
      } else {
        const local = JSON.parse(localStorage.getItem(localContractProposalsKey) ?? "[]") as ContractProposal[];
        const updated = local.map((proposal) => proposal.id === proposalId ? { ...proposal, status, resolved_at: new Date().toISOString() } : proposal);
        localStorage.setItem(localContractProposalsKey, JSON.stringify(updated));
        window.dispatchEvent(new Event("contract-change-update"));
      }
      await loadProposalHistory();
      if (proposalHistory.filter((proposal) => proposal.id !== proposalId && proposal.status === "pending").length === 0) {
        localStorage.removeItem(getContractStageStorageKey(accountMode));
        window.dispatchEvent(new Event("storage"));
      }
      setHistoryOpen(false);
      router.push(`/documents?role=${role}${accountMode ? "&account=1&mode=database" : ""}`);
    } catch (error) {
      setProposalError(error instanceof Error ? error.message : "Не удалось сохранить решение.");
    } finally {
      setProposalBusy(false);
    }
  }

  function openHistory() {
    setHistoryAfterSubmit(false);
    setHistoryOpen(true);
    void loadProposalHistory();
  }

  function closeHistory() {
    setHistoryOpen(false);
    if (historyAfterSubmit) router.push(`/documents?role=${role}${accountMode ? "&account=1&mode=database" : ""}`);
    setHistoryAfterSubmit(false);
  }

  async function sendForSignature() {
    if (signatureSending) return;
    setSignatureError("");
    if (accountMode && !contractDealId) {
      setSignatureError(dealResolved
        ? "Не удалось определить сделку для отправки договора. Вернитесь к сделке и попробуйте еще раз."
        : "Загружаем данные сделки. Попробуйте еще раз через мгновение.");
      return;
    }
    setSignatureSending(true);
    try {
      if (contractDealId) {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) throw new Error("Войдите в аккаунт, чтобы отправить уведомление участнику сделки.");
        const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(contractDealId)}/notifications`, {
          method: "POST",
          headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ event: "signature_sent" }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "Не удалось уведомить участника сделки.");
      }
      localStorage.setItem(getContractStageStorageKey(accountMode), CONTRACT_AWAITING_SIGNATURE);
      localStorage.setItem(getContractReadyStorageKey(accountMode), "true");
      if (accountMode) {
        localStorage.setItem(getContractSignatureNotificationStorageKey(accountMode), JSON.stringify({
          id: `local:signature_sent:${contractDealId ?? "demo"}`,
          deal_id: contractDealId,
          kind: "signature_sent",
          title: "Договор отправлен на подписание",
          body: "Игорь отправил вам договор на подписание. Откройте его, чтобы ознакомиться.",
          href: `/contract?role=tenant&mode=database&account=1${contractDealId ? `&deal=${encodeURIComponent(contractDealId)}` : ""}&step=document`,
          created_at: new Date().toISOString(),
          read_at: null,
        }));
      }
      window.dispatchEvent(new Event("storage"));
      window.dispatchEvent(new Event("contract-ready-update"));
      setSignatureSent(true);
    } catch (error) {
      setSignatureError(error instanceof Error ? error.message : "Не удалось отправить договор на подписание.");
    } finally {
      setSignatureSending(false);
    }
  }

  async function signDespiteMismatch() {
    if (tenantSigning) return;
    setTenantSigning(true);
    setTenantSignError("");
    try {
      if (accountMode && !contractDealId) throw new Error("Не удалось определить сделку. Вернитесь к ней и попробуйте еще раз.");
      setConfirmMismatchOpen(false);
      openGovKeySigning();
    } catch (error) {
      setTenantSignError(error instanceof Error ? error.message : "Не удалось открыть Госключ.");
    } finally {
      setTenantSigning(false);
    }
  }

  function goBackFromTerms() {
    if (view === "document") {
      if (readOnly) router.push(backHref);
      else setView(documentReturnView);
    }
    else if (view === "full-terms") setView("terms");
    else router.push(backHref);
  }

  const waitingForCurrentTerms = accountMode && role === "tenant" && (view === "terms" || view === "full-terms") && (!dealResolved || (contractDealId !== null && proposalHistoryDealId !== contractDealId));

  return (
    <>
      <header className="flex-none bg-canvas">
        <div className="flex h-11 items-center px-gutter @md:px-8">
          {view === "prepare-documents" || view === "generating" ? (
            <div className="flex h-11 w-full items-center justify-between">
              <Link aria-label="Вернуться к сделкам" className="flex size-11 items-center justify-start" href={backHref}>
                <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
              </Link>
            </div>
          ) : view === "goskey" ? (
            <button aria-label="Вернуться к сделкам" className="flex size-11 items-center justify-start" onClick={() => router.push(backHref)} type="button">
              <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
            </button>
          ) : view === "goskey-waiting" || view === "goskey-complete" || view === "payment" ? (
            role === "tenant" && (view === "goskey-complete" || (view === "payment" && paymentComplete)) ? <span aria-hidden="true" className="size-11" /> : <Link aria-label="Вернуться к сделкам" className="flex size-11 items-center justify-start" href={backHref}>
              <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
            </Link>
          ) : view === "suggest-changes" ? (
            <button aria-label="Назад к проверке условий" className="flex size-11 items-center justify-start" onClick={() => setView(proposalReturnView)} type="button">
              <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
            </button>
          ) : (
            view === "document" ? (
              <div className="grid h-11 w-full grid-cols-[auto_minmax(0,1fr)_36px] items-center gap-2">
                <button aria-label="Назад к документам" className="flex size-9 items-center justify-start text-body font-medium" onClick={() => readOnly ? router.push(backHref) : goBackFromTerms()} type="button">
                  <img alt="" className="size-6 flex-none" height={24} src="/assets/icon-back.svg" width={24} />
                </button>
                <span className="truncate text-center text-body font-medium">{documentTitle}</span>
                <a aria-label="Скачать договор в PDF" className="ml-auto flex size-9 items-center justify-center rounded-control text-ink hover:bg-surface" download href="/local-contract/dogovor-naima-kvartiry-zapolnen.pdf"><DownloadIcon /></a>
              </div>
            ) : (
        <div className="flex h-11 w-full items-center justify-between gap-2">
                <Link aria-label="Вернуться к сделкам" className="flex h-11 min-w-0 items-center gap-2 text-body font-medium" href={backHref}>
                  <img alt="" className="size-6 flex-none" height={24} src="/assets/icon-back.svg" width={24} />
                  Сделки
                </Link>
                {view === "terms" || view === "full-terms" ? <div className="flex flex-none items-center gap-2">
                  <button aria-label="История правок" title="История правок" className="flex size-9 items-center justify-center rounded-control text-brand hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand" onClick={openHistory} type="button">
                    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l3 2"/></svg>
                  </button>
                  <RentalAssistant iconOnly />
                </div> : <button className="flex-none rounded-pill bg-surface px-3 py-2 text-caption text-ink hover:brightness-95 active:brightness-90" onClick={openHistory} type="button">История правок</button>}
              </div>
            )
          )}
        </div>
      </header>

      <main aria-busy={waitingForCurrentTerms || undefined} className={`no-scrollbar min-h-0 flex-1 ${view === "generating" ? "relative overflow-hidden p-0" : view === "goskey-complete" && role === "tenant" ? "flex flex-col overflow-y-auto px-0 py-0" : view === "payment" && paymentComplete && role === "tenant" ? "flex flex-col overflow-y-auto px-0 pb-0 pt-3" : view === "payment" ? `flex flex-col overflow-y-auto px-gutter pb-0 @md:px-8 ${role === "tenant" ? "pt-[8px]" : "pt-6"}` : view === "goskey-waiting" || view === "goskey-complete" ? "flex flex-col overflow-y-auto px-gutter pb-5 pt-4 @md:px-8 @md:pt-6" : view === "terms" || view === "full-terms" ? `${view === "terms" && conditionsCorrected ? "overflow-hidden" : "overflow-y-auto"} px-gutter pb-5 @md:px-8` : `overflow-y-auto px-gutter pb-5 pt-4 @md:px-8 @md:pt-6`} @lg:mx-auto @lg:w-full @lg:max-w-xl`} data-contract-scroll onTouchStart={view === "terms" || view === "full-terms" ? (event) => { touchStartX.current = event.touches[0]?.clientX ?? null; } : undefined} onTouchEnd={view === "terms" || view === "full-terms" ? (event) => {
        const start = touchStartX.current;
        const end = event.changedTouches[0]?.clientX;
        touchStartX.current = null;
        if (start === null || end === undefined || Math.abs(end - start) < 70) return;
        if (end < start && view === "terms") setView("full-terms");
        if (end > start && view === "full-terms") setView("terms");
      } : undefined}>
        {waitingForCurrentTerms ? <ContractTermsSkeleton /> : view === "prepare-documents" && role === "landlord" ? (
          <section aria-labelledby="prepare-documents-title" className="pb-4">
            <h1 className="text-heading-large font-heading text-[#333]" id="prepare-documents-title">Подготовьте документы</h1>
            <p className="mt-2 text-body text-[#646D75]">Санкт-Петербург, Лесная улица 8, кв. 24</p>
            <img alt="Стопка документов в синем лотке" className="mx-auto mt-6 h-[170px] w-full max-w-[366px] object-contain" height={170} src="/assets/contract-document-stack.png" width={366} />
            {signatureError && <p className="mt-3 text-caption text-danger" role="alert">{signatureError}</p>}
            <div aria-label="Способы подготовки договора" className="mt-4 grid gap-4">
                <button aria-label="Сформировать договор автоматически" className="flex h-[76px] w-full items-center gap-3 rounded-control bg-canvas p-4 text-left shadow-card transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand" disabled={accountMode && !contractDealId} onClick={() => { setSignatureError(""); setDocumentTitle("Договор найма жилого помещения"); setView("generating"); }} type="button">
                <span className="flex size-10 flex-none items-center justify-center rounded-control bg-surface text-ink"><DocumentIcon /></span>
                <span className="h-11 min-w-0 flex-1">
                  <span className="block text-heading-small font-medium text-ink">Сформировать договор</span>
                  <span className="mt-1 block whitespace-nowrap overflow-hidden text-ellipsis text-caption text-secondary">Использовать данные квартиры</span>
                </span>
                <PrepareChevronIcon />
              </button>
              <button aria-label="Загрузить свой договор" className="flex h-[76px] w-full cursor-pointer items-center gap-3 rounded-control bg-canvas p-4 text-left text-ink shadow-card transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand" type="button">
                <span className="flex size-10 flex-none items-center justify-center rounded-control bg-surface text-ink">
                  <DownloadIcon />
                </span>
                <span className="h-11 min-w-0 flex-1">
                  <span className="block text-heading-small font-medium text-ink">Загрузить свой договор</span>
                  <span className="mt-1 block whitespace-nowrap overflow-hidden text-ellipsis text-caption text-secondary">Если у вас уже есть готовый документ</span>
                </span>
                <PrepareChevronIcon />
              </button>
            </div>
          </section>
        ) : view === "generating" ? (
          <section aria-live="polite" className="absolute inset-0 flex flex-col items-center justify-center px-gutter text-center @md:px-8" role="status">
            <span aria-hidden="true" className="size-12 animate-spin rounded-full border-4 border-[#E8E8E8] border-t-ink" />
            <h1 className="mt-5 text-heading-small font-medium text-ink">Формируем договор</h1>
            <p className="mt-2 text-caption text-secondary">Подготавливаем документ на основе данных квартиры</p>
          </section>
        ) : view === "goskey" ? (
          <GovKeySigning error={govKeyError} role={role} status={govKeyStatus} onLogin={goToLogin} onOpenDocument={(title) => { setDocumentTitle(title); setDocumentReturnView("goskey"); setView("document"); }} onRetry={() => void retryGovKeyAction()} />
          ) : view === "goskey-waiting" || view === "goskey-complete" ? (
          <GovKeyResult complete={view === "goskey-complete"} role={role} onOpenDocument={(title) => { setDocumentTitle(title); setDocumentReturnView("goskey-complete"); setView("document"); }} />
        ) : view === "payment" ? (
          <PaymentStage complete={paymentComplete} error={paymentError} method={paymentMethod} onMethodChange={setPaymentMethod} rentAmount={rentAmount} role={role} />
        ) : view === "terms" || view === "full-terms" ? (
          <RentalTerms corrected={conditionsCorrected} selected={view} onShowFull={() => setView("full-terms")} onShowSummary={() => setView("terms")} onOpen={(title) => { setDocumentTitle(title); setDocumentReturnView(view === "full-terms" ? "full-terms" : "terms"); setView("document"); }} />
        ) : view === "suggest-changes" ? (
          <ChangeProposal comment={proposalComment} error={proposalError} mismatches={findContractMismatches(rentalConditions, conditionsCorrected)} onCommentChange={setProposalComment} onSelect={setSelectedClause} selected={selectedClause} />
        ) : (
          <RentalDocument highlight={documentHighlight} initialPage={documentPage} onOpenHistory={openHistory} onPageChange={setDocumentPage} readOnly={readOnly} title={documentTitle} />
        )}
        {proposalError && view === "document" && !historyOpen && <p className="mx-auto mt-2 w-full max-w-[366px] text-caption text-[#E84B4B]" role="alert">{proposalError}</p>}
        {historyOpen && view !== "prepare-documents" && view !== "generating" && <HistoryDialog afterSubmit={historyAfterSubmit} busy={proposalBusy} error={proposalError} onClose={closeHistory} onContinue={() => { setHistoryOpen(false); setHistoryAfterSubmit(false); }} onHome={() => router.push(backHref)} onResolve={resolveProposal} proposals={proposalHistory} readOnly={readOnly} role={role} />}
        {govKeyHelpOpen && view === "goskey" && <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/55 px-5" role="presentation"><section aria-labelledby="govkey-help-title" aria-modal="true" className="w-full max-w-sm rounded-sheet bg-canvas p-5 shadow-card" role="dialog"><h2 className="text-heading-small font-medium" id="govkey-help-title">Как подписать через Госключ</h2><ol className="mt-3 list-decimal space-y-2 pl-5 text-body text-ink"><li>Проверьте документы на экране.</li><li>Нажмите «Подписать через Госключ».</li><li>В учебном прототипе подпись подтверждается в интерфейсе. Дождитесь второй стороны.</li></ol><button autoFocus className="mt-5 h-11 w-full rounded-button bg-surface text-ink" onClick={() => setGovKeyHelpOpen(false)} type="button">Понятно</button></section></div>}
        {signatureSent && <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink/30 px-5" role="presentation"><section aria-labelledby="signature-sent-title" aria-modal="true" className="w-full max-w-sm rounded-sheet bg-canvas p-5 text-center shadow-card" role="dialog"><span aria-hidden="true" className="signature-success-mark mx-auto grid size-12 place-items-center rounded-full bg-[#F2FFF6]"><svg className="signature-success-check size-6 text-[#166536]" fill="none" viewBox="0 0 24 24"><path className="signature-success-check-path" d="M5 12L9 16L19 6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></span><h2 className="mt-3 text-heading-small font-medium" id="signature-sent-title">Договор отправлен на подписание</h2><p className="mt-2 text-caption text-secondary">Сообщим, когда Анна подпишет документ.</p><button className="mt-5 flex h-11 w-full items-center justify-center rounded-button bg-primary text-button font-medium text-on-primary" onClick={() => router.push(`/documents?role=${role}${accountMode ? "&account=1&mode=database" : ""}`)} type="button">Перейти в документы</button></section></div>}
        {confirmMismatchOpen && <div className="absolute inset-0 z-40 flex items-center justify-center bg-ink/55 px-5" role="presentation"><section aria-labelledby="confirm-mismatch-title" aria-modal="true" className="w-full max-w-sm rounded-sheet bg-canvas p-5 shadow-card" role="alertdialog"><h2 className="text-heading-small font-medium" id="confirm-mismatch-title">Вы уверены?</h2><p className="mt-2 text-caption text-secondary">В договоре есть спорные моменты. Если продолжить, откроется Госключ для подписания.</p>{tenantSignError && <p className="mt-3 text-caption text-danger" role="alert">{tenantSignError}</p>}<div className="mt-5 grid gap-2"><button className="flex h-11 w-full items-center justify-center rounded-button bg-primary text-button font-medium text-on-primary disabled:opacity-60" disabled={tenantSigning} onClick={() => void signDespiteMismatch()} type="button">{tenantSigning ? "Открываем Госключ…" : "Продолжить в Госключ"}</button><button className="flex h-11 w-full items-center justify-center rounded-button text-button text-ink" disabled={tenantSigning} onClick={() => setConfirmMismatchOpen(false)} type="button">Вернуться к условиям</button></div></section></div>}
      </main>

      {(view === "terms" || view === "full-terms" || view === "suggest-changes" || view === "document" || view === "goskey" || view === "goskey-waiting" || view === "goskey-complete" || view === "payment") && (
        <footer className={`flex-none bg-canvas ${(view === "terms" || view === "full-terms") && conditionsCorrected ? "border-t border-[#E8E8E8]" : ""}`}>
          <div className={`mx-auto w-[calc(100%-32px)] max-w-[366px] ${view === "payment" && role === "tenant" && !paymentComplete ? "h-[84px] pb-8 pt-0" : view === "payment" && paymentComplete && role === "tenant" || view === "goskey-complete" && role === "tenant" ? "h-[158px] pt-6" : "pb-2 pt-2 @md:pb-4"}`}>
            {view === "payment" ? role === "tenant" && paymentComplete ? <div className="grid h-[104px] grid-rows-2">
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 font-button text-button-primary font-[450] text-on-primary" onClick={() => router.push(`/plan?role=tenant${accountMode ? "&account=1&mode=database" : ""}`)} type="button">Открыть план переезда</button>
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 font-button text-button-primary font-[450] text-ink" onClick={() => router.push(backHref)} type="button">На главную</button>
            </div> : role === "tenant" && !paymentComplete ? <div className="grid gap-2">
              {paymentError && <p className="text-caption text-danger" role="alert">{paymentError}</p>}
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 font-button text-button-primary font-[450] text-on-primary disabled:opacity-60" disabled={paymentBusy} onClick={() => void completeFirstPayment()} type="button">{paymentBusy ? "Проводим оплату…" : `Оплатить ${formatRubles(rentAmount * 2)}`}</button>
            </div> : <div className="grid gap-2">
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-medium text-on-primary" onClick={() => router.push(backHref)} type="button">На главную</button>
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-medium text-ink" onClick={() => router.push(`/documents?role=${role}${accountMode ? "&account=1&mode=database" : ""}`)} type="button">Перейти в документы</button>
            </div> : view === "goskey-complete" && role === "tenant" ? <div className="grid h-[104px] grid-rows-2 gap-0">
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-medium text-on-primary" onClick={() => setView("payment")} type="button">Перейти к оплате</button>
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-medium text-ink" onClick={() => router.push(backHref)} type="button">На главную</button>
            </div> : view === "goskey-waiting" || view === "goskey-complete" ? <div className="grid gap-2">
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-medium text-on-primary" onClick={() => router.push(backHref)} type="button">На главную</button>
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-medium text-ink" onClick={() => router.push(`/documents?role=${role}${accountMode ? "&account=1&mode=database" : ""}`)} type="button">Перейти в документы</button>
            </div> : view === "goskey" ? <div className="grid gap-2">
              {govKeyError && <p className="text-caption text-danger" role="alert">{govKeyError}</p>}
              {(() => { const ownSigned = role === "tenant" ? govKeyStatus === "tenant_signed" || govKeyStatus === "signed" : govKeyStatus === "landlord_signed" || govKeyStatus === "signed"; return <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-medium text-on-primary disabled:cursor-not-allowed disabled:opacity-50" disabled={govKeyBusy || ownSigned} onClick={() => void completeGovKeySigning()} type="button">{govKeyBusy ? "Подписываем…" : govKeyStatus === "signed" ? "Договор подписан" : ownSigned ? "Ожидаем вторую подпись" : "Подписать через Госключ"}</button>; })()}
              <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface px-6 text-[16px] font-normal text-ink transition-colors hover:brightness-95 active:brightness-90" onClick={() => setGovKeyHelpOpen(true)} type="button">Как подписать через Госключ</button>
            </div> : waitingForCurrentTerms ? <div aria-hidden="true" className="grid gap-2"><div className="h-[52px] rounded-button deal-skeleton" /><div className="h-11 rounded-button deal-skeleton" /></div> : view === "suggest-changes" ? (
              <div className="grid gap-1">
                <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text" disabled={!selectedClause || !proposalComment.trim() || proposalBusy || (accountMode && !dealResolved)} onClick={submitProposal} type="button">{proposalBusy ? "Отправляем…" : accountMode && !dealResolved ? "Проверяем сделку…" : "Предложить"}</button>
                <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-normal text-ink" onClick={() => setView(proposalReturnView)} type="button">Отмена</button>
              </div>
            ) : view === "document" ? (
              <div className="grid gap-3">
                <nav aria-label="Разделы договора" className="flex flex-wrap gap-1.5">
                  {!conditionsCorrected && <DocumentSectionTag neutral={role === "landlord"} warning={role !== "landlord"} aria-label="Обязанности: проверьте пункт" onClick={() => highlightDocumentSection(2)}>Обязанности</DocumentSectionTag>}
                  <DocumentSectionTag neutral={role === "landlord"} aria-label="Предмет договора: верный пункт" onClick={() => highlightDocumentSection(1)}>Предмет договора</DocumentSectionTag>
                  {conditionsCorrected && <DocumentSectionTag neutral={role === "landlord"} aria-label="Обязанности: верный пункт" onClick={() => highlightDocumentSection(2)}>Обязанности</DocumentSectionTag>}
                  <DocumentSectionTag neutral={role === "landlord"} aria-label="Оплата: верный пункт" onClick={() => highlightDocumentSection(3)}>Оплата</DocumentSectionTag>
                  <DocumentSectionTag neutral={role === "landlord"} aria-label="Срок аренды: верный пункт" onClick={() => highlightDocumentSection(5)}>Срок аренды</DocumentSectionTag>
                  <DocumentSectionTag neutral={role === "landlord"} aria-label="Реквизиты и подписи: верный пункт" onClick={() => highlightDocumentSection(8)}>Реквизиты и подписи</DocumentSectionTag>
                </nav>
                {readOnly ? <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary" onClick={() => router.push(backHref)} type="button">Вернуться к документам</button> : role === "landlord" ? <div className="grid gap-2">
                  <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary disabled:cursor-wait disabled:opacity-60" disabled={signatureSending || (accountMode && !dealResolved)} onClick={sendForSignature} type="button">{signatureSending ? "Отправляем…" : "Подтвердить договор"}</button>
                  {signatureError && <p className="px-1 text-[12px] leading-4 text-danger" role="alert">{signatureError}</p>}
                  <button aria-disabled="true" className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-normal text-ink" type="button">Скорректировать договор</button>
                </div> : <div className="grid gap-2">
                  <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary transition-colors hover:bg-primary-pressed" onClick={goBackFromTerms} type="button">Вернуться назад</button>
                  <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface hover:brightness-95 active:brightness-90 px-6 text-[16px] font-normal text-ink" onClick={openProposal} type="button">Предложить изменения</button>
                </div>}
              </div>
            ) : (
              <>
                {conditionsCorrected && <p className="mb-6 px-1 text-caption-legal text-secondary">Я соглашаюсь с условиями <span className="underline underline-offset-2">обработки персональных данных</span></p>}
                {conditionsCorrected ? (
                  <>
                    <div className="grid gap-2">
                      <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary transition-colors hover:bg-primary-pressed" onClick={acceptTerms} type="button">Условия подходят</button>
                      <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface px-6 text-[16px] font-normal text-ink transition-colors hover:brightness-95 active:brightness-90" onClick={openProposal} type="button">Предложить изменения</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="grid gap-2">
                      <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-[16px] font-normal text-on-primary transition-colors hover:bg-primary-pressed" onClick={openProposal} type="button">Предложить изменения</button>
                      <button className={`flex w-full items-center justify-center rounded-button px-6 text-[16px] font-normal h-[52px] bg-surface text-ink transition-colors hover:brightness-95 active:brightness-90`} onClick={() => role === "tenant" ? (setTenantSignError(""), setConfirmMismatchOpen(true)) : (setDocumentTitle("Договор найма жилого помещения"), setDocumentReturnView("terms"), setView("document"))} type="button">{role === "tenant" ? "Все равно согласиться" : "Открыть договор"}</button>
                    </div>
                  </>
                )}
              </>
            )}
          </div>
        </footer>
      )}
    </>
  );
}

function GovKeySigning({ error, role, status, onRetry, onLogin, onOpenDocument }: { error: string; role: ChatRole; status: string; onRetry: () => void; onLogin: () => void; onOpenDocument: (title: string) => void }) {
  const documents = ["Договор найма жилого помещения", "Дополнительное соглашение", "Соглашение о бронировании"];
  const tenantSigned = status === "tenant_signed" || status === "signed";
  const landlordSigned = status === "landlord_signed" || status === "signed";
  return <section aria-labelledby="govkey-title" className="flex min-h-full flex-col pb-4">
    <header>
      <h1 className="text-heading-large font-medium" id="govkey-title">Подпишите договор</h1>
    </header>
    <h2 className="mt-4 text-[20px] font-medium leading-6 text-ink">Участники</h2>
    <div className="mt-3 overflow-hidden rounded-sheet border border-line bg-canvas p-4">
      {[{ name: "Анна Смирнова", role: "tenant" as const, signed: tenantSigned, avatar: "/assets/avatar-anna.jpg", initials: "АС" }, { name: "Игорь Петров", role: "landlord" as const, signed: landlordSigned, avatar: "/assets/avatar-tenant.png", initials: "ИП" }].map((person, index) => <div className={`flex min-h-8 items-center justify-between gap-3 text-[16px] font-medium leading-5 ${index ? "mt-3 border-t border-line pt-3" : ""}`} key={person.role}>
        <span className="flex min-w-0 items-center gap-2"><ProfileAvatar initials={person.initials} size={32} src={person.avatar} /><span className="truncate text-ink">{person.name}</span></span><span className={`flex-none ${person.signed ? "text-[#16834A]" : "text-[#FF8D1B]"}`}>{person.signed ? "Подписано" : "Ждет подписи"}</span>
      </div>)}
    </div>
    <h2 className="mt-5 text-[20px] font-medium leading-6 text-ink">На подпись</h2>
    <div className="mt-3 rounded-[20px] border border-[#F2F1F0] bg-canvas p-3 shadow-card">
      {documents.map((document) => <DocumentRow key={document} title={document} compact titleClassName="text-[16px] font-medium leading-5 text-ink" onClick={() => onOpenDocument(document)} />)}
    </div>
    <div className="my-3 min-h-8 flex-1" aria-hidden="true" />
    <p className="text-caption leading-4 text-secondary">Нажимая «Подписать через Госключ», вы соглашаетесь с&nbsp;условиями <span className="underline underline-offset-2">обработки персональных данных</span>.</p>
    {error && <div className="mt-3 rounded-control bg-[#FFF6F6] p-3 text-left text-caption text-danger" role="alert">{error}<button className="mt-2 block font-medium text-brand" onClick={error.includes("Войдите в аккаунт") ? onLogin : onRetry} type="button">{error.includes("Войдите в аккаунт") ? "Войти в аккаунт" : "Повторить"}</button></div>}
  </section>;
}

function GovKeyResult({ complete, role, onOpenDocument }: { complete: boolean; role: ChatRole; onOpenDocument: (title: string) => void }) {
  if (complete && role === "tenant") {
    const documents = ["Договор найма жилого помещения", "Дополнительное соглашение", "Соглашение о бронировании"];
    return <section aria-labelledby="govkey-result-title" className="my-auto flex h-[551px] w-full flex-none flex-col gap-7 self-center px-[18px]">
      <img alt="Подписанные документы с синей галочкой и конфетти" className="h-[173px] w-full flex-none object-cover" height={173} src="/assets/signature-celebration.png" width={366} />
      <header className="flex h-28 w-full flex-none flex-col items-center gap-2 text-center">
        <span className="inline-flex h-8 items-center rounded-[20px] bg-[#E7EFFF] px-3 font-body text-[14px] font-normal leading-4 tracking-[-0.14px] text-brand">Обе подписи получены</span>
        <h1 className="font-heading text-[28px] font-[450] leading-8 tracking-[-0.28px] text-[#333]" id="govkey-result-title">Договор подписан!</h1>
        <div className="font-body text-[14px] font-normal leading-4 tracking-[-0.14px] text-secondary"><p>Обе подписи получены сегодня в 19:48</p><p>Большой шаг позади</p></div>
      </header>
      <div className="grid h-[210px] w-full flex-none grid-rows-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] rounded-[20px] border border-line bg-canvas p-3">
        {documents.map((title, index) => <div className="contents" key={title}>
          <button className="flex h-full min-h-0 items-center gap-3 text-left" onClick={() => onOpenDocument(title)} type="button">
            <span className="flex size-12 flex-none items-center justify-center rounded-control bg-surface text-secondary"><DocumentIcon /></span>
            <span className="min-w-0 flex-1 font-heading text-[16px] font-[450] leading-5 tracking-[-0.16px] text-ink">{title}</span>
            <span aria-hidden="true" className="flex size-6 flex-none items-center justify-center text-ink"><DownloadIcon /></span>
          </button>
          {index < documents.length - 1 && <div aria-hidden="true" className="my-3 h-px w-full flex-none bg-line" />}
        </div>)}
      </div>
    </section>;
  }
  const description = `Ожидаем подписания через Госключ ${role === "landlord" ? "арендатора" : "арендодателя"}.`;
  return <section aria-labelledby="govkey-result-title" className="my-auto flex flex-col items-center justify-center py-8 text-center">
    <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-[#FFF4E8] text-[#FF8D1B]"><ClockIcon /></span>
    <h1 className="mt-5 text-heading-large font-medium text-ink" id="govkey-result-title">Вы подписали договор</h1>
    <p className="mt-2 max-w-[320px] text-body text-secondary">{description}</p>
  </section>;
}

function PaymentStage({ complete, error, method, onMethodChange, rentAmount, role }: { complete: boolean; error: string; method: string; onMethodChange: (method: string) => void; rentAmount: number; role: ChatRole }) {
  const total = rentAmount * 2;
  if (role === "landlord") return <section aria-labelledby="payment-waiting-title" className="my-auto flex flex-col items-center justify-center py-8 text-center">
    <span aria-hidden="true" className="grid size-16 place-items-center rounded-full bg-[#FFF4E8] text-[#FF8D1B]"><ClockIcon /></span>
    <h1 className="mt-5 text-heading-large font-medium text-ink" id="payment-waiting-title">Ожидаем оплату</h1>
    <p className="mt-2 max-w-[320px] text-body text-secondary">Анна внесет первый платеж и залог. Этап сделки обновится после оплаты.</p>
  </section>;
  if (complete) return <section aria-labelledby="payment-done-title" className="mx-auto flex w-full max-w-[402px] flex-none flex-col gap-7 px-[18px]">
    <img alt="Синий щит с замком и монетами" className="-mx-[18px] h-[173px] w-[calc(100%_+_36px)] max-w-none flex-none object-cover" height={173} src="/assets/payment-reserved-hero.png" width={402} />
    <header className="flex flex-col items-center gap-2 text-center">
      <div className="inline-flex h-8 items-center rounded-[20px] bg-[#E7EFFF] px-3 font-body text-[14px] leading-4 tracking-[-0.14px] text-[#244AC7]">Оплата подтверждена</div>
      <h1 className="font-heading text-[28px] font-[450] leading-8 tracking-[-0.28px] text-[#333]" id="payment-done-title">Деньги зарезервированы</h1>
      <p className="font-body text-[14px] leading-4 tracking-[-0.14px] text-secondary">Средства пока не переведены собственнику.</p>
    </header>
    <div className="font-body text-[14px] leading-4 tracking-[-0.14px] text-ink">
      <div className="flex items-baseline gap-2"><span className="flex-none">Аренда 1 месяца</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(rentAmount)}</span></div>
      <div className="mt-2 flex items-baseline gap-2"><span className="flex-none">Залог</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(rentAmount)}</span></div>
      <div className="mt-3 flex items-baseline gap-2 font-heading text-[16px] font-[450] leading-6 tracking-[-0.16px] text-ink"><span className="flex-none">Итого</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(total)}</span></div>
    </div>
    <div className="rounded-[20px] bg-canvas p-4 shadow-card">
      <PaymentInfoRow icon={<ShieldCheckIcon />} title="Когда получит собственник" description="После подтверждения ключей обеими сторонами и разрешения перевода." />
      <div className="my-4 h-px bg-[#E8E8E8]" />
      <PaymentInfoRow icon={<KeySearchIcon />} title="Подготовьте переезд" description="Ключи 20 ноября. План уже рассчитан." />
    </div>
  </section>;
  const methods = [{ id: "wallet", title: "Авито кошелек", detail: "Быстро пополнить через СБП", icon: "/assets/payment-wallet.svg", width: 28 }, { id: "sbp", title: "СБП", detail: "Оплата в приложении вашего банка", icon: "/assets/payment-sbp.svg", width: 20 }, { id: "card", title: "Новая карта", detail: "Добавить новую карту", icon: "/assets/payment-plus.svg", width: 25 }];
  return <section aria-labelledby="payment-stage-title" className="mx-auto w-full max-w-[366px] pb-4">
    <h1 className="font-heading text-[28px] font-[450] leading-8 tracking-[-0.28px] text-[#333]" id="payment-stage-title">Первый платеж и залог</h1>
    <p className="mt-1 font-body text-[14px] font-normal leading-4 tracking-[-0.14px] text-secondary">Санкт-Петербург, Лесная улица, д. 8, кв. 24</p>
    <h2 className="mt-6 font-heading text-[24px] font-[450] leading-8 tracking-[-0.24px] text-ink">Онлайн-оплата</h2>
    <div className="mt-2 flex h-[76px] w-full items-center gap-3 rounded-[20px] bg-[#E7FEDA] px-4 text-left shadow-[0_0_22px_0_rgba(0,0,0,0.08)]">
      <img alt="" aria-hidden="true" className="h-[44px] w-[51px] flex-none" height={44} src="/assets/payment-discount.svg" width={51} />
      <span className="min-w-0 flex-1"><span className="block font-heading text-[16px] font-[450] leading-6 tracking-[-0.16px] text-ink">Получите скидку 1000 ₽</span><span className="block font-body text-[14px] font-normal leading-4 tracking-[-0.14px] text-ink">При оплате кошельком на Авито</span></span>
    </div>
    <div className="payment-method-options mt-3 grid h-[174px] grid-rows-3 gap-3">
      {methods.map((item) => <button aria-pressed={method === item.id} className="payment-method-option flex h-[50px] w-full items-center justify-between text-left" key={item.id} onClick={() => onMethodChange(item.id)} type="button">
        <span className="flex h-[50px] w-[270px] flex-none items-center gap-4">
          <span aria-hidden="true" className="grid size-[50px] flex-none place-items-center rounded-[12px] bg-[#F7F7F8]"><img alt="" className="max-h-[25px] max-w-full" height={25} src={item.icon} width={item.width} /></span>
          <span className="w-[204px] flex-none"><span className="block font-heading text-[16px] font-[450] leading-6 tracking-[-0.16px] text-ink">{item.title}</span><span className="block font-body text-[12px] leading-4 text-secondary">{item.detail}</span></span>
        </span>
        <span aria-hidden="true" className={`payment-method-radio grid size-6 flex-none place-items-center rounded-full border-2 ${method === item.id ? "border-brand" : "border-[#9299A2]"}`}><span className={`payment-method-dot size-3 rounded-full bg-brand ${method === item.id ? "is-selected" : ""}`} /></span>
      </button>)}
    </div>
    <div className="mt-5 rounded-control bg-canvas p-4 shadow-card">
      <p className="font-heading text-[16px] font-[450] leading-6 tracking-[-0.16px] text-ink">Деньги сначала резервируются</p>
      <p className="mt-1 font-body text-[12px] leading-4 text-secondary">Переведем после подтверждения ключей обеими сторонами. При отмене действуют условия возврата.</p>
    </div>
    <h2 className="mt-6 font-heading text-[24px] font-[450] leading-8 tracking-[-0.24px] text-ink">Стоимость</h2>
    <div className="mt-2 font-body text-[14px] leading-4 tracking-[-0.14px] text-ink">
      <div className="flex items-baseline gap-2"><span className="flex-none">Аренда 1 месяца</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(rentAmount)}</span></div>
      <div className="mt-2 flex items-baseline gap-2"><span className="flex-none">Залог</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(rentAmount)}</span></div>
      <div className="mt-4 flex items-baseline gap-2 font-heading text-[16px] font-[450] leading-6 tracking-[-0.16px] text-ink"><span className="flex-none">Итого</span><span aria-hidden="true" className="payment-price-leader mb-1 min-w-3 flex-1" /><span className="flex-none">{formatRubles(total)}</span></div>
    </div>
    {error && <p className="mt-2 text-caption text-danger" role="alert">{error}</p>}
  </section>;
}

function formatRubles(amount: number) {
  return `${Math.round(amount).toLocaleString("ru-RU")} ₽`;
}

function PaymentInfoRow({ icon, title, description }: { icon: ReactNode; title: string; description: string }) {
  return <div className="flex items-center gap-3">
    <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-[#F7F7F8] text-ink">{icon}</span>
    <span className="min-w-0 flex-1"><span className="block font-heading text-[14px] font-[450] leading-5 tracking-[-0.14px] text-ink">{title}</span><span className="mt-1 block font-body text-[12px] leading-4 text-secondary">{description}</span></span>
  </div>;
}

function ShieldCheckIcon() {
  return <svg className="size-6" fill="none" viewBox="0 0 24 24"><path d="M12 3 19 6v5c0 4.7-2.9 8-7 10-4.1-2-7-5.3-7-10V6l7-3Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7"/><path d="m9 12 2 2 4-4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"/></svg>;
}

function KeySearchIcon() {
  return <svg className="size-6" fill="none" viewBox="0 0 24 24"><circle cx="9.5" cy="9.5" r="5.5" stroke="currentColor" strokeWidth="1.7"/><path d="m13.5 13.5 5.5 5.5 2-2m-5 0 2-2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7"/></svg>;
}

function ClockIcon() {
  return <svg aria-hidden="true" className="size-8" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8"/><path d="M12 7v5l3 2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"/></svg>;
}

function ContractTermsSkeleton() {
  return <section aria-label="Загружаем актуальные условия договора" className="pb-4" role="status">
    <div aria-hidden="true" className="h-8 w-3/4 rounded-control deal-skeleton" />
    <div aria-hidden="true" className="mt-2 h-4 w-1/2 rounded-control deal-skeleton" />
    <div aria-hidden="true" className="mt-6 h-9 rounded-pill deal-skeleton" />
    <div className="mt-4 grid gap-4">
      <div aria-hidden="true" className="h-28 rounded-sheet deal-skeleton" />
      <div aria-hidden="true" className="h-36 rounded-sheet deal-skeleton" />
      <div aria-hidden="true" className="h-28 rounded-sheet deal-skeleton" />
    </div>
    <span className="sr-only">Загружаем последнюю версию условий аренды</span>
  </section>;
}

function RentalTerms({ selected, corrected, onShowFull, onShowSummary, onOpen }: { selected: "terms" | "full-terms"; corrected: boolean; onShowFull: () => void; onShowSummary: () => void; onOpen: (title: string) => void }) {
  return (
    <section aria-labelledby="rental-terms-title" className="pb-4">
      <div className="sticky top-0 z-10 bg-canvas pb-4 pt-4 @md:pt-6">
        <header className="flex flex-col gap-2">
          <h1 className="text-heading-large font-medium" id="rental-terms-title">Проверьте условия</h1>
          <p className="text-caption text-secondary">Версия {corrected ? "2" : "1"} от 16 ноября 2026</p>
        </header>
        <TermsToggle className="mt-3" selected={selected === "terms" ? "summary" : "full"} onShowFull={onShowFull} onShowSummary={onShowSummary} />
      </div>
      {selected === "terms" ? <div className="grid gap-4">
        {corrected ? <article className="rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 shadow-card">
          <span className="inline-flex min-h-6 items-center rounded-pill bg-[#F2FFF6] px-3 py-1 text-[12px] font-medium leading-4 text-[#166536]">Все в порядке, можно подписывать</span>
          <h2 className="mt-2 text-[20px] font-semibold leading-6 text-ink">Ключевые условия совпадают</h2>
        </article> : <MismatchCard />}
        <section>
          <h2 className="mb-2 text-[16px] font-normal leading-5 text-ink">Сводка по аренде</h2>
          <div className="grid gap-1 rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 shadow-card"><SummaryRow label="Аренда в месяц" value="45 000 ₽" /><SummaryRow label="Залог" value="45 000 ₽" /><SummaryRow label="Передача ключей" value="20 ноября 2026" /><SummaryRow label="Срок" value="20.11.2026 — 19.11.2027" /></div>
          <div className="mt-3">
            <h3 className="mb-2 text-[16px] font-normal leading-5 text-ink">Пояснения к договору</h3>
            <div className="grid gap-1 rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 shadow-card">
              <SummaryRow label="Возврат залога" value="Если нет долгов и ущерба" />
              <SummaryRow label="Досрочный выезд" value="Предупредить за 3 месяца" />
              <SummaryRow label="Износ квартиры" value="Учитывается при возврате" />
              <SummaryRow label="Обязанности" value="Наниматель бережет имущество; наймодатель следит за системами" />
            </div>
          </div>
        </section>
      </div> : <div className="grid gap-4">
        {!corrected && <button className="flex w-full items-center gap-4 rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 text-left" onClick={() => onOpen("Договор найма жилого помещения")} type="button">
          <span className="flex size-12 flex-none items-center justify-center rounded-[16px] bg-[#FFF6F6] text-[#E84B4B]"><AlertOutlineIcon /></span>
          <span className="min-w-0 flex-1">
            <span className="block whitespace-nowrap text-heading-small font-medium text-ink">Пункт 6.2 требует проверки</span>
            <span className="mt-1 block text-[12px] leading-4 text-[#646D75]">Откройте договор или<br />вернитесь к ИИ-сверке.</span>
          </span>
          <ChevronIcon />
        </button>}
        <div className="rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 shadow-card">
          <DocumentRow title="Договор найма жилого помещения" onClick={() => onOpen("Договор найма жилого помещения")} />
          <DocumentRow title="Дополнительное соглашение" onClick={() => onOpen("Дополнительное соглашение")} />
          <DocumentRow title="Соглашение о бронировании" onClick={() => onOpen("Соглашение о бронировании")} />
        </div>
      </div>}
    </section>
  );
}

function MismatchCard({ full = false }: { full?: boolean }) {
  return <article className="rounded-[20px] border border-[#F2F1F0] bg-canvas p-4 shadow-card">
    <span className="inline-flex min-h-6 items-center rounded-pill bg-[#FFF6F6] px-3 py-1 text-[12px] font-medium leading-4 text-[#E84B4B]">Необходимо обратить внимание</span>
    <h2 className="mt-2 text-[20px] font-semibold leading-6 text-ink">Найдено расхождение условий</h2>
    <p className="mt-1 text-caption leading-5 text-secondary">Сначала уточните, кто платит за ремонт техники при обычном износе.</p>
    <div className="mt-4 border-t border-[#E8E8E8] pt-4">
      <p className="text-[16px] font-medium leading-5 text-ink">{repairClause}</p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-3 gap-y-2 text-caption leading-4">
        <span className="text-secondary">В договоре</span>
        <span className="text-right text-ink">{rentalConditions[0].inContract}</span>
        <span className="text-secondary">По согласованным условиям</span>
        <span className="text-right text-ink">{rentalConditions[0].agreed}</span>
      </div>
    </div>
  </article>;
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="flex min-h-6 items-center justify-between gap-3 text-[12px] leading-4"><span className="text-secondary">{label}</span><span className="text-right text-ink">{value}</span></div>;
}

const contractClauses = [
  "Пункт 1. Предмет договора",
  "Пункт 2. Срок найма",
  "Пункт 3. Размер и порядок оплаты",
  "Пункт 4. Обеспечительный платеж",
  "Пункт 5. Передача квартиры и ключей",
  "Пункт 6. Обязанности сторон",
  repairClause,
  "Пункт 7. Ответственность сторон",
  "Пункт 8. Расторжение договора",
  "Другое условие",
];

function ChangeProposal({ selected, comment, error, mismatches, onSelect, onCommentChange }: { selected: string; comment: string; error: string; mismatches: ReturnType<typeof findContractMismatches>; onSelect: (value: string) => void; onCommentChange: (value: string) => void }) {
  return <section aria-labelledby="change-proposal-title" className="pb-4">
    <h1 className="text-heading-large font-medium" id="change-proposal-title">Предложить изменения</h1>
    <p className="mt-1 text-[14px] leading-5 text-secondary">Выберите пункт договора и напишите, что нужно изменить</p>
    <label className="mt-5 block text-[14px] font-medium text-ink" htmlFor="contract-clause">Пункт договора</label>
    <select id="contract-clause" className="mt-2 h-12 w-full rounded-control border-0 bg-surface px-3 text-[14px] leading-5 text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand" onChange={(event) => onSelect(event.target.value)} value={selected}>
      <option disabled value="">Выберите пункт договора</option>
      {contractClauses.map((clause) => <option key={clause} value={clause}>{clause}</option>)}
    </select>
    <label className="mt-5 block text-[14px] font-medium text-ink" htmlFor="change-comment">Комментарий</label>
    <textarea id="change-comment" maxLength={3000} className="mt-2 min-h-28 w-full resize-y rounded-control bg-surface p-3 text-[14px] leading-5 text-ink outline-none placeholder:text-secondary focus-visible:ring-2 focus-visible:ring-brand" onChange={(event) => onCommentChange(event.target.value)} placeholder="Опишите, что нужно изменить" value={comment} />
    {mismatches.length > 0 && <div aria-label="Готовые комментарии" className="mt-3 flex flex-wrap gap-2" role="group">
      {mismatches.flatMap((mismatch) => mismatch.suggestions.map((suggestion) => <button aria-pressed={selected === mismatch.clause && comment === suggestion} className={`rounded-[20px] px-3 py-2 text-left text-[14px] leading-5 text-brand hover:bg-secondary-action-pressed ${selected === mismatch.clause && comment === suggestion ? "bg-secondary-action-pressed" : "bg-secondary-action"}`} key={`${mismatch.clause}:${suggestion}`} onClick={() => { onSelect(mismatch.clause); onCommentChange(suggestion); }} type="button">{suggestion}</button>))}
    </div>}
    {error && <p className="mt-3 text-caption text-[#E84B4B]" role="alert">{error}</p>}
  </section>;
}

function TermsToggle({ selected, onShowFull, onShowSummary, className = "mt-6" }: { selected: "summary" | "full"; onShowFull: () => void; onShowSummary: () => void; className?: string }) {
  return (
    <div aria-label="Вид условий аренды" className={`${className} terms-switch relative grid h-10 grid-cols-2 rounded-pill bg-surface p-0.5`}>
      <span aria-hidden="true" className={`absolute inset-y-0.5 left-0.5 w-[calc(50%-2px)] rounded-pill bg-canvas shadow-sm transition-transform duration-300 ease-out ${selected === "full" ? "translate-x-full" : "translate-x-0"}`} />
      <button aria-pressed={selected === "summary"} className={`relative z-[1] rounded-pill px-3 text-caption transition-colors duration-200 ${selected === "summary" ? "text-ink" : "text-secondary"}`} onClick={onShowSummary} type="button">Кратко</button>
      <button aria-pressed={selected === "full"} className={`relative z-[1] rounded-pill px-3 text-caption transition-colors duration-200 ${selected === "full" ? "text-ink" : "text-secondary"}`} onClick={onShowFull} type="button">Весь документ</button>
    </div>
  );
}

function TermCard({ icon, title, description, highlighted = false }: { icon: "alert" | "payment" | "key" | "utilities" | "rules" | "people"; title: string; description: ReactNode; highlighted?: boolean }) {
  return (
    <article className={`flex gap-3 rounded-card p-3 ${highlighted ? "bg-secondary-action" : "bg-surface"}`}>
      <span className={`flex size-11 flex-none items-center justify-center rounded-control bg-canvas ${highlighted ? "text-brand" : "text-ink"}`}><TermIcon kind={icon} /></span>
      <div className="min-w-0 flex-1 pr-1">
        <h2 className="text-body font-medium text-ink">{title}</h2>
        <p className="mt-1 whitespace-pre-line text-caption leading-5 text-secondary">{description}</p>
      </div>
      <span aria-hidden="true" className="mt-1 flex size-7 flex-none items-center justify-center text-secondary"><EditIcon /></span>
    </article>
  );
}

function DocumentRow({ title, onClick, titleClassName = "text-heading-small font-medium text-ink", compact = false }: { title: string; onClick: () => void; titleClassName?: string; compact?: boolean }) {
  return (
    <button className={`flex w-full items-center gap-4 border-b border-[#ECECEC] text-left last:border-b-0 ${compact ? "mb-3 min-h-[60px] pb-3 last:mb-0 last:min-h-12 last:border-b-0 last:pb-0" : "min-h-[72px] py-3"}`} onClick={onClick} type="button">
      <span className="flex size-12 flex-none items-center justify-center rounded-[16px] bg-[#F7F7F8] text-ink"><DocumentIcon /></span>
      <span className={`min-w-0 flex-1 ${titleClassName}`}>{title}</span>
      <ChevronIcon />
    </button>
  );
}

function AlertOutlineIcon() {
  return <svg aria-hidden="true" className="size-7" fill="none" viewBox="0 0 24 24"><path d="M12 3.25 1.9 20.5h20.2L12 3.25Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" /><path d="M12 9v5m0 2.5h.01" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" /></svg>;
}

function DocumentSectionTag({ children, onClick, warning = false, neutral = false, ...props }: { children: ReactNode; onClick: () => void; warning?: boolean; neutral?: boolean; "aria-label"?: string }) {
  return <button {...props} className={`rounded-pill px-2 py-1 text-[14px] leading-5 transition-colors ${neutral ? "bg-surface text-secondary hover:bg-[#E8E8E8]" : warning ? "bg-[#FFF6F6] text-[#E84B4B] hover:bg-[#FDECEC]" : "bg-[#F2FFF6] text-[#166536] hover:bg-[#E8F8EE]"}`} onClick={onClick} type="button">{children}</button>;
}

function RentalDocument({ title, initialPage, onPageChange, highlight, readOnly = false, onOpenHistory }: { title: string; initialPage: number; onPageChange: (page: number) => void; highlight: DocumentHighlight | null; readOnly?: boolean; onOpenHistory: () => void }) {
  const [currentPage, setCurrentPage] = useState(1);
  const restoredPosition = useRef(false);
  const pageCount = 5;

  useEffect(() => {
    if (restoredPosition.current) return;
    restoredPosition.current = true;
    if (initialPage <= 1) return;
    const root = document.querySelector<HTMLElement>("[data-contract-scroll]");
    const target = document.querySelector<HTMLElement>(`[data-contract-page="${initialPage}"]`);
    if (!root || !target) return;
    root.scrollTop = target.getBoundingClientRect().top - root.getBoundingClientRect().top + root.scrollTop;
  }, [initialPage]);

  useEffect(() => {
    const root = document.querySelector<HTMLElement>("[data-contract-scroll]");
    const pages = Array.from(document.querySelectorAll<HTMLElement>("[data-contract-page]"));
    if (!root || pages.length === 0) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) {
        const page = Number((visible.target as HTMLElement).dataset.contractPage);
        setCurrentPage(page);
        onPageChange(page);
      }
    }, { root, threshold: [0.1, 0.35, 0.6], rootMargin: "-12% 0px -52% 0px" });
    pages.forEach((page) => observer.observe(page));
    return () => observer.disconnect();
  }, [onPageChange]);

  return (
    <section aria-label={`Просмотр документа: ${title}`} className="pb-3">
      <div className="sticky top-0 z-10 mb-3 flex items-center justify-between"><span className="rounded-pill bg-secondary-action px-3 py-1 text-caption text-brand">{currentPage} из {pageCount}</span>{readOnly && <button className="rounded-pill bg-secondary-action px-3 py-1 text-caption text-brand" onClick={onOpenHistory} type="button">История правок</button>}</div>
      <div className="grid gap-3">
        {Array.from({ length: pageCount }, (_, index) => (
          <article className="space-y-3 rounded-control bg-canvas p-4 text-[14px] leading-relaxed text-ink shadow-card" data-contract-page={index + 1} key={index}>
            {index === 0 && <h2 className="text-center text-heading-small font-medium">Договор найма квартиры</h2>}
            {contractSections[index].map((group) => (
              <section
                className={`space-y-3 rounded-control ${(group.section === highlight?.section || (highlight?.section === 8 && group.section === 9)) ? "bg-secondary-action p-2 ring-2 ring-brand" : ""}`}
                data-contract-section={group.section}
                key={group.section}
              >
                {group.paragraphs.map((paragraph, paragraphIndex) => (
                  <p className={/^[1-9]\. /.test(paragraph) ? "font-semibold" : ""} key={paragraphIndex}>{paragraph}</p>
                ))}
              </section>
            ))}
            <span className="block text-right text-caption text-secondary">{index + 1}</span>
          </article>
        ))}
      </div>
    </section>
  );
}

function HistoryDialog({ proposals, role, busy, error, onClose, onContinue, onHome, onResolve, afterSubmit = false, readOnly = false }: { proposals: ContractProposal[]; role: ChatRole; busy: boolean; error: string; onClose: () => void; onContinue: () => void; onHome: () => void; onResolve: (id: string, status: "accepted" | "rejected") => void; afterSubmit?: boolean; readOnly?: boolean }) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-ink/30 px-4 py-6" role="presentation">
      <section aria-labelledby="history-title" aria-modal="true" className="flex max-h-full w-full max-w-sm flex-col rounded-sheet bg-canvas p-5 shadow-card" role="dialog">
        <h2 className="text-heading-small font-medium" id="history-title">История правок</h2>
        <div className="no-scrollbar mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto">
          {error && <p className="text-caption text-[#E84B4B]" role="alert">{error}</p>}
          {proposals.length === 0 ? <p className="text-caption text-secondary">Изменений в условиях пока нет.</p> : proposals.map((proposal) => (
            <article className="rounded-[16px] border border-[#F2F1F0] p-3" key={proposal.id}>
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-[14px] font-medium text-ink">{normalizeRussianUiText(proposal.clause)}</h3>
                <span className={`flex-none text-[12px] ${proposal.status === "accepted" ? "text-[#166536]" : proposal.status === "rejected" ? "text-[#E84B4B]" : "text-secondary"}`}>
                  {proposal.status === "accepted" ? "Подтверждено" : proposal.status === "rejected" ? "Отклонено" : "На рассмотрении"}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-[14px] leading-5 text-secondary">{proposal.comment}</p>
              <p className="mt-2 text-[12px] text-secondary">{new Date(proposal.created_at).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" })}</p>
              {!readOnly && proposal.author_role !== role && proposal.status === "pending" && <div className="mt-3 grid grid-cols-2 gap-2">
                <button className="min-h-10 rounded-control bg-[#F2FFF6] px-2 text-[14px] font-medium text-[#166536] disabled:opacity-50" disabled={busy} onClick={() => onResolve(proposal.id, "accepted")} type="button">Подтвердить</button>
                <button className="min-h-10 rounded-control bg-[#FFF6F6] px-2 text-[14px] font-medium text-[#E84B4B] disabled:opacity-50" disabled={busy} onClick={() => onResolve(proposal.id, "rejected")} type="button">Отклонить</button>
              </div>}
            </article>
          ))}
        </div>
        {afterSubmit ? <div className="mt-4 grid flex-none gap-2">
          <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-primary px-6 text-button font-medium text-on-primary" onClick={onHome} type="button">На главную</button>
          <button className="flex h-[52px] w-full items-center justify-center rounded-button bg-surface px-6 hover:brightness-95 active:brightness-90 text-button font-medium text-ink" onClick={onContinue} type="button">Продолжить проверку условий</button>
        </div> : <button className="mt-4 flex h-11 flex-none items-center justify-center rounded-button bg-primary text-button font-medium text-on-primary" onClick={onClose} type="button">Закрыть</button>}
      </section>
    </div>
  );
}


function TermIcon({ kind }: { kind: "alert" | "payment" | "key" | "utilities" | "rules" | "people" }) {
  const paths: Record<typeof kind, ReactNode> = {
    alert: <><path d="M12 3 2.8 19h18.4L12 3Z" /><path d="M12 9v4m0 3h.01" /></>,
    payment: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 9h18m-14 6h4" /></>,
    key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8m-3 3 2 2m-5 1 2 2" /></>,
    utilities: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2M8 3l1 2m7-2-1 2" /></>,
    rules: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5m-9 4h6m-6 4h6" /></>,
    people: <><circle cx="9" cy="8" r="3" /><path d="M3 19c0-3 2.4-5 6-5s6 2 6 5m2-13a3 3 0 0 1 0 6m1 2c2 .5 3 2 3 4" /></>,
  };
  return <svg aria-hidden="true" className="size-6" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24">{paths[kind]}</svg>;
}

function EditIcon() {
  return <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4.3-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>;
}

function ChevronIcon() {
  return <svg aria-hidden="true" className="size-5 flex-none" fill="none" viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}

function PrepareChevronIcon() {
  return <img alt="" aria-hidden="true" className="size-6 flex-none" height={24} src="/assets/icon-chevron.svg" width={24} />;
}

function DownloadIcon() {
  return <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 19v2h16v-2" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}

function DocumentIcon() {
  return <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M6 3h8l5 5v13H6z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.7" /><path d="M14 3v5h5m-9 4h6m-6 4h6" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>;
}

function ConsentRow({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="relative mt-5 flex! cursor-pointer items-start gap-3 py-1 text-caption text-secondary">
      <input aria-label="Согласие на обработку персональных данных" checked={checked} className="peer absolute left-0 top-0 h-5! w-5! cursor-pointer opacity-0!" onChange={(event) => onChange(event.target.checked)} type="checkbox" />
      <span aria-hidden="true" className="mt-px flex size-5 shrink-0 items-center justify-center rounded-[6px] border border-brand bg-[#E0E2E4] transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
        <svg className={`size-3.5 text-white transition-opacity ${checked ? "opacity-100" : "opacity-0"}`} fill="none" viewBox="0 0 20 20"><path d="m4 10 4 4 8-8" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" /></svg>
      </span>
      <span className="min-w-0 flex-1">Я соглашаюсь с <span className="text-brand underline underline-offset-2">условиями обработки персональных данных</span></span>
    </label>
  );
}
