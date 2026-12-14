"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import { useEffect } from "react";
import { fetchAccountApi } from "@/lib/account-api";
import type { ChatRole } from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type Tab = "deals" | "documents" | "plan" | "chats";

type AppFooterProps = {
  role: ChatRole;
  active: Tab;
  accountMode?: boolean;
  responsive?: boolean;
};

async function warmDeals() {
  try {
    const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
    if (!session) return;
    await fetchAccountApi("/api/deals", {
      headers: { Authorization: `Bearer ${session.access_token}` },
      cache: "no-store",
    });
  } catch { /* The destination handles loading errors. */ }
}

export function AppFooter({ role, active, accountMode = false, responsive = false }: AppFooterProps) {
  const router = useRouter();
  const accountQuery = accountMode ? "&account=1" : "";
  const layoutQuery = responsive ? "&layout=responsive" : "";
  const query = `role=${role}${accountQuery}${layoutQuery}`;
  const tabs: { id: Tab; text: string; href: string; icon: string }[] = [
    { id: "deals", text: "Сделки", href: `/deal?state=success&${query}${accountMode ? "&mode=database" : ""}`, icon: "/assets/footer-home.svg" },
    { id: "documents", text: "Документы", href: `/documents?${query}`, icon: "/assets/footer-documents.svg" },
    { id: "plan", text: "План", href: `/plan?${query}`, icon: "/assets/footer-plan.svg" },
    { id: "chats", text: "Чат", href: `/chats?${query}`, icon: "/assets/footer-chat.svg" },
  ];

  const inactiveHrefs = tabs.filter(({ id }) => id !== active).map(({ href }) => href).join("\n");

  useEffect(() => {
    // Viewport prefetching for Link is disabled by Next.js in development.
    const timer = window.setTimeout(() => {
      if (process.env.NODE_ENV === "development") {
        for (const href of inactiveHrefs.split("\n")) router.prefetch(href, { kind: PrefetchKind.FULL });
      }
      if (accountMode && active === "chats") void warmDeals();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [accountMode, active, inactiveHrefs, router]);

  function prepareTab(href: string, id: Tab) {
    if (id === active) return;
    router.prefetch(href, { kind: PrefetchKind.FULL });
    if (accountMode && id !== "chats") void warmDeals();
  }

  return (
    <nav aria-label="Разделы сервиса" className="grid h-[58px] grid-cols-4 items-start border-t border-line px-2 pt-2">
      {tabs.map(({ id, text, href, icon }) => {
        const selected = id === active;
        return (
          <Link
            key={id}
            aria-current={selected ? "page" : undefined}
            className={`group flex flex-col items-center gap-1 rounded-control transition-colors focus-visible:outline-2 focus-visible:outline-brand ${selected ? "text-brand" : "text-secondary"}`}
            href={href}
            onFocus={() => prepareTab(href, id)}
            onPointerEnter={() => prepareTab(href, id)}
            onPointerDown={(event) => {
              if (event.pointerType === "touch") prepareTab(href, id);
            }}
            prefetch={!selected}
          >
            <span className="flex size-6 items-center justify-center transition-colors group-active:bg-secondary-action">
              <span aria-hidden="true" className="size-6 bg-current mask-contain mask-center mask-no-repeat" style={{ maskImage: `url(${icon})` }} />
            </span>
            <span className="text-[12px] leading-4">{text}</span>
          </Link>
        );
      })}
    </nav>
  );
}
