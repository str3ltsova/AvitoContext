"use client";

import { fetchAccountApi } from "@/lib/account-api";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { ChatRole } from "@/lib/chat";
import { CONTRACT_GOSKEY_SIGNING, CONTRACT_LANDLORD_SIGNED, CONTRACT_SIGNED, CONTRACT_TENANT_SIGNED, getActiveDealIdStorageKey, getContractReadyStorageKey, getContractSignatureNotificationStorageKey, getContractStageStorageKey, mergeContractSignatureStatus } from "@/lib/contract-stage";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type DealStatus = "loading" | "invited" | "connected" | "other" | "error";

export function DealOpenAction({ href, role, accountMode }: { href: string; role: ChatRole; accountMode: boolean }) {
  const needsTenantGate = accountMode && role === "tenant";
  const [status, setStatus] = useState<DealStatus>(needsTenantGate ? "loading" : "other");
  const [contractReady, setContractReady] = useState(false);
  const [sentContractHref, setSentContractHref] = useState<string | null>(null);
  const [contractDealId, setContractDealId] = useState<string | null>(null);
  const [invitationDeclined, setInvitationDeclined] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [awaitingSignature, setAwaitingSignature] = useState(false);
  const [signingViaGovKey, setSigningViaGovKey] = useState(false);
  const [ownSignatureDone, setOwnSignatureDone] = useState(false);
  const [paymentDue, setPaymentDue] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [handoverDay, setHandoverDay] = useState(false);
  const [landlordStatusResolved, setLandlordStatusResolved] = useState(!(accountMode && role === "landlord"));
  const [accountRoleMismatch, setAccountRoleMismatch] = useState(false);
  const refreshSequence = useRef(0);
  const [invitationSending, setInvitationSending] = useState(false);
  const [invitationError, setInvitationError] = useState("");
  const [navigationResolving, setNavigationResolving] = useState(false);
  const [navigationError, setNavigationError] = useState("");

  const termsHrefForDeal = useCallback((dealId: string) => {
    const target = new URL(href, window.location.origin);
    target.searchParams.set("step", "terms");
    target.searchParams.set("deal", dealId);
    return `${target.pathname}?${target.searchParams.toString()}`;
  }, [href]);

  useEffect(() => {
    if (!accountMode || !contractDealId || !ownSignatureDone || paymentDue) return;
    window.dispatchEvent(new CustomEvent("deal-contract-status", {
      detail: { dealId: contractDealId, status: role === "landlord" ? "landlord_signed" : "tenant_signed" },
    }));
  }, [accountMode, contractDealId, ownSignatureDone, paymentDue, role]);

  const refresh = useCallback(async () => {
    if (!accountMode) return null;
    const requestId = ++refreshSequence.current;
    let resolvedDealId: string | null = null;
    const readyKey = getContractReadyStorageKey(accountMode);
    let tenantNoticeStatus: string | null = null;
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) throw new Error("Сессия не найдена");
      const requestOptions = { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" } as const;
      const [response, notificationsResponse] = await Promise.all([
        fetchAccountApi("/api/deals", requestOptions),
        fetchAccountApi("/api/notifications", requestOptions).catch(() => null),
      ]);
      if (!response.ok) throw new Error("Не удалось проверить сделку");
      const result = await response.json() as { role?: string; deals?: { id: string; service_status?: string; contract_status?: string; current_stage?: string }[] };
      if (result.role && result.role !== role) {
        setAccountRoleMismatch(true);
        setLandlordStatusResolved(true);
        setOwnSignatureDone(false);
        setSigningViaGovKey(false);
        return null;
      }
      setAccountRoleMismatch(false);
      const deals = result.deals ?? [];
      const activeDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
      const inSigningFlow = (status?: string) => ["signing", "tenant_signed", "landlord_signed"].includes(status ?? "");
      const signatureEligibleDealIds = new Set(deals.filter((deal) => deal.service_status === "connected" || deal.service_status === "invited").map((deal) => deal.id));
      let signingNoticeDealId: string | null = null;
      let tenantSigningDealId: string | null = null;
      let landlordNoticeStatus: string | null = null;
      const { notifications = [] } = notificationsResponse?.ok
        ? await notificationsResponse.json() as { notifications?: { deal_id: string; kind: string; title: string }[] }
        : {};
      if (role === "landlord") {
        if (notificationsResponse?.ok) {
          signingNoticeDealId = notifications.find((notice) => notice.kind === "tenant_signing" && Boolean(activeDealId && notice.deal_id === activeDealId) && notice.deal_id && signatureEligibleDealIds.has(notice.deal_id) && deals.some((deal) => deal.id === notice.deal_id && deal.contract_status !== "signed"))?.deal_id
            ?? notifications.find((notice) => notice.kind === "tenant_signing" && notice.deal_id && signatureEligibleDealIds.has(notice.deal_id) && deals.some((deal) => deal.id === notice.deal_id && deal.contract_status !== "signed"))?.deal_id
            ?? null;
          const candidate = deals.find((deal) => deal.id === activeDealId) ?? deals.find((deal) => deal.id === signingNoticeDealId) ?? deals.find((deal) => inSigningFlow(deal.contract_status));
          if (candidate) landlordNoticeStatus = mergeContractSignatureStatus(candidate.contract_status, notifications, candidate.id);
        }
      }
      let localNotification: { deal_id?: string | null; kind?: string; href?: string } | null = null;
      try { localNotification = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { deal_id?: string | null; kind?: string; href?: string } | null; } catch { /* Ignore malformed local demo data. */ }
      const signatureSentDealId = localNotification?.kind === "signature_sent" ? localNotification.deal_id : null;
      const selectedDeal = deals.find((deal) => deal.id === activeDealId)
        ?? deals.find((deal) => deal.id === signingNoticeDealId)
        ?? deals.find((deal) => inSigningFlow(deal.contract_status))
        ?? (role === "tenant" ? deals.find((deal) => deal.contract_status === "sent") : undefined)
        ?? deals.find((deal) => deal.id === signatureSentDealId && (deal.service_status === "connected" || deal.service_status === "invited"))
        ?? deals.find((deal) => deal.id === activeDealId && (deal.service_status === "connected" || deal.service_status === "invited"))
        ?? deals.find((deal) => deal.service_status === "connected")
        ?? deals.find((deal) => deal.service_status === "invited");
      resolvedDealId = selectedDeal?.id ?? null;
      if (requestId !== refreshSequence.current) return resolvedDealId ? { id: resolvedDealId, contractStatus: selectedDeal?.contract_status ?? null } : null;
      setContractDealId(resolvedDealId);
      if (resolvedDealId) window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), resolvedDealId);
      const localContractStage = window.localStorage.getItem(getContractStageStorageKey(accountMode));
      const localTenantSigning = role === "tenant" && localContractStage === CONTRACT_GOSKEY_SIGNING;
      const localSignedStatus = localContractStage === CONTRACT_SIGNED ? "signed" : localContractStage === CONTRACT_TENANT_SIGNED ? "tenant_signed" : localContractStage === CONTRACT_LANDLORD_SIGNED ? "landlord_signed" : null;
      // In account mode, the deal API is the shared source of truth across Anna and Igor.
      // Local demo storage can be stale on the other account after the second signature.
      const localStatusApplies = !accountMode && localSignedStatus !== null;
      const effectiveStatus = localStatusApplies ? localSignedStatus : role === "landlord" && landlordNoticeStatus ? landlordNoticeStatus : selectedDeal?.contract_status;
      const paymentCompleted = Boolean(selectedDeal?.contract_status === "signed" && selectedDeal.current_stage && selectedDeal.current_stage !== "contract")
        || notifications.some((notification) => notification.kind === "payment_completed" && notification.deal_id === selectedDeal?.id);
      setPaymentComplete(paymentCompleted);
      setHandoverDay(selectedDeal?.contract_status === "signed" && selectedDeal.current_stage === "acceptance");
      const signatureInProgress = inSigningFlow(effectiveStatus) || selectedDeal?.id === signingNoticeDealId || localTenantSigning;
      const ownSignatureIsDone = effectiveStatus === (role === "landlord" ? "landlord_signed" : "tenant_signed") || effectiveStatus === "signed";
      setSigningViaGovKey(signatureInProgress && !ownSignatureIsDone);
      setOwnSignatureDone(Boolean(ownSignatureIsDone));
      setPaymentDue(effectiveStatus === "signed" && !paymentCompleted);
      window.dispatchEvent(new CustomEvent("deal-contract-status", { detail: { dealId: selectedDeal?.id ?? null, status: effectiveStatus } }));
      if (accountMode && role === "landlord") {
        let localSignatureNotice: { kind?: string; deal_id?: string | null } | null = null;
        try { localSignatureNotice = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as { kind?: string; deal_id?: string | null } | null; } catch { /* Ignore malformed local demo data. */ }
        const localSignatureSent = localSignatureNotice?.kind === "signature_sent" && localSignatureNotice.deal_id === selectedDeal?.id;
        setAwaitingSignature(selectedDeal?.contract_status !== "signed" && !signatureInProgress && (selectedDeal?.contract_status === "sent" || localSignatureSent));
        setLandlordStatusResolved(true);
      }
      const hasConnected = deals.some((deal) => deal.service_status === "connected");
      const hasInvited = deals.some((deal) => deal.service_status === "invited");
      if (needsTenantGate) setStatus(hasConnected ? "connected" : hasInvited ? "invited" : "other");
      if (!needsTenantGate) return resolvedDealId ? { id: resolvedDealId, contractStatus: paymentCompleted ? "paid" : selectedDeal?.id === signingNoticeDealId ? "signing" : selectedDeal?.contract_status ?? null } : null;
      const locallySent = Boolean(selectedDeal && localNotification?.kind === "signature_sent" && localNotification.deal_id === selectedDeal.id);
      if (notificationsResponse?.ok) {
        tenantSigningDealId = role === "tenant"
          ? notifications.find((notification) => notification.kind === "tenant_signing" && signatureEligibleDealIds.has(notification.deal_id) && deals.some((deal) => deal.id === notification.deal_id && deal.contract_status !== "signed" && deal.contract_status !== "tenant_signed"))?.deal_id ?? null
          : null;
        tenantNoticeStatus = selectedDeal ? mergeContractSignatureStatus(selectedDeal.contract_status, notifications, selectedDeal.id) : null;
        if (role === "tenant" && tenantNoticeStatus === "landlord_signed") {
          setSigningViaGovKey(true);
          setAwaitingSignature(false);
        }
        if (tenantSigningDealId) {
          setSigningViaGovKey(true);
          setAwaitingSignature(false);
        }
        setInvitationDeclined(
          !hasConnected && !hasInvited && notifications.some((notification) => notification.kind === "invitation_declined"),
        );
        const sentContract = notifications.find((notification) => notification.kind === "signature_sent" && signatureEligibleDealIds.has(notification.deal_id));
        const databaseSentDealId = selectedDeal && (selectedDeal.contract_status === "sent" || inSigningFlow(selectedDeal.contract_status) || selectedDeal.contract_status === "signed") ? selectedDeal.id : null;
        const readyDealId = sentContract?.deal_id ?? databaseSentDealId ?? (locallySent ? selectedDeal?.id : null) ?? null;
        if (readyDealId) {
          setContractDealId(readyDealId);
          window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), readyDealId);
        }
        setContractReady(Boolean(sentContract) || Boolean(databaseSentDealId) || locallySent);
        if (readyDealId) {
          window.localStorage.setItem(readyKey, "true");
          setSentContractHref(termsHrefForDeal(readyDealId));
        } else {
          setSentContractHref(null);
          setContractReady(locallySent);
          window.localStorage.removeItem(readyKey);
        }
      } else if (requestId === refreshSequence.current) setContractReady(locallySent);
      const contractStatus = localStatusApplies ? effectiveStatus : tenantNoticeStatus ?? ((selectedDeal?.id === tenantSigningDealId || localTenantSigning) && !inSigningFlow(selectedDeal?.contract_status) ? "signing" : selectedDeal?.contract_status ?? null);
      return resolvedDealId ? { id: resolvedDealId, contractStatus: paymentCompleted ? "paid" : contractStatus } : null;
    } catch {
      setStatus("error");
      return null;
    }
  }, [accountMode, needsTenantGate, role, termsHrefForDeal]);

  async function sendInvitation() {
    if (invitationSending) return;
    setInvitationSending(true);
    setInvitationError("");
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) throw new Error("Войдите в аккаунт Анны, чтобы отправить приглашение.");
      const response = await fetchAccountApi("/api/deals/connect", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json() as { id?: string; service_status?: string; error?: string };
      if (!response.ok) throw new Error(result.error ?? "Не удалось отправить приглашение.");
      if (result.id) {
        setContractDealId(result.id);
        window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), result.id);
      }
      const nextStatus = result.service_status === "connected" ? "connected" : "invited";
      setStatus(nextStatus);
      setInvitationDeclined(false);
      window.dispatchEvent(new CustomEvent("service-invitation-update", { detail: { status: nextStatus } }));
    } catch (error) {
      setInvitationError(error instanceof Error ? error.message : "Не удалось отправить приглашение.");
    } finally {
      setInvitationSending(false);
    }
  }

  useEffect(() => {
    if (!accountMode) return;
    void refresh();
    const syncReady = () => {
      if (needsTenantGate) void refresh();
    };
    const timer = window.setInterval(() => { void refresh(); }, 10000);
    if (needsTenantGate) {
      window.addEventListener("storage", syncReady);
      window.addEventListener("contract-ready-update", syncReady);
    }
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", syncReady);
      window.removeEventListener("contract-ready-update", syncReady);
    };
  }, [accountMode, needsTenantGate, refresh]);

  const locked = needsTenantGate && !contractReady && status !== "other";
  const actionLayout = "deal-home-open-action flex min-h-[52px] w-full items-center justify-center rounded-button px-6";
  const actionClass = `${actionLayout} bg-primary text-on-primary transition-colors hover:bg-primary-pressed`;
  const dealParam = contractDealId ? `&deal=${encodeURIComponent(contractDealId)}` : "";
  const openHref = paymentComplete ? `/plan?role=${role}${accountMode ? "&account=1" : ""}` : role === "tenant" && contractReady
    ? `${href}&step=${paymentDue ? "payment" : signingViaGovKey ? "goskey" : "terms"}${dealParam}`
    : role === "landlord" && signingViaGovKey ? `${href}&step=goskey${dealParam}`
      : contractReady ? sentContractHref ?? `${href}&step=terms${dealParam}` : `${href}${dealParam}`;
  const screen = typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-screen-transition]");
  const waitingForLandlord = needsTenantGate && !contractReady && (status === "loading" || status === "invited" || status === "connected" || status === "error");
  const waitingForTenant = accountMode && role === "landlord" && (!landlordStatusResolved || (ownSignatureDone && !paymentDue && !paymentComplete) || (awaitingSignature && !signingViaGovKey));
  const waitingForOtherSignature = accountMode && role === "tenant" && ownSignatureDone && !paymentDue && !paymentComplete;
  const waitingForPayment = accountMode && role === "landlord" && paymentDue;
  if (accountRoleMismatch) return <button aria-disabled="true" className={`${actionClass} cursor-not-allowed opacity-50`} disabled type="button">Войдите в аккаунт {role === "landlord" ? "Игоря" : "Анны"}</button>;
  if (handoverDay) {
    if (role === "tenant") return <Link className={actionClass} href={`/plan?role=tenant&account=1&view=handover${dealParam}`} prefetch>Приемка квартиры</Link>;
    return <button className={`${actionLayout} cursor-not-allowed bg-disabled-bg text-disabled-text`} disabled type="button">День приемки</button>;
  }
  if (paymentComplete) {
    const planHref = `/plan?role=${role}${accountMode ? "&account=1&mode=database" : ""}${dealParam}`;
    if (role === "tenant") return <Link className={actionClass} href={planHref}>Перейти к плану переезда</Link>;
    return <button className={`${actionLayout} cursor-not-allowed bg-disabled-bg text-disabled-text`} disabled type="button">
      Открыть приемку
    </button>;
  }
  if (waitingForLandlord || waitingForTenant || waitingForOtherSignature || waitingForPayment) return <button aria-disabled="true" className={`${actionClass} cursor-not-allowed opacity-50`} disabled type="button">{waitingForPayment ? "Ожидаем оплату от Анны" : ownSignatureDone ? role === "landlord" ? "Ожидаем подписи арендатора" : "Ожидаем подписи арендодателя" : "Открыть сделку"}</button>;
  if (needsTenantGate && !contractReady && status === "other") return <div className="w-full">
    <button className={`${actionClass} ${invitationSending ? "cursor-wait opacity-70" : ""}`} disabled={invitationSending} onClick={() => void sendInvitation()} type="button">{invitationSending ? "Отправляем приглашение…" : invitationDeclined ? "Отправить приглашение" : "Открыть сделку"}</button>
    {invitationError && <p aria-live="assertive" className="mt-2 text-caption text-danger">{invitationError}</p>}
  </div>;
  if (!locked) return <div className="w-full">
    <Link aria-disabled={navigationResolving} className={`${actionClass} ${navigationResolving ? "cursor-wait opacity-70" : ""}`} href={openHref} onClick={async (event) => {
    if (!accountMode) return;
    event.preventDefault();
    if (navigationResolving) return;
    setNavigationResolving(true);
    setNavigationError("");
    try {
      const resolvedId = await refresh();
      if (!resolvedId?.id) {
        setNavigationError("Не удалось определить сделку. Обновите страницу и попробуйте еще раз.");
        return;
      }
      const currentStep = new URL(openHref, window.location.origin).searchParams.get("step");
      const signingFlow = ["signing", "tenant_signed", "landlord_signed"].includes(resolvedId.contractStatus ?? "")
        || signingViaGovKey
        || currentStep === "goskey";
      const nextHref = role === "tenant"
        ? resolvedId.contractStatus === "paid" ? `/plan?role=tenant${accountMode ? "&account=1" : ""}` : termsHrefForDeal(resolvedId.id).replace("step=terms", `step=${resolvedId.contractStatus === "signed" || paymentDue ? "payment" : signingFlow ? "goskey" : "terms"}`)
        : signingFlow
          ? `${href}&step=goskey&deal=${encodeURIComponent(resolvedId.id)}`
          : contractReady ? sentContractHref ?? `${href}&step=terms&deal=${encodeURIComponent(resolvedId.id)}` : `${href}&deal=${encodeURIComponent(resolvedId.id)}`;
      window.location.assign(nextHref);
    } finally {
      setNavigationResolving(false);
    }
  }}>{navigationResolving ? "Открываем сделку…" : paymentDue && role === "tenant" ? "Перейти к оплате" : "Открыть сделку"}</Link>
    {navigationError && <p aria-live="assertive" className="mt-2 text-caption text-danger">{navigationError}</p>}
    {navigationResolving && screen && createPortal(<div aria-label="Загружаем актуальные условия договора" className="absolute inset-0 z-[100] flex flex-col bg-canvas animate-fade" role="status">
      <div className="flex h-11 flex-none items-center justify-between px-gutter"><span className="text-body font-medium">14:21</span><img alt="" aria-hidden="true" className="h-[18px] w-[67px]" height={18} src="/assets/status-icons.svg" width={67} /></div>
      <header className="flex h-11 flex-none items-center justify-between px-gutter"><span aria-hidden="true" className="size-6 rounded-full deal-skeleton" /><span aria-hidden="true" className="h-4 w-24 rounded-control deal-skeleton" /></header>
      <main className="no-scrollbar flex min-h-0 flex-1 flex-col gap-5 overflow-hidden px-gutter pb-5 pt-4">
        <div aria-hidden="true" className="h-8 w-3/4 rounded-control deal-skeleton" />
        <div aria-hidden="true" className="h-4 w-2/3 rounded-control deal-skeleton" />
        <div className="mt-3 grid gap-3">
          <div aria-hidden="true" className="h-24 rounded-sheet deal-skeleton" />
          <div aria-hidden="true" className="h-24 rounded-sheet deal-skeleton" />
          <div aria-hidden="true" className="h-24 rounded-sheet deal-skeleton" />
        </div>
      </main>
      <footer className="flex-none space-y-2 bg-canvas px-gutter pb-4 pt-2"><div aria-hidden="true" className="h-13 rounded-button deal-skeleton" /><div aria-hidden="true" className="h-11 rounded-button deal-skeleton" /><div className="mx-auto mt-3 h-[5px] w-[131px] rounded-pill bg-ink/80" /></footer>
      <span className="sr-only">Загружаем актуальные условия договора</span>
    </div>, screen)}
  </div>;

  const message = status === "error"
    ? "Не удалось проверить статус сделки. Попробуйте еще раз."
    : "Пока ожидаем, когда арендодатель загрузит необходимые документы. Мы оповестим вас, как только договор будет готов.";
  return <>
    <button className={actionClass} onClick={() => setDialogOpen(true)} type="button">Открыть сделку</button>
    {dialogOpen && screen && createPortal(<div className="absolute inset-0 z-[100] flex items-center justify-center bg-black/50 p-6 animate-fade" onClick={() => setDialogOpen(false)}>
      <section aria-labelledby="deal-waiting-title" aria-modal="true" className="w-full max-w-sm rounded-sheet bg-canvas p-5 shadow-card animate-rise" onClick={(event) => event.stopPropagation()} role="dialog">
        <h2 className="text-heading-small font-medium text-ink" id="deal-waiting-title">Ожидаем договор</h2>
        <p className="mt-2 text-body leading-5 text-secondary">{message}</p>
        <div className="mt-5 grid gap-2">
          {status === "error" && <button className="min-h-11 rounded-button bg-secondary-action px-4 text-button-small font-medium text-brand" onClick={() => { setStatus("loading"); void refresh(); }} type="button">Проверить еще раз</button>}
          <button className="min-h-11 rounded-button bg-primary px-4 text-button-small font-medium text-on-primary" onClick={() => setDialogOpen(false)} type="button">Понятно</button>
        </div>
      </section>
    </div>, screen)}
  </>;
}
