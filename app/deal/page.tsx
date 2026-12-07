import Link from "next/link";
import { AppFooter } from "@/components/app-footer";
import { NoWidows } from "@/components/no-widows";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { ScreenStatePanel } from "@/components/screen-state-panel";
import { getChatRole } from "@/lib/chat";
import { deal } from "@/lib/deal";
import { getScreenState } from "@/lib/screen-state";
import { DatabaseDealsPanel } from "@/components/database-deals-panel";

type DealPageProps = {
  searchParams: Promise<{ state?: string | string[]; role?: string | string[]; layout?: string | string[]; mode?: string | string[]; account?: string | string[] }>;
};

export default async function DealPage({ searchParams }: DealPageProps) {
  const { state: queryState, role: queryRole, layout, mode, account } = await searchParams;
  const state = getScreenState(queryState);
  const role = getChatRole(queryRole);
  const chatHref = `/chat?state=success&role=${role}`;

  return (
    <ScreenPreview pathname="/deal" responsive={layout === "responsive"} role={role} state={state} showRoleSwitcher={account !== "1"}>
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
              <Link aria-label="Войти в Авито Контекст" className="text-title leading-none text-secondary" href="/auth">•••</Link>
            </div>
            <div className="px-gutter pb-3 pt-2 @md:px-8 @md:pb-6 @md:pt-4 @lg:px-12">
              <h1 className="text-heading-large font-medium">Предстоящие аренды</h1>
              <p className="mt-2 text-body text-secondary">
                Проверьте данные перед составлением договора
              </p>
            </div>
          </header>

          <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-2 pt-5 @md:px-8 @md:pt-8 @lg:px-12">
            {(Array.isArray(mode) ? mode[0] : mode) === "database" ? <DatabaseDealsPanel /> : state === "success" ? (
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
                      Санкт-Петербург · Петроградский район,
                      <br />
                      38 м², 45 000 ₽ в месяц, заезд 20 ноября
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
            <AppFooter active="deals" accountMode={account === "1"} role={role} />
            <HomeIndicator />
          </footer>
        </NoWidows>
        </PhoneFrame>
    </ScreenPreview>
  );
}
