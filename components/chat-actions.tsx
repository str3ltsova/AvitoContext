"use client";

import { useState } from "react";

const feedbackCopy = {
  connect: "Учебный макет: подключение сервиса появится в следующем задании.",
  decline: "Учебный макет: сообщение не отправляется.",
} as const;

export function ChatActions() {
  const [feedback, setFeedback] = useState("");

  return (
    <div className="flex flex-col gap-1">
      <button
        className="flex min-h-13 w-full cursor-pointer items-center justify-center rounded-sheet bg-primary px-6 py-4 text-body font-medium text-on-primary transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:bg-primary-pressed"
        onClick={() => setFeedback(feedbackCopy.connect)}
        type="button"
      >
        Подключить Авито Контекст
      </button>
      <button
        className="flex min-h-10 w-full cursor-pointer items-center justify-center rounded-sheet px-6 py-2 text-body font-medium text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:bg-surface"
        onClick={() => setFeedback(feedbackCopy.decline)}
        type="button"
      >
        Спасибо, не надо
      </button>
      <p aria-live="polite" className="sr-only">
        {feedback}
      </p>
    </div>
  );
}
