"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import type { ChatRole } from "@/lib/chat";
import { ConnectScreenSkeleton } from "@/components/connect-screen-skeleton";

const declineCopy = "Учебный макет: сообщение не отправляется.";

export function ChatActions({ role, accountMode = false }: { role: ChatRole; accountMode?: boolean }) {
  const [feedback, setFeedback] = useState("");
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const href = `/connect?state=empty&role=${role}${accountMode ? "&account=1" : ""}&motion=forward`;
  const screen = pending ? document.querySelector<HTMLElement>("[data-screen-transition]") : null;

  useEffect(() => {
    if (process.env.NODE_ENV === "development") router.prefetch(href, { kind: PrefetchKind.FULL });
  }, [href, router]);

  return (
    <div className="flex flex-col gap-1 @md:max-w-xl">
      <Link
        aria-disabled={pending || undefined}
        className="flex min-h-13 w-full cursor-pointer items-center justify-center rounded-button bg-primary px-6 py-4 text-button font-medium text-on-primary transition-colors hover:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:bg-primary-pressed"
        href={href}
        onNavigate={(event) => {
          event.preventDefault();
          if (!pending) startTransition(() => router.push(href));
        }}
        prefetch
      >
        Подключить Авито Контекст
      </Link>
      {screen && createPortal(
        <div className="absolute inset-0 z-[100] bg-canvas"><ConnectScreenSkeleton /></div>,
        screen,
      )}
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
