"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { useEffect, useState } from "react";
import { CONTRACT_AWAITING_SIGNATURE, CONTRACT_GOSKEY_SIGNING, CONTRACT_LANDLORD_SIGNED, CONTRACT_SIGNED, CONTRACT_TENANT_SIGNED, getActiveDealIdStorageKey, getContractReadyStorageKey, getContractStageStorageKey, mergeContractSignatureStatus } from "@/lib/contract-stage";
import type { ChatRole } from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function DealHomeNextStep({ accountMode, role }: { accountMode: boolean; role: ChatRole }) {
  const [awaitingSignature, setAwaitingSignature] = useState(false);
  const [signingViaGovKey, setSigningViaGovKey] = useState(false);
  const [waitingForOtherSignature, setWaitingForOtherSignature] = useState(false);
  const [contractSigned, setContractSigned] = useState(false);
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [handoverDay, setHandoverDay] = useState(false);
  const [contractReady, setContractReady] = useState(false);
  const [tenantServiceStatus, setTenantServiceStatus] = useState<string | null>(null);
  const [landlordServiceStatus, setLandlordServiceStatus] = useState<string | null>(null);
  const [invitationDeclined, setInvitationDeclined] = useState(false);
  const [accountRoleMismatch, setAccountRoleMismatch] = useState(false);

  useEffect(() => {
    const applyLocalSignatureState = () => {
      const stage = window.localStorage.getItem(getContractStageStorageKey(accountMode));
      if (role === "landlord" && stage === CONTRACT_LANDLORD_SIGNED || role === "tenant" && stage === CONTRACT_TENANT_SIGNED) {
        setWaitingForOtherSignature(true);
        setSigningViaGovKey(false);
        setContractSigned(false);
      } else if (stage === CONTRACT_SIGNED) {
        setContractSigned(true);
        setWaitingForOtherSignature(false);
        setSigningViaGovKey(false);
      }
    };
    const sync = () => {
      if (accountMode) return;
      setAwaitingSignature(role === "landlord" && window.localStorage.getItem(getContractStageStorageKey(accountMode)) === CONTRACT_AWAITING_SIGNATURE);
      const stage = window.localStorage.getItem(getContractStageStorageKey(accountMode));
      setContractSigned(stage === CONTRACT_SIGNED);
      setContractReady(role === "tenant" && (window.localStorage.getItem(getContractReadyStorageKey(accountMode)) === "true" || window.localStorage.getItem(getContractStageStorageKey(accountMode)) === CONTRACT_AWAITING_SIGNATURE));
      const tenantSigned = stage === CONTRACT_TENANT_SIGNED || stage === CONTRACT_SIGNED;
      const landlordSigned = stage === CONTRACT_LANDLORD_SIGNED || stage === CONTRACT_SIGNED;
      setSigningViaGovKey(stage === CONTRACT_GOSKEY_SIGNING || (role === "tenant" ? landlordSigned && !tenantSigned : tenantSigned && !landlordSigned));
      setWaitingForOtherSignature(role === "tenant" ? tenantSigned && stage !== CONTRACT_SIGNED : landlordSigned && stage !== CONTRACT_SIGNED);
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
      } else if (["signing", "tenant_signed", "landlord_signed"].includes(status)) {
        const ownSigned = status === (role === "landlord" ? "landlord_signed" : "tenant_signed");
        setContractSigned(false);
        setWaitingForOtherSignature(ownSigned);
        setSigningViaGovKey(!ownSigned);
      }
    };
    const syncPaymentStatus = (event: Event) => {
      const { dealId, status } = (event as CustomEvent<{ dealId: string | null; status: string | null }>).detail ?? {};
      const currentDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
      if (dealId && dealId === currentDealId && status === "paid") setPaymentComplete(true);
    };
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("contract-ready-update", sync);
    let active = true;
    const loadTenantStatus = async () => {
      if (!accountMode) return;
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) return;
        const response = await fetchAccountApi("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (!response.ok) return;
        const result = await response.json() as { role?: string; deals?: { id?: string; service_status?: string; contract_status?: string; current_stage?: string; created_at?: string }[] };
        if (result.role && result.role !== role) {
          if (active) {
            setAccountRoleMismatch(true);
            setAwaitingSignature(false);
            setSigningViaGovKey(false);
            setWaitingForOtherSignature(false);
            setContractSigned(false);
          }
          return;
        }
        if (active) setAccountRoleMismatch(false);
        const linkedDeals = (result.deals ?? [])
          .filter((deal) => deal.service_status === "invited" || deal.service_status === "connected")
          .sort((left, right) => (right.created_at ?? "").localeCompare(left.created_at ?? ""));
        const preferredDealId = new URLSearchParams(window.location.search).get("deal") ?? window.localStorage.getItem(getActiveDealIdStorageKey(accountMode));
        const linked = preferredDealId ? linkedDeals.filter((deal) => deal.id === preferredDealId) : linkedDeals.slice(0, 1);
        if (active) setHandoverDay(linked[0]?.contract_status === "signed" && linked[0].current_stage === "acceptance");
        const status = linked[0]?.service_status ?? "not_connected";
        if (active) setPaymentComplete(Boolean(linked[0]?.contract_status === "signed" && linked[0].current_stage && linked[0].current_stage !== "contract"));
        if (active && role === "tenant") setTenantServiceStatus(status);
        if (active && role === "landlord") {
          setLandlordServiceStatus(linked[0]?.service_status ?? "not_connected");
          const signed = linked.some((deal) => deal.contract_status === "signed");
          const signing = linked.some((deal) => ["signing", "tenant_signed", "landlord_signed"].includes(deal.contract_status ?? ""));
          const landlordSigned = linked.some((deal) => deal.contract_status === "landlord_signed" || deal.contract_status === "signed");
          setSigningViaGovKey(signing && !landlordSigned);
          setWaitingForOtherSignature(landlordSigned && !signed);
          setContractSigned(signed);
          if (signed) {
            setAwaitingSignature(false);
          } else if (signing) setAwaitingSignature(false);
          else if (linked.some((deal) => deal.contract_status === "sent")) setAwaitingSignature(true);
          else setAwaitingSignature(false);
        }
        if (role === "landlord") {
          const noticesResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
          if (noticesResponse.ok) {
            const notices = await noticesResponse.json() as { notifications?: { deal_id: string; kind: string; title: string }[] };
            const linkedIds = new Set(linked.map((deal) => deal.id).filter((id): id is string => Boolean(id)));
            if (active) setPaymentComplete(linked.some((deal) => deal.contract_status === "signed" && deal.current_stage && deal.current_stage !== "contract") || (notices.notifications ?? []).some((notice) => notice.kind === "payment_completed" && linkedIds.has(notice.deal_id)));
            const noticeStatus = linked.reduce<string | null>((current, deal) => mergeContractSignatureStatus(current ?? deal.contract_status, notices.notifications ?? [], deal.id ?? ""), null);
            const tenantSigning = !linked.some((deal) => deal.contract_status === "signed" || deal.contract_status === "landlord_signed") && noticeStatus !== "landlord_signed" && (notices.notifications ?? []).some((notice) => notice.kind === "tenant_signing" && linkedIds.has(notice.deal_id));
            if (active && tenantSigning) {
              setSigningViaGovKey(true);
              setAwaitingSignature(false);
            }
            if (active && noticeStatus === "landlord_signed") {
              setSigningViaGovKey(false);
              setWaitingForOtherSignature(true);
              setAwaitingSignature(false);
            }
          }
          if (!accountMode) applyLocalSignatureState();
          return;
        }
        if (role !== "tenant") return;
        const tenantFullySigned = linked.some((deal) => deal.contract_status === "signed");
        const signing = linked.some((deal) => ["signing", "tenant_signed", "landlord_signed"].includes(deal.contract_status ?? ""));
        const tenantAlreadySigned = linked.some((deal) => deal.contract_status === "tenant_signed" || deal.contract_status === "signed");
        if (active) {
          const locallySigning = window.localStorage.getItem(getContractStageStorageKey(accountMode)) === CONTRACT_GOSKEY_SIGNING;
          setSigningViaGovKey((signing || locallySigning) && !tenantAlreadySigned);
          setWaitingForOtherSignature(tenantAlreadySigned && !tenantFullySigned);
          setContractSigned(tenantFullySigned);
          if (linked.some((deal) => deal.contract_status === "sent" || signing)) setContractReady(true);
        }
          const noticesResponse = await fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
        if (noticesResponse.ok) {
            const notices = await noticesResponse.json() as { notifications?: { deal_id?: string | null; kind: string; title: string }[] };
            const linkedIds = new Set(linked.map((deal) => deal.id).filter((id): id is string => Boolean(id)));
            if (active) setPaymentComplete(linked.some((deal) => deal.contract_status === "signed" && deal.current_stage && deal.current_stage !== "contract") || (notices.notifications ?? []).some((notice) => notice.kind === "payment_completed" && Boolean(notice.deal_id && linkedIds.has(notice.deal_id))));
            const tenantStartedSigning = !tenantFullySigned && !tenantAlreadySigned && (notices.notifications ?? []).some((notice) => notice.kind === "tenant_signing" && Boolean(notice.deal_id && linkedIds.has(notice.deal_id)));
            const noticeStatus = linked.reduce<string | null>((current, deal) => mergeContractSignatureStatus(current ?? deal.contract_status, notices.notifications ?? [], deal.id ?? ""), null);
            if (active) {
              setInvitationDeclined(status === "not_connected" && (notices.notifications ?? []).some((notice) => notice.kind === "invitation_declined"));
              if (tenantStartedSigning) {
                setSigningViaGovKey(true);
                setAwaitingSignature(false);
              }
              // Status names describe who has signed. From the tenant account,
              // landlord_signed means Anna still needs to sign; tenant_signed
              // means she signed and is waiting for Igor.
              if (!tenantFullySigned && noticeStatus === "landlord_signed") {
                setSigningViaGovKey(true);
                setWaitingForOtherSignature(false);
                setAwaitingSignature(false);
              }
              if (!tenantFullySigned && noticeStatus === "tenant_signed") {
                setSigningViaGovKey(false);
                setWaitingForOtherSignature(true);
                setAwaitingSignature(false);
              }
              if (noticeStatus === "signed") {
                setContractSigned(true);
                setWaitingForOtherSignature(false);
                setSigningViaGovKey(false);
              }
            }
        }
        if (!accountMode) applyLocalSignatureState();
      } catch { /* Keep the waiting guidance available when the account API is offline. */ }
    };
    const syncInvitation = (event: Event) => {
      const status = (event as CustomEvent<{ status?: string }>).detail?.status;
      if (status) setTenantServiceStatus(status);
      setInvitationDeclined(false);
    };
    void loadTenantStatus();
    const timer = window.setInterval(() => { void loadTenantStatus(); }, 10000);
    window.addEventListener("service-invitation-update", syncInvitation);
    window.addEventListener("deal-contract-status", syncDealContractStatus);
    window.addEventListener("deal-payment-status", syncPaymentStatus);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
      window.removeEventListener("contract-ready-update", sync);
      window.removeEventListener("service-invitation-update", syncInvitation);
      window.removeEventListener("deal-contract-status", syncDealContractStatus);
      window.removeEventListener("deal-payment-status", syncPaymentStatus);
    };
  }, [accountMode, role]);

  const title = accountRoleMismatch
    ? `Войдите в аккаунт ${role === "landlord" ? "Игоря" : "Анны"}`
    : handoverDay ? "Сегодня день приемки"
    : paymentComplete ? role === "landlord" ? "Подготовьтесь к передаче квартиры" : "Подготовьтесь к переезду"
    : role === "landlord"
            ? contractSigned ? "Ожидаем оплату от Анны" : waitingForOtherSignature ? "Ожидаем подписания" : signingViaGovKey ? "Подпишите договор через Госключ" : awaitingSignature ? "Ожидаем подписание арендатора" : landlordServiceStatus === "connected" ? "Подготовьте договор" : landlordServiceStatus === "invited" ? "Подтвердите приглашение" : "Что дальше"
    : contractSigned ? "Внесите первый платеж и залог" : waitingForOtherSignature ? "Ожидаем подписания через Госключ арендодателя" : signingViaGovKey ? "Подпишите договор через Госключ" : contractReady ? "Подтвердите условия договора" : invitationDeclined ? "Приглашение отклонено" : tenantServiceStatus === "not_connected" ? "Сервис не подключен" : tenantServiceStatus === "invited" ? "Ожидаем подтверждения приглашения" : "Ожидаем договор от арендодателя";
  const description = accountRoleMismatch
    ? "Текущий аккаунт не совпадает с выбранным участником сделки. Подпись будет записана за вошедший аккаунт."
    : handoverDay ? role === "landlord" ? "Подготовьте ключи и опись имущества к встрече с Анной." : "Откройте приемку, чтобы подготовиться к осмотру квартиры."
    : paymentComplete ? role === "landlord" ? "Подготовьте ключи и опись имущества к дню приемки." : "Выберите способ перевозки вещей в плане переезда."
    : role === "landlord"
    ? contractSigned ? "Договор подписан обеими сторонами. Ожидаем, когда Анна внесет первый платеж и залог."
      : waitingForOtherSignature ? "Игорь подписал договор. Ожидаем подписи Анны через Госключ."
      : signingViaGovKey ? "Анна начала подписание. Откройте сделку, чтобы продолжить через Госключ."
      : awaitingSignature ? "Договор отправлен. Сообщим, когда Анна его подпишет."
      : landlordServiceStatus === "connected" ? "Сформируйте договор автоматически или загрузите свой. После отправки Анна получит его на подписание."
        : landlordServiceStatus === "invited" ? "Арендатор отправил приглашение. Откройте уведомления, чтобы принять его и начать оформление."
          : "Подключите сервис, чтобы начать оформление договора."
    : contractSigned ? "Договор подписан обеими сторонами. Внесите первый платеж и залог, чтобы продолжить оформление."
      : waitingForOtherSignature ? "Вы подписали договор. Теперь его должен подписать арендодатель через Госключ."
      : signingViaGovKey ? "Откройте сделку, чтобы подписать договор через Госключ."
      : contractReady ? "Договор отправлен. Откройте сделку, чтобы ознакомиться и подтвердить его."
      : invitationDeclined ? "Игорь отклонил приглашение. Нажмите «Отправить приглашение», чтобы отправить его повторно."
      : tenantServiceStatus === "not_connected" ? "Нажмите «Открыть сделку», чтобы отправить приглашение Игорю и начать оформление."
      : tenantServiceStatus === "invited" ? "Игорь должен принять приглашение. После этого он подготовит договор, и мы сообщим вам, когда его можно будет открыть."
        : "Когда арендодатель загрузит договор, мы сообщим вам. Затем откройте сделку и подпишите документ.";

  return (
    <section aria-label="Следующий шаг" className="deal-home-next-card flex min-h-[92px] items-start gap-3 rounded-sheet bg-canvas p-4">
      <span className="flex size-10 flex-none items-center justify-center rounded-control bg-[#F7F7F8] text-ink"><BellIcon /></span>
      <div className="min-w-0">
        <h2 className="deal-home-card-title">{title}</h2>
        <p className="deal-home-next-description mt-1 text-caption">{description}</p>
      </div>
    </section>
  );
}

function BellIcon() {
  return <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M9.14314 17.0818C10.0799 17.1929 11.0332 17.25 11.9998 17.25C12.9666 17.25 13.92 17.1928 14.8569 17.0817C16.7514 16.857 18.5783 16.4116 20.3111 15.7719C18.8743 14.177 17.9998 12.0656 17.9998 9.75V9.04919C17.9999 9.03281 18 9.01641 18 9C18 5.68629 15.3137 3 12 3C8.68629 3 6 5.68629 6 9L5.9998 9.75C5.9998 12.0656 5.12527 14.177 3.68848 15.7719C5.4214 16.4116 7.24843 16.857 9.14314 17.0818ZM14.8569 17.0817C14.9498 17.3711 15 17.6797 15 18C15 19.6569 13.6569 21 12 21C10.3431 21 9 19.6569 9 18C9 17.6797 9.05019 17.3712 9.14314 17.0818" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}
