"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChatActions } from "@/components/chat-actions";
import { ChatThread } from "@/components/chat-thread";
import { NoWidows } from "@/components/no-widows";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import {
  botMessageTime,
  chatGroups,
  type ChatMessage,
  type ChatRole,
} from "@/lib/chat";

type ServiceDeal = {
  id: string;
  apartment: string;
  service_status: "invited" | "connected";
};

/**
 * Переписка. Новые сообщения монтируются по очереди, чтобы область прокрутки
 * не резервировала место под еще не появившиеся сообщения. `instant` показывает
 * все сразу при возврате с экрана подключения.
 */
export function ChatConversation({ instant, role, accountMode = false }: { instant: boolean; role: ChatRole; accountMode?: boolean }) {
  const router = useRouter();
  const [showReply, setShowReply] = useState(instant);
  const [showBot, setShowBot] = useState(instant);
  const [serviceDeal, setServiceDeal] = useState<ServiceDeal | null>(null);
  const [invitationDeclined, setInvitationDeclined] = useState(false);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState("");

  useEffect(() => {
    if (instant) {
      setShowReply(true);
      setShowBot(true);
      return;
    }

    const replyTimer = window.setTimeout(() => setShowReply(true), 500);
    const botTimer = window.setTimeout(() => setShowBot(true), 1700);
    return () => {
      window.clearTimeout(replyTimer);
      window.clearTimeout(botTimer);
    };
  }, [instant]);

  useEffect(() => {
    let active = true;
    if (!accountMode) return;

    async function loadServiceDeal() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const response = await fetchAccountApi("/api/deals", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        if (!response.ok) return;
        const result = await response.json() as { deals?: Array<ServiceDeal & { tenant_id: string | null; created_at?: string }> };
        const candidates = (result.deals ?? [])
          .filter((deal) => deal.tenant_id && (deal.service_status === "invited" || deal.service_status === "connected"))
          .sort((left, right) => (right.created_at ?? "").localeCompare(left.created_at ?? ""));
        const selected = candidates.find((deal) => deal.service_status === "invited") ?? candidates[0];
        if (active) {
          setServiceDeal((current) => current?.id === selected?.id && current?.service_status === selected?.service_status
            ? current
            : selected ?? null);
          if (selected?.service_status === "invited") setInvitationDeclined(false);
        }
      } catch {
        // The regular demo conversation remains available if service data is offline.
      }
    }

    void loadServiceDeal();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadServiceDeal();
    }, 2500);
    const refresh = () => { void loadServiceDeal(); };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [accountMode, role]);

  async function respondToInvitation(action: "accept" | "decline") {
    if (!serviceDeal || decisionBusy) return;
    setDecisionBusy(true);
    setDecisionError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }
      const response = await fetchAccountApi(`/api/deals/${serviceDeal.id}/invitation`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось обработать приглашение.");
      if (action === "accept") {
        router.replace("/deal?state=success&role=landlord&mode=database&account=1");
        router.refresh();
        return;
      }
      setServiceDeal(null);
      setInvitationDeclined(true);
    } catch (error) {
      setDecisionError(error instanceof Error ? error.message : "Не удалось обработать приглашение.");
    } finally {
      setDecisionBusy(false);
    }
  }

  return (
    <NoWidows>
      <ChatThread label="Переписка">
        <div className="flex flex-col gap-4">
        {chatGroups.map((group) => {
          return (
            <section className="flex flex-col items-center gap-2" key={group.id}>
              <p className="text-caption text-secondary">{group.label}</p>
              <div className="flex w-full flex-col gap-1">
                {group.messages.map((message, index) => {
                  const isDelayedReply = group.id === "today" && index === group.messages.length - 1;
                  if (isDelayedReply && !showReply) return null;
                  return (
                    <MessageRow
                      animate={!instant && isDelayedReply}
                      first={index === 0}
                      key={message.id}
                      message={message}
                      outgoing={message.from === role}
                    />
                  );
                })}
              </div>
            </section>
          );
        })}

        {showBot && (
          <div className={`flex flex-col gap-4 ${instant ? "" : "animate-rise"}`}>
            <BotMessage
              apartment={serviceDeal?.apartment}
              animate={false}
              role={role}
              variant={role === "landlord" && serviceDeal?.service_status === "invited" ? "default" : getBotVariant(role, serviceDeal, invitationDeclined)}
            />
            {role === "landlord" && serviceDeal?.service_status === "invited" && (
              <BotMessage animate={!instant} apartment={serviceDeal.apartment} role={role} variant="invitation" />
            )}
            {role === "tenant" && !serviceDeal && !invitationDeclined && (
              <div className="px-gutter">
                <ChatActions accountMode={accountMode} role={role} />
              </div>
            )}
            {role === "landlord" && serviceDeal?.service_status === "invited" && (
              <div className="flex flex-col gap-1 px-gutter">
                <button className="min-h-13 rounded-button bg-primary px-6 py-4 text-button font-normal text-on-primary transition-colors hover:bg-primary-pressed disabled:opacity-60" disabled={decisionBusy} onClick={() => void respondToInvitation("accept")} type="button">
                  {decisionBusy ? "Обрабатываем…" : "Принять приглашение"}
                </button>
                <button className="min-h-13 rounded-button bg-secondary-action px-6 py-3 text-button font-normal text-brand transition-colors hover:bg-secondary-action-pressed disabled:opacity-60" disabled={decisionBusy} onClick={() => void respondToInvitation("decline")} type="button">
                  Отказаться
                </button>
                {decisionError && <p aria-live="assertive" className="text-caption text-danger">{decisionError}</p>}
              </div>
            )}
          </div>
        )}
        </div>
      </ChatThread>
    </NoWidows>
  );
}

/**
 * Строка сообщения из макета: плашка на всю ширину (324 px), время — сбоку, у нижнего края.
 * Входящие: слева, время справа. Исходящие: справа, время слева.
 */
function MessageRow({
  animate,
  first,
  message,
  outgoing,
}: {
  animate: boolean;
  first: boolean;
  message: ChatMessage;
  outgoing: boolean;
}) {
  const bubble = (
    <div
      className={`min-w-0 flex-1 rounded-card p-5 text-body leading-5 ${
        outgoing ? "bg-secondary-action" : "bg-surface"
      }`}
    >
      {message.text.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );

  return (
    <div
      className={`flex items-end px-gutter ${outgoing ? "@md:justify-end" : ""} ${first ? "pb-1 pt-2" : "pb-2 pt-1"} ${
      animate ? "animate-rise" : ""
      }`}
    >
      {outgoing ? (
        <>
          <p className="w-[42px] flex-none pb-[7px] pr-2 text-right text-caption text-secondary">
            {message.time}
          </p>
          {bubble}
        </>
      ) : (
        <>
          {bubble}
          <p className="w-[42px] flex-none pb-2.5 pl-1.5 text-left text-caption text-secondary">
            {message.time}
          </p>
        </>
      )}
    </div>
  );
}

function getBotVariant(role: ChatRole, serviceDeal: ServiceDeal | null, declined: boolean) {
  if (declined) return "declined";
  if (!serviceDeal) return "default";
  if (serviceDeal.service_status === "invited") return role === "landlord" ? "invitation" : "sent";
  return "connected";
}

type BotVariant = ReturnType<typeof getBotVariant>;

function BotMessage({ apartment, animate, role, variant }: { apartment?: string; animate: boolean; role: ChatRole; variant: BotVariant }) {
  const botCopy = {
    default: role === "landlord"
      ? { title: "Объявление опубликовано", lead: "Пока сервис «Авито Контекст» не подключен. Когда арендатор отправит приглашение, оно появится здесь." }
      : { title: "Вы договорились об аренде!", lead: "У данного объекта статус «Квартира проверена». Это значит, что квартира соответствует действительности и вам доступно подключение сервиса «Авито Контекст»." },
    invitation: { title: "Вас пригласили в «Авито Контекст»", lead: `Анна Смирнова отправила приглашение для квартиры «${apartment ?? "Однокомнатная квартира"}». Примите сопровождение, чтобы вместе подготовить договор и пройти этапы сделки.` },
    sent: { title: "Приглашение отправлено", lead: "Ждем, когда Игорь Петров примет приглашение в «Авито Контекст». После подтверждения можно будет подготовить договор." },
    declined: { title: "Приглашение отклонено", lead: "Объявление остается доступным без сервиса «Авито Контекст»." },
  }[variant === "connected" ? "default" : variant];
  const connectedCopy = role === "landlord"
    ? { title: "Вы приняли приглашение!", lead: "Сервис подключен к объявлению. Теперь можно подготовить договор и пройти этапы сделки вместе." }
    : { title: "Игорь принял приглашение!", lead: "Сервис подключен к квартире. Теперь можно подготовить договор и пройти этапы сделки вместе." };
  const copy = variant === "connected" ? connectedCopy : botCopy;

  return (
    <div className={`flex items-end gap-2 px-gutter ${animate ? "animate-rise" : ""}`}>
      <img
        alt="Авито Бот"
        className="mb-auto mt-2 h-[36px] w-10 flex-none"
        height={36}
        src="/assets/bot-avatar.svg"
        width={40}
      />

      <div className="min-w-0 max-w-[274px] flex-1 rounded-card bg-accent-green-subtle p-5 @md:max-w-[760px] @md:p-6">
        <p className="text-caption text-accent-green">Авито Бот</p>
        <h2 className="mt-1 text-heading-small font-medium">{variant === "invitation" ? <>Вас пригласили<br />в «Авито Контекст»</> : copy.title}</h2>

        <div className="mt-1 text-body leading-5 text-ink">
          <p>{copy.lead}</p>
          <p aria-hidden="true" className="h-3" />
          <p>Что можно сделать далее:</p>
          <p>— подписать необходимые документы дистанционно;</p>
          <p>— организовать переезд и перевозку;</p>
          <p>— следить за важными датами;</p>
          <p>— принять квартиру по чек-листу;</p>
          <p>— просматривать паспорт дома.</p>
        </div>
      </div>

      <p className="flex-none pb-2.5 text-caption text-secondary">{botMessageTime}</p>
    </div>
  );
}
