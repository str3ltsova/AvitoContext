import Link from "next/link";
import { ChatActions } from "@/components/chat-actions";
import { getScreenState } from "@/lib/screen-state";

type ChatPageProps = {
  searchParams: Promise<{ state?: string | string[] }>;
};

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const { state: queryState } = await searchParams;
  const state = getScreenState(queryState);

  return (
    <div className="min-h-dvh bg-surface md:flex md:items-start md:justify-center md:py-8">
      <div className="mx-auto flex min-h-dvh w-full max-w-[402px] flex-col bg-canvas md:min-h-[874px] md:rounded-large md:shadow-card">
        <ConversationHeader />

        {state === "success" ? (
          <ConversationMessages />
        ) : state === "loading" ? (
          <LoadingMessages />
        ) : (
          <StateMessage state={state} />
        )}

        <MessageComposer />
      </div>
    </div>
  );
}

function ConversationHeader() {
  return (
    <header className="flex-none bg-canvas">
      <div className="flex h-11 items-center justify-between px-gutter">
        <p className="text-body font-semibold">21:35</p>
        <img
          alt=""
          aria-hidden="true"
          className="h-[18px] w-[67px]"
          height={18}
          src="/assets/status-icons.svg"
          width={67}
        />
      </div>

      <div className="flex h-11 items-center justify-between gap-2 px-gutter">
        <button
          aria-label="Вернуться к арендам"
          className="flex size-6 cursor-pointer items-center justify-center rounded-control transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          type="button"
        >
          <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
        </button>

        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h1 className="truncate text-heading-small font-medium">Игорь Петров</h1>
          <p className="text-caption text-accent-green">В сети</p>
        </div>

        <img
          alt="Фото профиля"
          className="size-10 flex-none rounded-pill object-cover"
          height={40}
          src="/assets/avatar-tenant.png"
          width={40}
        />
      </div>

      <div className="border-t border-line">
        <div className="flex items-center justify-between gap-2 rounded-card bg-canvas px-gutter py-2 shadow-listing">
          <div className="min-w-0">
            <p className="truncate text-heading-small font-medium">Однокомнатная квартира</p>
            <p className="text-caption text-secondary">
              Санкт-Петербург, Лесная, 8, кв. 24,
              <br />
              38 м², 45 000 ₽ в месяц
            </p>
          </div>
          <img
            alt="Фото квартиры"
            className="h-[63px] w-[86px] flex-none rounded-card object-cover"
            height={63}
            src="/assets/apartment-photo.png"
            width={86}
          />
        </div>
      </div>
    </header>
  );
}

function ConversationMessages() {
  return (
    <main aria-label="Переписка" className="flex-1 px-gutter py-3">
      <div className="flex flex-col gap-3">
        <OutgoingMessage
          delay="chat-delay-1"
          text="Вопросов не осталось, меня все устраивает в данном варианте."
          time="20:48"
        />

        <p className="animate-fade chat-delay-2 text-center text-caption text-secondary">Сегодня</p>

        <IncomingMessage
          delay="chat-delay-3"
          text={
            <>
              Договорились. Жду вас 20 ноября
              <br />в 10:00 на осмотр и передачу ключей.
            </>
          }
          time="14:20"
        />

        <OutgoingMessage
          delay="chat-delay-4"
          text={
            <>
              Спасибо, Игорь! Квартиру снимаю.
              <br />
              До встречи 20 ноября.
            </>
          }
          time="14:21"
        />

        <BotMessage />

        <div className="animate-rise chat-delay-6">
          <ChatActions />
        </div>
      </div>
    </main>
  );
}

function OutgoingMessage({
  delay,
  text,
  time,
}: {
  delay: string;
  text: React.ReactNode;
  time: string;
}) {
  return (
    <div className={`flex animate-rise items-end justify-end gap-2 ${delay}`}>
      <p className="flex-none text-caption text-secondary">{time}</p>
      <div className="max-w-[88%] rounded-card bg-secondary-action p-5 text-body">{text}</div>
    </div>
  );
}

function IncomingMessage({
  delay,
  text,
  time,
}: {
  delay: string;
  text: React.ReactNode;
  time: string;
}) {
  return (
    <div className={`flex animate-rise items-end gap-2 ${delay}`}>
      <div className="max-w-[88%] rounded-card bg-surface p-5 text-body">{text}</div>
      <p className="flex-none text-caption text-secondary">{time}</p>
    </div>
  );
}

function BotMessage() {
  return (
    <div className="flex animate-rise items-start gap-2 chat-delay-5">
      <img
        alt="Авито Бот"
        className="mt-2 h-[36px] w-10 flex-none"
        height={36}
        src="/assets/bot-avatar.svg"
        width={40}
      />

      <div className="min-w-0">
        <div className="max-w-[274px] rounded-card bg-accent-green-subtle p-5">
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

        <p className="mt-1 text-right text-caption text-secondary">14:21</p>
      </div>
    </div>
  );
}

function LoadingMessages() {
  return (
    <main
      aria-busy="true"
      aria-label="Загрузка переписки"
      className="flex-1 overflow-y-auto px-gutter py-3"
    >
      <div className="flex flex-col gap-3">
        <div className="ml-auto h-16 w-4/5 animate-pulse rounded-card bg-secondary-action" />
        <div className="h-20 w-4/5 animate-pulse rounded-card bg-surface" />
        <div className="ml-auto h-16 w-4/5 animate-pulse rounded-card bg-secondary-action" />
        <div className="h-64 w-full animate-pulse rounded-card bg-accent-green-subtle" />
        <p aria-live="polite" className="text-center text-caption text-secondary">
          Загружаем переписку…
        </p>
      </div>
    </main>
  );
}

function StateMessage({ state }: { state: "empty" | "error" }) {
  const empty = state === "empty";

  return (
    <main
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center"
      role={empty ? "status" : "alert"}
    >
      <span
        aria-hidden="true"
        className={`mb-4 flex size-14 items-center justify-center rounded-pill text-display ${
          empty ? "bg-secondary-action text-brand" : "bg-danger-bg text-danger"
        }`}
      >
        {empty ? "⌂" : "!"}
      </span>
      <h2 className="text-heading-small font-medium">
        {empty ? "Пока нет сообщений от Авито Бота" : "Не получилось загрузить переписку"}
      </h2>
      <p className="mt-2 max-w-xs text-body text-secondary">
        {empty
          ? "Сообщение с приглашением появится здесь после договорённости об аренде."
          : "Проверьте соединение и попробуйте ещё раз — переписка сохранится."}
      </p>
      <Link
        className="mt-6 inline-flex min-h-13 w-full max-w-xs items-center justify-center rounded-sheet bg-primary px-6 text-body font-medium text-on-primary transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        href="/chat?state=success"
      >
        {empty ? "Показать переписку" : "Попробовать снова"}
      </Link>
    </main>
  );
}

function MessageComposer() {
  return (
    <div className="flex-none bg-canvas">
      <div className="px-gutter pb-3 pt-2">
        <div className="flex h-12 items-center gap-3 rounded-large border border-line px-3">
          <img alt="" className="size-6 flex-none" height={24} src="/assets/icon-chat.svg" width={24} />
          <button
            className="flex-1 cursor-pointer text-left text-body text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            type="button"
          >
            Написать сообщение
          </button>
          <button
            aria-label="Отправить сообщение"
            className="flex size-6 cursor-pointer items-center justify-center rounded-control transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            type="button"
          >
            <img alt="" className="size-6" height={24} src="/assets/icon-chevron.svg" width={24} />
          </button>
        </div>
      </div>

      <div className="relative h-[22px]">
        <span
          aria-hidden="true"
          className="absolute bottom-2 left-1/2 h-[5px] w-[131px] -translate-x-1/2 rounded-pill bg-ink opacity-90"
        />
      </div>
    </div>
  );
}
