"use client";

import Link from "next/link";
import { useState } from "react";
import type { ChatRole } from "@/lib/chat";

const declineCopy = "Учебный макет: сообщение не отправляется.";

export function ChatActions({ role, accountMode = false }: { role: ChatRole; accountMode?: boolean }) {
  const [feedback, setFeedback] = useState("");

  return (
    <div className="flex flex-col gap-1 @md:max-w-xl">
      <Link
        className="flex min-h-13 w-full cursor-pointer items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:bg-primary-pressed"
        href={`/connect?state=empty&role=${role}${accountMode ? "&account=1" : ""}`}
      >
        Подключить Авито Контекст
      </Link>
      <button
        className="flex min-h-13 w-full cursor-pointer items-center justify-center rounded-button bg-secondary-action px-6 py-3 text-button font-medium text-brand transition-colors hover:bg-secondary-action-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:bg-secondary-action-pressed"
        onClick={() => setFeedback(declineCopy)}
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
