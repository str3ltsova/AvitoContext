import Link from "next/link";
import type { ScreenState } from "@/lib/screen-state";

const copy: Record<Exclude<ScreenState, "success">, { title: string; detail: string }> = {
  loading: {
    title: "Загружаем данные",
    detail: "Это займёт всего пару секунд.",
  },
  empty: {
    title: "Пока здесь пусто",
    detail: "Когда появятся данные по аренде, они будут здесь.",
  },
  error: {
    title: "Не получилось загрузить",
    detail: "Проверьте соединение и попробуйте ещё раз.",
  },
};

export function ScreenStatePanel({
  state,
  successHref,
  successLabel,
}: {
  state: Exclude<ScreenState, "success">;
  successHref: string;
  successLabel: string;
}) {
  const content = copy[state];
  const loading = state === "loading";

  return (
    <section
      aria-busy={loading}
      aria-live="polite"
      className="mx-auto flex min-h-80 max-w-xl flex-col items-center justify-center rounded-sheet bg-surface px-6 py-10 text-center"
    >
      <span
        aria-hidden="true"
        className={`mb-5 flex size-14 items-center justify-center rounded-pill text-display ${loading ? "animate-pulse bg-secondary-action text-brand" : state === "error" ? "bg-danger-bg text-danger" : "bg-secondary-action text-brand"}`}
      >
        {loading ? "…" : state === "error" ? "!" : "⌂"}
      </span>
      <h2 className="text-title font-semibold">{content.title}</h2>
      <p className="mt-2 max-w-sm text-body text-secondary">{content.detail}</p>
      {state !== "loading" && (
        <Link
          className="mt-6 inline-flex min-h-13 items-center justify-center rounded-sheet bg-primary px-6 text-button font-semibold text-on-primary transition-colors hover:bg-primary-pressed"
          href={state === "empty" ? successHref : successHref}
        >
          {state === "error" ? "Попробовать ещё раз" : successLabel}
        </Link>
      )}
    </section>
  );
}
