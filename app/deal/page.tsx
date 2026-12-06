import Link from "next/link";
import { ApartmentIllustration } from "@/components/apartment-illustration";
import { AppNavigation } from "@/components/app-navigation";
import { DealSteps } from "@/components/deal-steps";
import { ScreenStatePanel } from "@/components/screen-state-panel";
import { deal } from "@/lib/deal";
import { getScreenState } from "@/lib/screen-state";

type DealPageProps = {
  searchParams: Promise<{ state?: string | string[] }>;
};

export default async function DealPage({ searchParams }: DealPageProps) {
  const { state: queryState } = await searchParams;
  const state = getScreenState(queryState);

  return (
    <div className="min-h-screen bg-canvas pb-24 md:pb-0">
      <AppNavigation active="Сделки" />
      <main className="mx-auto w-full max-w-7xl px-4 pb-12 pt-5 md:px-8 md:pt-8">
        <div className="mb-6 md:mb-8">
          <p className="text-caption font-semibold uppercase tracking-wide text-brand">
            Авито Недвижимость
          </p>
          <h1 className="mt-2 text-display font-semibold">Предстоящие аренды</h1>
          <p className="mt-2 max-w-2xl text-body text-secondary">
            Проверьте данные перед составлением договора.
          </p>
        </div>

        {state === "success" ? (
          <>
            <section aria-label="Предстоящая аренда" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
              <article className="overflow-hidden rounded-sheet bg-surface shadow-card">
                <div className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 p-4 md:grid-cols-[10rem_minmax(0,1fr)] md:gap-6 md:p-6">
                  <div className="aspect-square overflow-hidden rounded-card">
                    <ApartmentIllustration />
                  </div>
                  <div className="min-w-0">
                    <p className="mb-2 inline-flex max-w-full items-center rounded-pill bg-brand px-3 py-2 text-caption font-medium text-on-primary">
                      Необходимо подписать договор
                    </p>
                    <h2 className="text-title font-semibold">{deal.apartment}</h2>
                    <p className="mt-1 text-body text-secondary">{deal.district}</p>
                    <p className="mt-1 text-caption text-secondary">
                      {deal.rentLabel} · заезд {deal.moveIn}
                    </p>
                  </div>
                </div>
              </article>

              <section className="flex flex-col items-center justify-center rounded-sheet px-5 py-7 text-center md:px-8">
                <span aria-hidden="true" className="mb-4 flex size-14 items-center justify-center rounded-card bg-secondary-action text-display text-brand">
                  ▤
                </span>
                <h2 className="max-w-sm text-display font-semibold">Подготовьте договор вместе</h2>
                <p className="mt-3 max-w-sm text-body text-secondary">
                  До подписания вы сможете проверить условия и предложить изменения.
                </p>
                <Link
                  className="mt-6 inline-flex min-h-13 w-full max-w-sm items-center justify-center rounded-sheet bg-primary px-6 text-button font-semibold text-on-primary transition-colors hover:bg-primary-pressed"
                  href="#deal-steps"
                >
                  Оформить договор
                </Link>
              </section>
            </section>

            <div className="mt-10" id="deal-steps">
              <DealSteps stages={deal.stages} />
            </div>
          </>
        ) : (
          <ScreenStatePanel
            state={state}
            successHref="/deal?state=success"
            successLabel="Показать аренду"
          />
        )}

        <p className="mt-10 text-caption text-secondary">
          Учебные обезличенные данные · сделка и оплата не выполняются
        </p>
      </main>
    </div>
  );
}
