import Link from "next/link";
import { ChatConversation } from "@/components/chat-conversation";
import { MessageComposer } from "@/components/message-composer";
import { PhoneFrame } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { counterparts, getChatRole, type ChatRole, type Counterpart } from "@/lib/chat";
import { getScreenState, type ScreenState } from "@/lib/screen-state";

type ChatPageProps = {
  searchParams: Promise<{
    state?: string | string[];
    role?: string | string[];
    seen?: string | string[];
    layout?: string | string[];
    account?: string | string[];
  }>;
};

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const { state: queryState, role: queryRole, seen, layout, account } = await searchParams;
  const state = getScreenState(queryState);
  const role = getChatRole(queryRole);

  return (
    <ScreenPreview pathname="/chat" responsive={layout === "responsive"} role={role} state={state} showRoleSwitcher={account !== "1"}>
      <PhoneFrame>
          <ConversationHeader counterpart={counterparts[role]} role={role} accountMode={account === "1"} />

          {state === "success" ? (
            <ChatConversation instant={seen === "1"} key={role} role={role} />
          ) : state === "loading" ? (
            <LoadingMessages />
          ) : (
            <StateMessage role={role} state={state} />
          )}

          <MessageComposer />
      </PhoneFrame>
    </ScreenPreview>
  );
}

function ConversationHeader({ counterpart, role, accountMode }: { counterpart: Counterpart; role: ChatRole; accountMode: boolean }) {
  return (
    <header className="relative z-10 flex-none bg-canvas">
      <div className="flex h-11 items-center justify-between px-gutter @md:hidden">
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

      <div className="flex h-11 items-center justify-between gap-2 px-gutter mb-1 @md:px-8">
        <Link
          aria-label="Назад к списку чатов"
          className="flex size-6 cursor-pointer items-center justify-center rounded-control transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          href={`/chats?role=${role}${accountMode ? "&account=1" : ""}`}
        >
          <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
        </Link>

        <div className="flex min-w-0 flex-1 flex-col items-center">
          <h1 className="truncate text-heading-small font-medium">{counterpart.name}</h1>
          <p className="text-caption text-accent-green">В сети</p>
        </div>

        {counterpart.avatar ? (
          <img
            alt="Фото профиля"
            className="size-10 flex-none rounded-pill object-cover"
            height={40}
            src={counterpart.avatar}
            width={40}
          />
        ) : (
          <span
            aria-label="Фото профиля"
            className="flex size-10 flex-none items-center justify-center rounded-pill bg-secondary-action text-body font-medium text-brand"
            role="img"
          >
            {counterpart.initials}
          </span>
        )}
      </div>

      <div className="border-t border-line">
        <div className="flex items-center justify-between gap-2 rounded-card bg-canvas px-gutter py-2 shadow-listing @md:mx-8 @md:my-2 @md:rounded-sheet @md:px-6">
          <div className="min-w-0">
            <p className="truncate text-heading-small font-medium">Однокомнатная квартира</p>
            <p className="text-caption text-secondary">
              Санкт-Петербург · Петроградский район,
              <br />
              38 м², 45 000 ₽ в месяц
            </p>
          </div>
          <img
            alt="Фото квартиры"
            className="h-[63px] w-[86px] flex-none rounded-card object-cover @md:h-20 @md:w-28"
            height={63}
            src="/assets/apartment-photo.png"
            width={86}
          />
        </div>
      </div>
    </header>
  );
}

function LoadingMessages() {
  return (
    <main
      aria-busy="true"
      aria-label="Загрузка переписки"
          className="min-h-0 flex-1 overflow-y-auto px-gutter py-3 @md:px-8 @md:py-6"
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

function StateMessage({ role, state }: { role: ChatRole; state: Exclude<ScreenState, "loading" | "success"> }) {
  const empty = state === "empty";

  return (
    <main
      aria-live="polite"
      className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-8 text-center"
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
        href={`/chat?state=success&role=${role}`}
      >
        {empty ? "Показать переписку" : "Попробовать снова"}
      </Link>
    </main>
  );
}
