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
import { DealDeleteButton } from "@/components/deal-delete-button";
import { DealAvailabilityProvider, DealPrimaryAction } from "@/components/deal-availability";
import { DealProfileMenu } from "@/components/deal-profile-menu";

type DealPageProps = {
  searchParams: Promise<{ state?: string | string[]; role?: string | string[]; layout?: string | string[]; mode?: string | string[]; account?: string | string[]; edit?: string | string[] }>;
};

export default async function DealPage({ searchParams }: DealPageProps) {
  const { state: queryState, role: queryRole, layout, mode, account, edit } = await searchParams;
  const state = getScreenState(queryState);
  const role = getChatRole(queryRole);
  const accountMode = account === "1";
  const databaseMode = accountMode || (Array.isArray(mode) ? mode[0] : mode) === "database";
  const accountQuery = accountMode ? "&account=1" : "";
  const modeQuery = databaseMode ? "&mode=database" : "";
  const layoutQuery = layout === "responsive" ? "&layout=responsive" : "";
  const returnHref = `/deal?state=success&role=${role}${modeQuery}${accountQuery}${layoutQuery}`;
  const editId = Array.isArray(edit) ? edit[0] : edit;
  const isEditing = Boolean(editId);
  const chatHref = `/chat?state=success&role=${role}${accountQuery}`;
  const topLabel = isEditing ? (role === "landlord" ? "Мои объявления" : "Предстоящие аренды") : databaseMode ? "Авито Недвижимость" : "Авито";
  const pageTitle = isEditing ? (role === "landlord" ? "Изменить объявление" : "Изменить сделку") : role === "landlord" ? "Мои объявления" : "Предстоящие аренды";

  return (
    <ScreenPreview responsive={layout === "responsive"}>
      <PhoneFrame>
        <DealAvailabilityProvider>
        <NoWidows>
          <StatusBar />
          <header className="flex-none bg-canvas">
            {!isEditing ? (
              <div className="flex h-14 items-center justify-between px-gutter @md:px-8">
                <DealProfileMenu accountMode={accountMode} avatarSrc={role === "tenant" ? "/assets/avatar-anna.jpg" : "/assets/avatar-tenant.png"} initials={role === "tenant" ? "АС" : "ИП"} name={role === "tenant" ? "Анна Смирнова" : "Игорь Петров"} />
                <DealHeaderActions />
              </div>
            ) : (
              <div className="flex h-11 items-center justify-between px-gutter @md:px-8">
                <Link aria-label={role === "landlord" ? "Вернуться к сделкам" : "Вернуться к аренде"} className="flex h-11 items-center gap-2 pr-3 text-body font-medium" href={returnHref}>
                  <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
                  {topLabel}
                </Link>
                {editId && editId !== "new" && <DealDeleteButton dealId={editId} returnHref={returnHref} />}
              </div>
            )}
            <div className="px-gutter pb-3 pt-2 @md:px-8 @md:pb-6 @md:pt-4 @lg:px-12">
              <h1 className="text-heading-large font-medium">{pageTitle}</h1>
              {!isEditing && <p className="mt-2 text-body text-secondary">{role === "landlord" ? "Ваши квартиры и запросы арендаторов" : accountMode ? "Ваш объект и условия аренды" : "Проверьте данные перед составлением договора"}</p>}
            </div>
          </header>

          <main className={`no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-2 @md:px-8 @lg:px-12 ${isEditing ? "pt-3 @md:pt-6" : "pt-5 @md:pt-8"}`}>
            {isEditing ? <DatabaseDealsPanel editId={editId} editorBaseHref={returnHref} returnHref={returnHref} role={role} /> : databaseMode ? <DatabaseDealsPanel editorBaseHref={returnHref} returnHref={returnHref} role={role}><PreparationPanel /></DatabaseDealsPanel> : state === "success" ? (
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

                <PreparationPanel />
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
            {isEditing ? (
              <div className="mx-auto grid w-full max-w-7xl gap-2 px-gutter pb-2 pt-3 @md:px-8 @md:pb-4 @lg:px-12">
                <button className="min-h-13 rounded-button bg-primary px-6 py-3 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed" form="deal-editor-form" type="submit">Сохранить изменения</button>
                <Link className="flex min-h-13 items-center justify-center rounded-button bg-secondary-action px-6 py-3 text-button font-medium text-brand transition-colors hover:bg-secondary-action-pressed" href={returnHref}>Отменить редактирование</Link>
              </div>
            ) : (
              <>
                {role === "tenant" && <div className="mx-auto w-full max-w-7xl px-gutter pb-2 pt-2 @md:px-8 @md:pb-4 @md:pt-4 @lg:px-12">
                  {databaseMode && <Link className="mb-2 flex min-h-13 items-center justify-center rounded-button bg-secondary-action px-6 py-3 text-button font-medium text-brand" href={`${returnHref}&edit=new`}>Добавить аренду</Link>}
                  {databaseMode ? <DealPrimaryAction chatHref={chatHref} /> : <Link className="flex min-h-13 w-full items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed" href={chatHref}>Оформить договор</Link>}
                </div>}
                <AppFooter active="deals" accountMode={accountMode} role={role} />
              </>
            )}
            <HomeIndicator />
          </footer>
        </NoWidows>
        </DealAvailabilityProvider>
        </PhoneFrame>
    </ScreenPreview>
  );
}

function DealHeaderActions() {
  return (
    <div aria-label="Быстрые действия" className="flex flex-col items-center justify-center" role="group">
      <button aria-label="Уведомления: 2" className="relative flex size-7 items-center justify-center text-secondary transition-colors hover:text-ink" type="button">
        <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" />
        </svg>
        <span className="absolute -right-0.5 -top-0.5 flex size-4 items-center justify-center rounded-full bg-danger text-[10px] font-medium leading-none text-white">2</span>
      </button>
    </div>
  );
}

function PreparationPanel() {
  return (
    <section className="mx-auto flex min-h-[260px] w-full max-w-7xl flex-col items-center justify-center px-6 text-center @md:min-h-[320px] @lg:min-h-0 @lg:rounded-sheet @lg:bg-surface @lg:px-10 @lg:py-12">
      <img alt="" aria-hidden="true" className="size-[52px]" height={52} src="/assets/podgotovka.svg" width={52} />
      <h2 className="mt-2 max-w-[253px] text-heading-large font-medium">Подготовьте договор вместе</h2>
      <p className="mt-2 max-w-[297px] text-caption text-secondary">
        Пришлите ссылку арендодателю и заполните необходимые сведения. До подписания вы сможете проверить условия и предложить изменения.
      </p>
    </section>
  );
}
