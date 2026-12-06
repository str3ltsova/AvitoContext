import Link from "next/link";
import { AppNavigation } from "@/components/app-navigation";
import { getScreenState } from "@/lib/screen-state";

type ConnectPageProps = {
  searchParams: Promise<{ state?: string | string[] }>;
};

const benefits = [
  "Проверить договор и условия аренды",
  "Подготовить персональный план переезда",
  "Принять квартиру по описи и получить ключи",
  "Сохранить контакты дома на случай вопросов",
];

export default async function ConnectPage({ searchParams }: ConnectPageProps) {
  const { state: queryState } = await searchParams;
  const state = getScreenState(queryState);

  return (
    <div className="min-h-screen bg-canvas">
      <AppNavigation active="О сервисе" hideOnMobile showBottom={false} />
      <main className="mx-auto flex w-full max-w-6xl flex-col px-4 pb-12 pt-5 md:min-h-[calc(100vh-5rem)] md:flex-row md:items-center md:gap-16 md:px-8 md:pt-0">
        <div aria-hidden="true" className="mx-auto mb-4 flex size-14 shrink-0 items-center justify-center rounded-pill bg-accent-green-subtle text-display text-success md:mb-6 md:size-40">
          ✓
        </div>
        <section className="mx-auto w-full max-w-2xl">
          {state === "success" ? (
            <div className="rounded-sheet bg-success-bg p-6 md:p-10" role="status">
              <p className="text-caption font-semibold uppercase tracking-wide text-success">Готово</p>
              <h1 className="mt-3 text-display font-semibold">Авито Контекст подключён</h1>
              <p className="mt-3 text-body text-secondary">Теперь документы, переезд и приёмка квартиры собраны в одном месте.</p>
              <Link className="mt-7 inline-flex min-h-13 w-full items-center justify-center rounded-sheet bg-primary px-6 text-button font-semibold text-on-primary transition-colors hover:bg-primary-pressed sm:w-auto" href="/deal?state=success">Перейти к сделкам</Link>
              <Link className="mt-3 flex w-fit text-body font-medium text-secondary transition-colors hover:text-brand" href="/chat?state=success">Вернуться в чат</Link>
            </div>
          ) : state === "loading" ? (
            <div aria-busy="true" className="rounded-sheet bg-surface p-6 text-center md:p-10">
              <p className="animate-pulse text-title font-semibold">Подключаем сервис…</p>
              <p aria-live="polite" className="mt-3 text-body text-secondary">Подготавливаем вашу сделку.</p>
            </div>
          ) : (
            <>
              <p className="text-caption font-semibold uppercase tracking-wide text-brand">Авито Контекст</p>
              <h1 className="mt-3 text-display font-semibold">Всё важное после выбора квартиры — в одном месте</h1>
              <p className="mt-4 max-w-xl text-body text-secondary">Поможем арендатору и собственнику пройти договор, переезд и приёмку без бумажной рутины.</p>
              <ul className="mt-6 space-y-3">
                {benefits.map((benefit) => (
                  <li className="flex items-start gap-3 rounded-card bg-surface p-4 text-body" key={benefit}>
                    <span aria-hidden="true" className="mt-0.5 text-success">✓</span>
                    {benefit}
                  </li>
                ))}
              </ul>
              {state === "error" && (
                <p className="mt-4 rounded-card bg-danger-bg p-4 text-body text-danger" role="alert">
                  Не получилось подключить сервис. Попробуйте ещё раз.
                </p>
              )}
              <div className="mt-7 grid gap-3 sm:grid-cols-2">
                <Link className="inline-flex min-h-13 items-center justify-center rounded-sheet bg-primary px-6 text-center text-button font-semibold text-on-primary transition-colors hover:bg-primary-pressed" href="/connect?state=success">Подключить Авито Контекст</Link>
                <Link className="inline-flex min-h-13 items-center justify-center rounded-sheet bg-secondary-action px-6 text-center text-button font-medium text-brand transition-colors hover:bg-secondary-action-pressed" href="/chat?state=success">Вернуться в чат</Link>
              </div>
              {state === "empty" && (
                <p className="mt-4 text-center text-caption text-secondary">
                  Нажатие показывает учебное подтверждение; настоящее подключение не выполняется.
                </p>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
