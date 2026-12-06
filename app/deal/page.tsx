import Link from "next/link";
import { HomeIcon } from "@/components/connect-icons";
import { NoWidows } from "@/components/no-widows";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { ScreenStatePanel } from "@/components/screen-state-panel";
import { getChatRole } from "@/lib/chat";
import { deal } from "@/lib/deal";
import { getScreenState } from "@/lib/screen-state";

type DealPageProps = {
  searchParams: Promise<{ state?: string | string[]; role?: string | string[]; layout?: string | string[] }>;
};

export default async function DealPage({ searchParams }: DealPageProps) {
  const { state: queryState, role: queryRole, layout } = await searchParams;
  const state = getScreenState(queryState);
  const role = getChatRole(queryRole);
  const chatHref = `/chat?state=success&role=${role}`;

  return (
    <ScreenPreview pathname="/deal" responsive={layout === "responsive"} role={role} state={state}>
      <PhoneFrame>
        <NoWidows>
          <StatusBar />
          <header className="flex-none bg-canvas">
            <div className="flex h-11 items-center justify-between px-gutter @md:px-8">
              <Link
                aria-label="О сервисе Авито Контекст"
                className="flex h-11 items-center gap-2 pr-3 text-body font-medium"
                href={`/connect?state=empty&role=${role}`}
              >
                <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
                Авито
              </Link>
              <span aria-hidden="true" className="text-title leading-none text-secondary">•••</span>
            </div>
            <div className="px-gutter pb-3 pt-2 @md:px-8 @md:pb-6 @md:pt-4 @lg:px-12">
              <h1 className="text-heading-large font-medium">Предстоящие аренды</h1>
              <p className="mt-2 text-body text-secondary">
                Проверьте данные перед составлением договора
              </p>
            </div>
          </header>

          <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-2 pt-5 @md:px-8 @md:pt-8 @lg:px-12">
            {state === "success" ? (
              <>
                <div className="mx-auto w-full max-w-7xl @lg:grid @lg:grid-cols-[minmax(0,1.1fr)_minmax(360px,0.9fr)] @lg:items-stretch @lg:gap-8 @xl:gap-12">
                <article
                  aria-label="Предстоящая аренда"
                  className="flex items-center gap-3 rounded-sheet bg-surface py-[23px] pl-[17px] pr-[3px] @md:px-6 @lg:py-8"
                >
                  <img
                    alt="Интерьер однокомнатной квартиры"
                    className="size-20 flex-none rounded-card object-cover"
                    height={80}
                    src="/assets/apartment-photo.png"
                    width={80}
                  />
                  <div className="min-w-0 flex-1">
                    <span className="inline-flex min-h-9 items-center rounded-pill bg-secondary-action px-6 text-button-small font-medium text-brand">
                      Необходим договор
                    </span>
                    <h2 className="truncate text-heading-small font-medium">{deal.apartment}</h2>
                    <p className="text-caption text-secondary">
                      Санкт-Петербург, Лесная, 8, кв. 24,
                      <br />
                      38 м², 45 000 ₽ в месяц, заезд 20 ноября
                    </p>
                  </div>
                </article>

                <section className="flex min-h-[260px] flex-col items-center justify-center px-6 text-center @md:min-h-[320px] @lg:min-h-0 @lg:rounded-sheet @lg:bg-surface @lg:px-10 @lg:py-12">
                  <img
                    alt=""
                    aria-hidden="true"
                    className="size-[52px]"
                    height={52}
                    src="/assets/document-contract.png"
                    width={52}
                  />
                  <h2 className="mt-2 max-w-[253px] text-heading-large font-medium">
                    Подготовьте договор вместе
                  </h2>
                  <p className="mt-2 max-w-[297px] text-caption text-secondary">
                    Пришлите ссылку арендодателю и заполните необходимые сведения. До подписания
                    вы сможете проверить условия и предложить изменения.
                  </p>
                </section>
                </div>
              </>
            ) : (
              <ScreenStatePanel
                state={state}
                successHref={`/deal?state=success&role=${role}`}
                successLabel="Показать аренду"
              />
            )}
          </main>

          <footer className="flex-none bg-canvas">
            <div className="mx-auto w-full max-w-7xl px-gutter pb-2 pt-2 @md:px-8 @md:pb-4 @md:pt-4 @lg:px-12">
              <Link
                className="flex min-h-13 w-full items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed"
                href={chatHref}
              >
                Оформить договор
              </Link>
            </div>
            <PrimaryNavigation role={role} />
            <HomeIndicator />
          </footer>
        </NoWidows>
        </PhoneFrame>
    </ScreenPreview>
  );
}

function PrimaryNavigation({ role }: { role: "tenant" | "landlord" }) {
  return (
    <nav aria-label="Разделы сервиса" className="grid h-[92px] grid-cols-4 items-start border-t border-line px-2 pt-2">
      <Link
        aria-current="page"
        className="flex flex-col items-center gap-2 text-caption text-brand"
        href={`/deal?state=success&role=${role}`}
      >
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet bg-secondary-action px-4 py-2">
          <HomeIcon />
        </span>
        Сделки
      </Link>
      <button
        aria-disabled="true"
        className="flex flex-col items-center gap-2 text-caption text-secondary"
        disabled
        type="button"
      >
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2">
          <img alt="" aria-hidden="true" className="block" src="/assets/footer-documents.svg" />
        </span>
        Документы
      </button>
      <button
        aria-disabled="true"
        className="flex flex-col items-center gap-2 text-caption text-secondary"
        disabled
        type="button"
      >
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2">
          <img alt="" aria-hidden="true" className="block" src="/assets/footer-plan.svg" />
        </span>
        План
      </button>
      <Link
        className="group flex flex-col items-center gap-2 text-caption text-secondary transition-colors hover:text-brand active:text-brand"
        href={`/chat?state=success&role=${role}`}
      >
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2 transition-colors group-active:bg-secondary-action">
          <span aria-hidden="true" className="footer-chat-icon size-7 bg-secondary group-active:bg-brand" />
        </span>
        Чат
      </Link>
    </nav>
  );
}
