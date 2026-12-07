import Link from "next/link";
import { redirect } from "next/navigation";
import { ConnectHero } from "@/components/connect-hero";
import { DocIcon, HomeIcon, KeyIcon, MoveIcon } from "@/components/connect-icons";
import { NoWidows } from "@/components/no-widows";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { getChatRole, type ChatRole } from "@/lib/chat";
import { getScreenState, type ScreenState } from "@/lib/screen-state";

type ConnectPageProps = {
  searchParams: Promise<{ state?: string | string[]; role?: string | string[]; layout?: string | string[]; account?: string | string[] }>;
};

const functions = [
  {
    title: "1. Договор и документы",
    text: "Проверим данные участников, согласуем условия и подпишем договор.",
    tone: "bg-accent-green-subtle",
    icon: <DocIcon />,
  },
  {
    title: "2. Переезд",
    text: "Составим план под вашу дату заезда и подготовимся к встрече.",
    tone: "bg-accent-red-subtle",
    icon: <MoveIcon />,
  },
  {
    title: "3. Приемка и заселение",
    text: "Сверим квартиру с описью, оформим акт и подтвердим ключи.",
    tone: "bg-accent-purple-subtle",
    icon: <KeyIcon />,
  },
  {
    title: "4. Паспорт дома",
    text: "Подскажем необходимые контактные данные при проблемах и аварийных случаях.",
    tone: "bg-accent-sup-blue",
    icon: <HomeIcon />,
  },
];

const buttonBase =
  "flex w-full cursor-pointer items-center justify-center rounded-button px-6 text-button font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export default async function ConnectPage({ searchParams }: ConnectPageProps) {
  const { state: queryState, role: queryRole, layout, account } = await searchParams;
  // Основной экран по макету — пояснение сервиса; без параметра показываем его.
  const state = queryState ? getScreenState(queryState) : "empty";
  const role = getChatRole(queryRole);
  const responsive = layout === "responsive";
  const accountMode = account === "1";
  const accountQuery = accountMode ? "&account=1" : "";
  const dealHref = `/deal?state=success&role=${role}${accountMode ? "&mode=database&account=1" : ""}${responsive ? "&layout=responsive" : ""}`;
  if (state === "success") redirect(dealHref);
  // seen=1 — вернуться в чат сразу к концу переписки, без повторной анимации сообщений.
  const chatHref = `/chat?state=success&role=${role}&seen=1${accountQuery}`;

  return (
    <ScreenPreview responsive={responsive}>
      <PhoneFrame>
        <NoWidows>
        <header className="relative z-10 flex-none bg-canvas">
          <StatusBar />
          <div className="flex h-11 items-center px-gutter @md:px-8">
            <div className="flex flex-1 basis-0 items-center">
              <Link
                aria-label="Назад в чат"
                className="flex size-6 items-center justify-center rounded-control transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                href={chatHref}
              >
                <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
              </Link>
            </div>
            <p className="flex-none px-2 text-heading-small font-medium">Авито Контекст</p>
            <div aria-hidden="true" className="flex-1 basis-0" />
          </div>
        </header>

        {state === "loading" ? (
          <LoadingContent />
        ) : (
          <ExplainerContent state={state} />
        )}

        <footer className="flex-none bg-canvas">
          <div className="mx-auto w-full max-w-xl px-gutter py-2 @md:py-4">
            {state === "loading" ? (
              <button
                aria-disabled="true"
                className={`${buttonBase} min-h-13 cursor-default bg-disabled-bg py-4 text-disabled-text`}
                disabled
                type="button"
              >
                Подключаем…
              </button>
            ) : (
              <Link
                className={`${buttonBase} min-h-13 bg-primary py-4 text-on-primary hover:bg-primary-pressed active:bg-primary-pressed`}
                href={dealHref}
              >
                Подключить сервис
              </Link>
            )}
          </div>
          <div className="mx-auto w-full max-w-xl px-gutter pb-1">
            <Link className={`${buttonBase} min-h-13 bg-secondary-action py-3 text-brand hover:bg-secondary-action-pressed active:bg-secondary-action-pressed`} href={chatHref}>
              Вернуться в чат
            </Link>
          </div>
          <HomeIndicator />
        </footer>
        </NoWidows>
      </PhoneFrame>
    </ScreenPreview>
  );
}

function ExplainerContent({ state }: { state: Exclude<ScreenState, "loading" | "success"> }) {
  return (
    // −2 px сверху: домик в макете на 2 px заходит под шапку.
    <main className="no-scrollbar -mt-0.5 min-h-0 flex-1 overflow-y-auto px-gutter pb-4 pt-[17px] @md:px-8 @md:pb-8 @md:pt-8 @lg:px-12">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 @lg:grid @lg:grid-cols-[minmax(0,1.05fr)_minmax(360px,0.95fr)] @lg:items-start @lg:gap-12">
        <div className="flex min-w-0 flex-col gap-6">
        <div className="flex flex-col gap-3">
          <ConnectHero />
          <div className="flex flex-col gap-1">
            <h1 className="text-heading-large font-medium">
              Аренда недвижимости
              <br />
              <span className="whitespace-nowrap">с поддержкой от Авито</span>
            </h1>
            <p className="text-caption text-secondary">Оформим аренду с собственником до получения ключей.</p>
          </div>
        </div>

        <section aria-labelledby="upcoming" className="flex flex-col gap-3">
          <h2 className="text-heading-small font-medium" id="upcoming">
            Предстоящие аренды
          </h2>
          <div className="flex items-center gap-3">
            <img
              alt="Фото квартиры"
              className="h-14 w-[66px] flex-none rounded-thumb object-cover"
              height={56}
              src="/assets/apartment-photo.png"
              width={66}
            />
            <div className="min-w-0 flex-1">
              <h3 className="truncate text-heading-small font-medium">Однокомнатная квартира</h3>
              <p className="text-caption text-secondary">
                Санкт-Петербург · Петроградский район,
                <br />
                38 м², 45 000 ₽ в месяц, заезд 20 ноября
              </p>
            </div>
          </div>
        </section>
        </div>

        <section aria-labelledby="about" className="flex min-w-0 flex-col gap-3 @lg:rounded-sheet @lg:bg-surface @lg:p-8">
          <h2 className="text-heading-small font-medium" id="about">
            Про Авито Контекст
          </h2>
          {/* 17 px между функциями — значение из макета */}
          <ul className="flex flex-col gap-[17px]">
            {functions.map((item) => (
              <li className="flex items-start gap-4" key={item.title}>
                <span className={`flex flex-none items-center rounded-control p-2 ${item.tone}`}>{item.icon}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-heading-small font-medium">{item.title}</h3>
                  <p className="text-caption text-secondary">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {state === "error" && (
          <p className="rounded-card bg-danger-bg p-4 text-body text-danger" role="alert">
            Не получилось подключить сервис. Попробуйте ещё раз.
          </p>
        )}
      </div>
    </main>
  );
}

function LoadingContent() {
  return (
    <main
      aria-busy="true"
      className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center"
    >
      <p className="animate-pulse text-heading-small font-medium">Подключаем сервис…</p>
      <p aria-live="polite" className="mt-2 text-body text-secondary">
        Подготавливаем вашу сделку.
      </p>
    </main>
  );
}
