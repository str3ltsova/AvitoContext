import type { DealStage, DealStageStatus } from "@/lib/deal";

const statusLabels: Record<DealStageStatus, string> = {
  done: "Готово",
  current: "Следующий шаг",
  upcoming: "Впереди",
};

const statusClasses: Record<DealStageStatus, string> = {
  done: "text-success",
  current: "text-primary",
  upcoming: "text-secondary",
};

function formatDue(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Invalid Date"
    : date.toLocaleDateString("ru-RU");
}

export function DealSteps({ stages }: { stages: DealStage[] }) {
  return (
    <section aria-label="Четыре функции" className="mt-10">
      <h2 className="text-title font-semibold">Четыре функции</h2>
      <ol className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
        {stages.map((stage, index) => (
          <li key={stage.id} className="min-w-0">
            <article className="flex h-full min-w-0 flex-col rounded-card border border-line bg-surface p-6 shadow-card">
              <p className="text-caption font-semibold text-primary">
                Шаг {index + 1}
              </p>
              <h3 className="mt-2 text-title font-semibold">{stage.title}</h3>
              <p
                className={`mt-1 text-caption font-semibold ${statusClasses[stage.status]}`}
              >
                {statusLabels[stage.status]}
              </p>
              <p className="mt-3 text-body text-secondary">{stage.summary}</p>
              <p className="mt-auto pt-4 text-caption text-secondary">
                Когда: <span>{formatDue(stage.due)}</span>
              </p>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
