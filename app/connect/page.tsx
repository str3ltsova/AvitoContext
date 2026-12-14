import { redirect } from "next/navigation";
import Link from "next/link";
import { ConnectServiceButton } from "@/components/connect-service-button";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { NoWidows } from "@/components/no-widows";
import { ScreenPreview } from "@/components/screen-preview";
import { getChatRole } from "@/lib/chat";
import { getScreenState, type ScreenState } from "@/lib/screen-state";

type ConnectPageProps = {
  searchParams: Promise<{ state?: string | string[]; role?: string | string[]; layout?: string | string[]; account?: string | string[]; motion?: string | string[] }>;
};

const advantages = [
  {
    title: "Бесплатно",
    text: "Оформите договор аренды на Авито без дополнительных расходов",
    tone: "bg-accent-green-subtle text-accent-green",
    icon: <WalletIcon />,
  },
  {
    title: "Защита сделки",
    text: "Проверим данные собственника и зафиксируем условия аренды в договоре",
    tone: "bg-accent-red-subtle text-accent-red",
    icon: <ShieldIcon />,
  },
  {
    title: "Все онлайн",
    text: "От согласования условий до подписания",
    tone: "bg-accent-purple-subtle text-accent-purple",
    icon: <ChatIcon />,
  },
];

export default async function ConnectPage({ searchParams }: ConnectPageProps) {
  const { state: queryState, role: queryRole, layout, account } = await searchParams;
  const state = queryState ? getScreenState(queryState) : "empty";
  const role = getChatRole(queryRole);
  const responsive = layout === "responsive";
  const accountMode = account === "1";
  const accountQuery = accountMode ? "&account=1" : "";
  const dealHref = `/deal?state=success&role=${role}${accountMode ? "&mode=database&account=1" : ""}${responsive ? "&layout=responsive" : ""}`;
  if (state === "success") redirect(dealHref);
  const chatHref = `/chat?state=success&role=${role}&seen=1${accountQuery}&motion=back`;

  return (
    <ScreenPreview responsive={responsive}>
      <PhoneFrame>
        <header className="relative z-10 flex-none bg-canvas">
          <StatusBar />
          <div className="flex h-11 items-center px-gutter">
            <Link
              aria-label="Назад в чат"
              className="-ml-2 flex size-11 items-center justify-center rounded-control transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              href={chatHref}
            >
              <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
            </Link>
          </div>
        </header>

        {state === "loading" ? <LoadingContent /> : <ExplainerContent state={state} />}

        <footer className="flex-none bg-canvas">
          <div className="mx-auto w-full max-w-xl px-gutter pb-8 pt-1">
            {state === "loading" ? (
              <button aria-disabled="true" className="flex min-h-13 w-full cursor-default items-center justify-center rounded-button bg-disabled-bg px-6 py-4 text-button font-medium text-disabled-text" disabled type="button">
                Подключаем…
              </button>
            ) : (
              <ConnectServiceButton accountMode={accountMode} href={dealHref} role={role} />
            )}
          </div>
          <HomeIndicator />
        </footer>
      </PhoneFrame>
    </ScreenPreview>
  );
}

function ExplainerContent({ state }: { state: Exclude<ScreenState, "loading" | "success"> }) {
  return (
    <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-4 pt-3">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <HeroArtwork />

        <div className="flex flex-col items-center gap-3 text-center">
          <h1 className="text-heading-large font-medium text-ink">Авито Контекст</h1>
          <NoWidows>
            <p className="max-w-[320px] text-body text-ink">
              Единое пространство сопровождения аренды до получения ключей
            </p>
          </NoWidows>
        </div>

        <section aria-label="Преимущества сервиса" className="connect-benefit-card mt-2 rounded-sheet bg-canvas shadow-card">
          <ul className="flex flex-col gap-3">
            {advantages.map((item) => (
              <li className="flex items-start gap-4" key={item.title}>
                <span className={`flex size-10 flex-none items-center justify-center rounded-control ${item.tone}`}>{item.icon}</span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h2 className="connect-feature-title text-ink">{item.title}</h2>
                  <p className="text-caption text-secondary">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
        <p className="-mt-3 text-caption-legal text-secondary">
          Нажимая «Подключить сервис», вы соглашаетесь с <span className="underline underline-offset-2">условиями сервиса</span>
        </p>

        {state === "error" && (
          <p className="rounded-card bg-danger-bg p-4 text-body text-danger" role="alert">
            Не получилось подключить сервис. Попробуйте еще раз.
          </p>
        )}
      </div>
    </main>
  );
}

function HeroArtwork() {
  return (
    <img alt="" aria-hidden="true" className="mx-auto block h-[255px] w-[340px] max-w-full object-contain" decoding="async" fetchPriority="high" height={255} src="/assets/connect-hero.webp" width={340} />
  );
}

function LoadingContent() {
  return (
    <main aria-busy="true" className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 text-center">
      <p className="animate-pulse text-heading-small font-medium">Подключаем сервис…</p>
      <p aria-live="polite" className="mt-2 text-body text-secondary">Подготавливаем вашу сделку.</p>
    </main>
  );
}

function WalletIcon() {
  return <svg aria-hidden="true" className="size-[22.22px]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24"><rect height="15" rx="2" width="18" x="3" y="5" /><path d="M3 9h18m-5 4h2" /></svg>;
}

function ShieldIcon() {
  return <svg aria-hidden="true" className="size-[22.22px]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M12 3 20 6v5c0 5-3.4 8.3-8 10-4.6-1.7-8-5-8-10V6z" /><path d="m8.5 12 2.2 2.2 4.8-4.8" /></svg>;
}

function ChatIcon() {
  return (
    <svg aria-hidden="true" className="size-[22.22px]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 28 28">
      <path d="M4 7.5A3.5 3.5 0 0 1 7.5 4h11A3.5 3.5 0 0 1 22 7.5v6a3.5 3.5 0 0 1-3.5 3.5h-6l-4.5 4v-4.2A3.5 3.5 0 0 1 4 13.5z" />
      <path d="M22 10.5h.5A2.5 2.5 0 0 1 25 13v5a2.5 2.5 0 0 1-2.5 2.5H21v3l-3-3h-2" />
    </svg>
  );
}
