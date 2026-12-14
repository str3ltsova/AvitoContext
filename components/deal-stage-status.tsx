"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { useEffect, useState } from "react";
import { CONTRACT_AWAITING_SIGNATURE, CONTRACT_CHANGES_PENDING, CONTRACT_GOSKEY_SIGNING, CONTRACT_LANDLORD_SIGNED, CONTRACT_SIGNED, CONTRACT_TENANT_SIGNED, getActiveDealIdStorageKey, getContractSignatureNotificationStorageKey, getContractStageStorageKey, mergeContractSignatureStatus } from "@/lib/contract-stage";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { formatMoveInDate } from "@/lib/deal";
import type { ChatRole } from "@/lib/chat";

export function DealStageStatus({ accountMode, role }: { accountMode: boolean; role: ChatRole }) {
  const [awaitingSignature, setAwaitingSignature] = useState(false);
  const [signingViaGovKey, setSigningViaGovKey] = useState(false);
  const [waitingForOtherSignature, setWaitingForOtherSignature] = useState(false);
  const [changesPending, setChangesPending] = useState(false);
  const [contractSigned, setContractSigned] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [handoverDay, setHandoverDay] = useState(false);
  const [moveIn, setMoveIn] = useState<string | null>(null);
  const [serviceStatus, setServiceStatus] = useState<string | null>(null);
  const [accountRoleMismatch, setAccountRoleMismatch] = useState(false);
  const [loading, setLoading] = useState(accountMode);

  useEffect(() => {
    let active = true;
    const key = getContractStageStorageKey(accountMode);
    const applyLocalSignatureState = () => {
      const state = window.localStorage.getItem(key);
      if (role === "landlord" && state === CONTRACT_LANDLORD_SIGNED || role === "tenant" && state === CONTRACT_TENANT_SIGNED) {
        setWaitingForOtherSignature(true);
        setSigningViaGovKey(false);
        setAwaitingSignature(false);
        setContractSigned(false);
      } else if (state === CONTRACT_SIGNED) {
        setContractSigned(true);
        setWaitingForOtherSignature(false);
        setSigningViaGovKey(false);
        setAwaitingSignature(false);
      }
    };
    const sync = () => {
      if (accountMode) return;
      const state = window.localStorage.getItem(key);
      setAwaitingSignature(state === CONTRACT_AWAITING_SIGNATURE);
      setChangesPending(state === CONTRACT_CHANGES_PENDING);
      setContractSigned(state === CONTRACT_SIGNED);
      const tenantSigned = state === CONTRACT_TENANT_SIGNED || state === CONTRACT_SIGNED;
      const landlordSigned = state === CONTRACT_LANDLORD_SIGNED || state === CONTRACT_SIGNED;
      setWaitingForOtherSignature(role === "tenant" ? tenantSigned && state !== CONTRACT_SIGNED : landlordSigned && state !== CONTRACT_SIGNED);
      setSigningViaGovKey(state === CONTRACT_GOSKEY_SIGNING || (role === "tenant" ? landlordSigned && !tenantSigned : tenantSigned && !landlordSigned));
      if (state === CONTRACT_GOSKEY_SIGNING || state === CONTRACT_TENANT_SIGNED || state === CONTRACT_LANDLORD_SIGNED || state === CONTRACT_SIGNED) setAwaitingSignature(false);
      applyLocalSignatureState();
    };
    const syncDealContractStatus = (event: Event) => {
      const { dealId, status } = (event as CustomEvent<{ dealId: string | null; status: string | null }>).detail ?? {};
      const currentDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
      if (!dealId || dealId !== currentDealId || !status) return;
      if (status === "signed") {
        setContractSigned(true);
        setWaitingForOtherSignature(false);
        setSigningViaGovKey(false);
        setAwaitingSignature(false);
        return;
      }
      if (!["signing", "tenant_signed", "landlord_signed"].includes(status)) return;
      const ownSigned = status === (role === "landlord" ? "landlord_signed" : "tenant_signed");
      setContractSigned(false);
      setWaitingForOtherSignature(ownSigned);
      setSigningViaGovKey(!ownSigned);
      setAwaitingSignature(false);
    };
    const syncPaymentStatus = (event: Event) => {
      const { dealId, status } = (event as CustomEvent<{ dealId: string | null; status: string | null }>).detail ?? {};
      const currentDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
      if (dealId && dealId === currentDealId && status === "paid") setPaymentComplete(true);
    };
    const loadIncomingChanges = async () => {
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) {
          if (active) setServiceStatus("not_connected");
          applyLocalSignatureState();
          return;
        }
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { role?: string; deals: { id: string; tenant_id: string | null; service_status: string; contract_status?: string; current_stage?: string; move_in?: string; created_at?: string }[] };
        if (result.role && result.role !== role) {
          if (active) {
            setAccountRoleMismatch(true);
            setAwaitingSignature(false);
            setSigningViaGovKey(false);
            setWaitingForOtherSignature(false);
            setContractSigned(false);
            setServiceStatus(null);
          }
          return;
        }
        if (active) setAccountRoleMismatch(false);
        const { deals } = result;
        const linkedDeals = deals
          .filter((deal) => deal.tenant_id && (deal.service_status === "invited" || deal.service_status === "connected"))
          .sort((left, right) => (right.created_at ?? "").localeCompare(left.created_at ?? ""));
        const preferredDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
        const linked = preferredDealId ? linkedDeals.filter((deal) => deal.id === preferredDealId) : linkedDeals.slice(0, 1);
        const selectedDeal = linked[0];
        if (active) setHandoverDay(selectedDeal?.contract_status === "signed" && selectedDeal.current_stage === "acceptance");
        if (active) setMoveIn(selectedDeal?.move_in ?? null);
        if (active) setServiceStatus(selectedDeal?.service_status ?? "not_connected");
        if (active) setPaymentComplete(Boolean(selectedDeal?.contract_status === "signed" && selectedDeal.current_stage && selectedDeal.current_stage !== "contract"));
        if (role === "tenant") {
          const dealSigned = linked.some((deal) => deal.contract_status === "signed");
          const dealSigning = linked.some((deal) => ["signing", "tenant_signed", "landlord_signed"].includes(deal.contract_status ?? ""));
          const tenantAlreadySigned = linked.some((deal) => deal.contract_status === "tenant_signed" || deal.contract_status === "signed");
          const dealAwaitingSignature = linked.some((deal) => deal.contract_status === "sent");
          if (active) {
            setSigningViaGovKey(dealSigning && !tenantAlreadySigned);
            setWaitingForOtherSignature(tenantAlreadySigned && !dealSigned);
            setContractSigned(dealSigned);
            setAwaitingSignature(!dealSigning && dealAwaitingSignature && !dealSigned);
          }
          const notificationsResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
          if (notificationsResponse.ok) {
            const notifications = await notificationsResponse.json() as { notifications?: { deal_id: string; kind: string; title: string }[] };
            const connectedIds = new Set(linked.filter((deal) => deal.service_status === "connected").map((deal) => deal.id));
            if (active) {
              setPaymentComplete(linked.some((deal) => deal.contract_status === "signed" && deal.current_stage && deal.current_stage !== "contract") || (notifications.notifications ?? []).some((notification) => notification.kind === "payment_completed" && connectedIds.has(notification.deal_id)));
              const locallySent = window.localStorage.getItem(key) === CONTRACT_AWAITING_SIGNATURE;
              const sentForConnectedDeal = (notifications.notifications ?? []).some((notification) => notification.kind === "signature_sent" && connectedIds.has(notification.deal_id));
              const noticeStatus = linked.reduce<string | null>((status, deal) => mergeContractSignatureStatus(status ?? deal.contract_status, notifications.notifications ?? [], deal.id), null);
              const notifiedLandlordSigned = noticeStatus === "landlord_signed" || noticeStatus === "signed";
              const tenantStartedSigning = !dealSigned && !tenantAlreadySigned && (notifications.notifications ?? []).some((notification) => notification.kind === "tenant_signing" && connectedIds.has(notification.deal_id));
              const locallySigning = window.localStorage.getItem(key) === CONTRACT_GOSKEY_SIGNING;
              setSigningViaGovKey((dealSigning || tenantStartedSigning || locallySigning || notifiedLandlordSigned) && !tenantAlreadySigned);
              setContractSigned(dealSigned || noticeStatus === "signed");
              setAwaitingSignature(!tenantStartedSigning && !dealSigning && !dealSigned && !tenantAlreadySigned && !locallySigning && !notifiedLandlordSigned && (locallySent || sentForConnectedDeal));
            }
          }
          return;
        }
        if (role !== "landlord") return;
        const dealSigned = linked.some((deal) => deal.contract_status === "signed");
        const dealSigning = linked.some((deal) => ["signing", "tenant_signed", "landlord_signed"].includes(deal.contract_status ?? ""));
        const landlordAlreadySigned = linked.some((deal) => deal.contract_status === "landlord_signed" || deal.contract_status === "signed");
        const dealAwaitingSignature = linked.some((deal) => deal.contract_status === "sent");
        if (active) {
          setSigningViaGovKey(dealSigning && !landlordAlreadySigned);
          setWaitingForOtherSignature(landlordAlreadySigned && !dealSigned);
          setContractSigned(dealSigned);
        }
        if (active && dealSigned) {
          setContractSigned(true);
          setAwaitingSignature(false);
        } else if (active && dealAwaitingSignature) {
          setAwaitingSignature(true);
        }
        const noticesResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        let tenantStartedSigning = false;
        if (noticesResponse.ok) {
          const notices = await noticesResponse.json() as { notifications?: { deal_id: string; kind: string; title: string }[] };
          const dealIds = new Set(linked.map((deal) => deal.id));
          if (active) setPaymentComplete(linked.some((deal) => deal.contract_status === "signed" && deal.current_stage && deal.current_stage !== "contract") || (notices.notifications ?? []).some((notice) => notice.kind === "payment_completed" && dealIds.has(notice.deal_id)));
          const noticeStatus = linked.reduce<string | null>((status, deal) => mergeContractSignatureStatus(status ?? deal.contract_status, notices.notifications ?? [], deal.id), null);
          tenantStartedSigning = !landlordAlreadySigned && (notices.notifications ?? []).some((notice) => notice.kind === "tenant_signing" && dealIds.has(notice.deal_id));
          if (active) {
            if (tenantStartedSigning && !dealSigning) setSigningViaGovKey(true);
            if (noticeStatus === "tenant_signed") {
              setSigningViaGovKey(true);
              setWaitingForOtherSignature(false);
            }
            if (noticeStatus === "landlord_signed") {
              setSigningViaGovKey(false);
              setWaitingForOtherSignature(true);
              setAwaitingSignature(false);
            }
            if (noticeStatus === "signed") {
              setContractSigned(true);
              setAwaitingSignature(false);
              setWaitingForOtherSignature(false);
              setSigningViaGovKey(false);
            }
          }
        }
        if (!accountMode) applyLocalSignatureState();
        const results = await Promise.all(linked.map(async (deal) => {
          const historyResponse = await fetchAccountApi(`/api/deals/${encodeURIComponent(deal.id)}/contract-changes`, { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
          if (!historyResponse.ok) return false;
          const history = await historyResponse.json() as { proposals: { author_role: string; status: string }[] };
          return history.proposals.some((proposal) => proposal.author_role === "tenant" && proposal.status === "pending");
        }));
        const hasPendingTenantChanges = results.some(Boolean);
        if (active) {
          setChangesPending(hasPendingTenantChanges);
          if (dealSigned) {
            setContractSigned(true);
            setAwaitingSignature(false);
          } else if (hasPendingTenantChanges) {
            setAwaitingSignature(false);
          } else {
            let signatureNotice: { kind?: string; deal_id?: string | null } | null = null;
            try { signatureNotice = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { kind?: string; deal_id?: string | null } | null; } catch { /* Ignore malformed local demo data. */ }
            const signatureWasSent = signatureNotice?.kind === "signature_sent" && linked.some((deal) => deal.id === signatureNotice?.deal_id);
            const shouldAwaitSignature = (dealAwaitingSignature || signatureWasSent) && !hasPendingTenantChanges && !tenantStartedSigning;
            if (shouldAwaitSignature) {
              window.localStorage.setItem(key, CONTRACT_AWAITING_SIGNATURE);
              window.dispatchEvent(new Event("storage"));
            }
            setAwaitingSignature(shouldAwaitSignature || (!tenantStartedSigning && window.localStorage.getItem(key) === CONTRACT_AWAITING_SIGNATURE));
          }
        }
      } catch { /* Preserve local contract-stage state if the API is offline. */ }
      finally { if (active) setLoading(false); }
    };
    sync();
    void loadIncomingChanges();
    window.addEventListener("storage", sync);
    window.addEventListener("service-invitation-update", loadIncomingChanges);
    window.addEventListener("deal-contract-status", syncDealContractStatus);
    window.addEventListener("deal-payment-status", syncPaymentStatus);
    const timer = window.setInterval(() => { void loadIncomingChanges(); }, 15000);
    return () => {
      active = false;
      window.removeEventListener("storage", sync);
      window.removeEventListener("service-invitation-update", loadIncomingChanges);
      window.removeEventListener("deal-contract-status", syncDealContractStatus);
      window.removeEventListener("deal-payment-status", syncPaymentStatus);
      window.clearInterval(timer);
    };
  }, [accountMode, role]);

  const needsContract = serviceStatus === "connected";
  if (loading) return <span aria-label="Загружаем статус сделки" className="inline-flex h-5 items-center gap-2" role="status">
    <span aria-hidden="true" className="size-2 rounded-full bg-white/55" />
    <span aria-hidden="true" className="h-[18px] w-40 rounded-control border border-white/10 bg-white/20" />
  </span>;
  const moveInDate = formatMoveInDate(moveIn);
  const label = accountRoleMismatch
    ? `Войдите в аккаунт ${role === "landlord" ? "Игоря" : "Анны"}`
    : handoverDay ? "День приемки"
    : paymentComplete
    ? role === "landlord" && moveInDate ? `Переезд — ${moveInDate}` : "Подготовка к переезду"
    : contractSigned
    ? role === "landlord" ? "Ожидаем оплату от Анны" : "Внесите первый платеж и залог"
    : waitingForOtherSignature
      ? "Ожидание подписания"
    : signingViaGovKey
      ? "Подпишите договор через Госключ"
      : awaitingSignature
    ? role === "landlord" ? "Ожидаем подтверждение условий" : "Подтвердите условия договора"
    : changesPending
      ? "Пришли правки по договору"
      : needsContract
        ? role === "landlord" ? "Загрузите договор" : "Ожидание договора"
        : serviceStatus === "invited" || !accountMode ? "Приглашение отправлено" : serviceStatus === "not_connected" ? "Сервис не подключен" : "Статус сделки недоступен";
  const tenantWaiting = role === "tenant" && (serviceStatus === "invited" || needsContract) && !awaitingSignature && !changesPending && !signingViaGovKey && !waitingForOtherSignature && !contractSigned;
  const dotClass = accountRoleMismatch
    ? "bg-[#9299A2]"
    : handoverDay ? "bg-[#39db59]"
    : (contractSigned && !paymentComplete && role === "landlord") || waitingForOtherSignature || (awaitingSignature && role === "landlord" && !signingViaGovKey) || tenantWaiting
    ? "bg-[#FF9F0A]"
    : serviceStatus === "not_connected" || (accountMode && !serviceStatus) ? "bg-[#9299A2]" : "bg-[#39db59]";

  return <><span aria-hidden="true" className={`size-2 flex-none rounded-full ${dotClass}`} />{label}</>;
}
