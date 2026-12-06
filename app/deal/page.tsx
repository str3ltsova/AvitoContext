import { DealSteps } from "@/components/deal-steps";
import { deal } from "@/lib/deal";

export default function DealPage() {
  return (
    <main className="mx-auto max-w-6xl px-5 py-12">
      <p className="text-caption font-semibold text-primary">
        АВИТО КОНТЕКСТ · СДЕЛКА
      </p>
      <h1 className="mt-5 text-display font-semibold">Сделка</h1>
      <p className="mt-4 max-w-2xl text-body text-secondary">
        Договор, переезд, приёмка и паспорт дома — по шагам.
      </p>

      <section aria-labelledby="deal-summary-title" className="mt-10">
        <h2 id="deal-summary-title" className="text-title font-semibold">
          Объект и стороны
        </h2>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <article className="rounded-card border border-line bg-surface p-6 shadow-card md:col-span-2">
            <p className="text-caption text-secondary">Квартира</p>
            <p className="mt-1 text-title font-semibold">{deal.apartment}</p>
            <p className="mt-2 text-body text-secondary">{deal.district}</p>
          </article>
          <article className="rounded-card border border-line bg-surface p-6 shadow-card">
            <p className="text-caption text-secondary">Стороны</p>
            <p className="mt-1 text-body font-semibold">{deal.tenant}</p>
            <p className="text-body text-secondary">{deal.landlord}</p>
            <p className="mt-4 text-caption text-secondary">Следующий шаг</p>
            <p className="text-body font-semibold">{deal.nextStep}</p>
          </article>
        </div>
      </section>

      <DealSteps stages={deal.stages} />

      <p className="mt-10 text-caption text-secondary">
        Учебные обезличенные данные · сделка и оплата не выполняются
      </p>
    </main>
  );
}
