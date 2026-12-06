"use client";

import { useEffect, useState } from "react";
import { ChatActions } from "@/components/chat-actions";
import { ChatThread } from "@/components/chat-thread";
import { NoWidows } from "@/components/no-widows";
import {
  botMessageTime,
  chatGroups,
  type ChatMessage,
  type ChatRole,
} from "@/lib/chat";

/** Короткие паузы сохраняют ощущение живого чата без долгого ожидания. */
const REPLY_DELAY_MS = 500;
const BOT_DELAY_MS = 1200;

const lastMessageId = chatGroups[chatGroups.length - 1].messages.at(-1)!.id;

/**
 * Переписка. История показывается сразу, затем по очереди приходят:
 * 1) последнее сообщение («Спасибо, Игорь! Квартиру снимаю…»),
 * 2) ещё через 1,2 секунды — сообщение Авито Бота с кнопками.
 * `instant` — показать всё сразу (например, при возврате с экрана подключения).
 */
export function ChatConversation({ instant, role }: { instant: boolean; role: ChatRole }) {
  const [stage, setStage] = useState(instant ? 2 : 0);

  useEffect(() => {
    if (instant) return;
    const reply = window.setTimeout(() => setStage(1), REPLY_DELAY_MS);
    const bot = window.setTimeout(() => setStage(2), REPLY_DELAY_MS + BOT_DELAY_MS);
    return () => {
      window.clearTimeout(reply);
      window.clearTimeout(bot);
    };
  }, [instant]);

  return (
    <NoWidows>
      <ChatThread label="Переписка">
        <div className="flex flex-col gap-4">
        {chatGroups.map((group) => {
          const messages = group.messages.filter(
            (message) => message.id !== lastMessageId || stage >= 1,
          );
          if (messages.length === 0) return null;

          return (
            <section className="flex flex-col items-center gap-2" key={group.id}>
              <p className="text-caption text-secondary">{group.label}</p>
              <div className="flex w-full flex-col gap-1">
                {messages.map((message, index) => (
                  <MessageRow
                    animate={!instant && message.id === lastMessageId}
                    first={index === 0}
                    key={message.id}
                    message={message}
                    outgoing={message.from === role}
                  />
                ))}
              </div>
            </section>
          );
        })}

        {stage >= 2 && (
          <>
            <BotMessage animate={!instant} />
            <div className={`px-gutter ${instant ? "" : "animate-rise chat-delay-3"}`}>
              <ChatActions role={role} />
            </div>
          </>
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
      className={`min-w-0 flex-1 rounded-card p-5 text-body ${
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

function BotMessage({ animate }: { animate: boolean }) {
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
        <h2 className="mt-1 text-heading-small font-medium">Вы договорились об аренде!</h2>

        <div className="mt-1 text-caption text-ink">
          <p>
            У данного объекта статус «Квартира проверена». Это значит, что квартира
            соответствует действительности и вам доступно подключение сервиса «Авито
            Контекст».
          </p>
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
