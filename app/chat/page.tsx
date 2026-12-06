import Link from "next/link";
import { AppNavigation } from "@/components/app-navigation";
import { deal } from "@/lib/deal";
import { getScreenState } from "@/lib/screen-state";

type ChatPageProps = {
  searchParams: Promise<{ state?: string | string[] }>;
};

export default async function ChatPage({ searchParams }: ChatPageProps) {
  const { state: queryState } = await searchParams;
  const state = getScreenState(queryState);

  return (
    <div className="min-h-screen bg-canvas">
      <AppNavigation active="Чат" hideOnMobile showBottom={false} />
      <main className="mx-auto w-full max-w-4xl px-4 pb-12 pt-3 md:px-8 md:pt-8">
        <section className="overflow-hidden rounded-sheet border border-line bg-canvas shadow-card">
          <header className="flex items-center gap-3 border-b border-line px-4 py-4 md:px-6">
            <Link aria-label="Вернуться к арендам" className="text-title text-secondary md:hidden" href="/deal?state=success">
              ‹
            </Link>
            <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-pill bg-secondary-action text-title font-semibold text-brand">С</span>
            <div>
              <h1 className="text-title font-semibold">Собственник</h1>
              <p className="text-caption text-success">в сети</p>
            </div>
            <span className="ml-auto hidden rounded-pill bg-surface px-3 py-2 text-caption text-secondary sm:inline-flex">
              {deal.apartment} · 38 м²
            </span>
          </header>

          <div className="border-b border-line bg-surface px-4 py-3 md:px-6">
            <p className="text-caption text-secondary">Объявление</p>
            <p className="mt-1 text-body font-medium">{deal.district} · {deal.rentLabel}</p>
          </div>

          {state === "success" ? (
            <div className="space-y-3 px-4 py-4 md:px-8 md:py-8">
              <div className="max-w-[86%] rounded-sheet bg-surface px-4 py-2 text-body md:max-w-[70%]">
                Жду вас 20 ноября в 10:00. Покажу квартиру и передам ключи.
                <p className="mt-2 text-caption text-secondary">12:43</p>
              </div>
              <div className="ml-auto max-w-[86%] rounded-sheet bg-secondary-action px-4 py-2 text-body md:max-w-[70%]">
                Спасибо, снимаю. До встречи 20 ноября.
                <p className="mt-2 text-right text-caption text-secondary">12:45</p>
              </div>
              <article className="rounded-sheet bg-accent-green-subtle p-3 md:ml-8 md:max-w-2xl md:p-6">
                <div className="mb-3 flex items-center gap-2 text-caption text-success">
                  <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-pill bg-canvas text-caption font-semibold text-brand">А</span>
                  Авито Бот
                </div>
                <h2 className="text-title font-semibold">Вы договорились об аренде!</h2>
                <p className="mt-2 text-body">
                  Квартира проверена. Подключите Авито Контекст — он поможет пройти путь до ключей.
                </p>
                <ul className="mt-3 space-y-1 text-body">
                  <li>— Подписать документы дистанционно</li>
                  <li>— Подготовиться к переезду</li>
                  <li>— Принять квартиру по чек-листу</li>
                  <li>— Сохранить контакты дома</li>
                </ul>
                <div className="mt-4 grid gap-2 sm:grid-cols-2">
                  <Link className="inline-flex min-h-12 items-center justify-center rounded-pill bg-primary px-5 text-center text-button font-semibold text-on-primary transition-colors hover:bg-primary-pressed" href="/connect?state=empty">
                    Подключить Авито Контекст
                  </Link>
                  <Link className="inline-flex min-h-12 items-center justify-center rounded-pill bg-canvas px-5 text-center text-button font-medium text-ink transition-colors hover:bg-secondary-action" href="/chat?state=empty">
                    Спасибо, не надо
                  </Link>
                </div>
                <p className="mt-3 text-right text-caption text-secondary">14:21</p>
              </article>

              <div className="flex items-center gap-3 rounded-pill border border-line px-4 py-3 text-caption text-secondary">
                <span aria-hidden="true" className="text-title">＋</span>
                <span>Написать сообщение</span>
                <span aria-hidden="true" className="ml-auto text-title">›</span>
              </div>
            </div>
          ) : state === "loading" ? (
            <div aria-busy="true" className="space-y-5 px-4 py-8 md:px-8">
              <div className="h-16 animate-pulse rounded-sheet bg-surface" />
              <div className="ml-auto h-16 w-4/5 animate-pulse rounded-sheet bg-secondary-action" />
              <div className="h-64 animate-pulse rounded-sheet bg-accent-green-subtle" />
              <p aria-live="polite" className="text-center text-body text-secondary">Загружаем переписку…</p>
            </div>
          ) : state === "empty" ? (
            <div className="flex min-h-80 flex-col items-center justify-center px-6 py-10 text-center">
              <h2 className="text-title font-semibold">Пока нет сообщений от Авито Бота</h2>
              <p className="mt-2 max-w-md text-body text-secondary">Сообщение с приглашением появится здесь после договорённости об аренде.</p>
              <Link className="mt-6 inline-flex min-h-12 items-center justify-center rounded-pill bg-primary px-6 text-button font-semibold text-on-primary" href="/chat?state=success">Показать переписку</Link>
            </div>
          ) : (
            <div className="flex min-h-80 flex-col items-center justify-center px-6 py-10 text-center" role="alert">
              <h2 className="text-title font-semibold text-danger">Не получилось загрузить переписку</h2>
              <p className="mt-2 max-w-md text-body text-secondary">Попробуйте ещё раз. Сообщения не отправляются из учебного макета.</p>
              <Link className="mt-6 inline-flex min-h-12 items-center justify-center rounded-pill bg-primary px-6 text-button font-semibold text-on-primary" href="/chat?state=success">Обновить</Link>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
