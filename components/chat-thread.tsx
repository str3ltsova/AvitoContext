"use client";

import { useEffect, useRef } from "react";

/**
 * Прокручиваемая область сообщений. Всегда «магнитится» к низу:
 * при открытии показывает конец переписки, а когда появляется новое сообщение —
 * плавно докручивает вниз (если человек сам не ушёл вверх читать историю).
 */
export function ChatThread({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  const scrollRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const scroller = scrollRef.current;
    const content = contentRef.current;
    if (!scroller || !content) return;

    let pinned = true;
    let first = true;

    const toBottom = (smooth: boolean) => {
      scroller.scrollTo({
        top: scroller.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      });
    };

    const onScroll = () => {
      const distance = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      pinned = distance < 80;
    };

    const observer = new ResizeObserver(() => {
      if (pinned) toBottom(!first);
      first = false;
    });

    toBottom(false);
    scroller.addEventListener("scroll", onScroll, { passive: true });
    observer.observe(content);

    return () => {
      scroller.removeEventListener("scroll", onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <main
      aria-label={label}
      className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto pb-2 pt-2"
      ref={scrollRef}
    >
      <div className="mx-auto mt-auto w-full max-w-5xl" ref={contentRef}>{children}</div>
    </main>
  );
}
