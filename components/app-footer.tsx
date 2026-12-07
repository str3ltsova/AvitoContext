import Link from "next/link";
import type { ChatRole } from "@/lib/chat";

type AppFooterProps = {
  role: ChatRole;
  active: "deals" | "chats";
  accountMode?: boolean;
};

export function AppFooter({ role, active, accountMode = false }: AppFooterProps) {
  const accountQuery = accountMode ? "&account=1" : "";
  const dealHref = `/deal?state=success&role=${role}${accountMode ? "&mode=database&account=1" : ""}`;
  const chatsHref = `/chats?role=${role}${accountQuery}`;
  const labelClassName = "text-[12px] leading-4";

  return (
    <nav aria-label="Разделы сервиса" className="grid h-[92px] grid-cols-4 items-start border-t border-line px-2 pt-2">
      <Link
        aria-current={active === "deals" ? "page" : undefined}
        className={`flex flex-col items-center gap-2 transition-colors ${active === "deals" ? "text-brand" : "text-secondary"}`}
        href={dealHref}
      >
        <span className={`flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2 ${active === "deals" ? "bg-secondary-action" : ""}`}>
          <span aria-hidden="true" className={`footer-home-icon size-7 ${active === "deals" ? "bg-brand" : "bg-secondary"}`} />
        </span>
        <span className={labelClassName}>Сделки</span>
      </Link>
      <button aria-disabled="true" className="flex flex-col items-center gap-2 text-secondary" disabled type="button">
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2">
          <img alt="" aria-hidden="true" className="block" src="/assets/footer-documents.svg" />
        </span>
        <span className={labelClassName}>Документы</span>
      </button>
      <button aria-disabled="true" className="flex flex-col items-center gap-2 text-secondary" disabled type="button">
        <span className="flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2">
          <img alt="" aria-hidden="true" className="block" src="/assets/footer-plan.svg" />
        </span>
        <span className={labelClassName}>План</span>
      </button>
      <Link
        aria-current={active === "chats" ? "page" : undefined}
        className={`group flex flex-col items-center gap-2 transition-colors ${active === "chats" ? "text-brand" : "text-secondary"}`}
        href={chatsHref}
      >
        <span className={`flex h-11 w-[60px] items-center justify-center rounded-sheet px-4 py-2 transition-colors ${active === "chats" ? "bg-secondary-action" : "group-active:bg-secondary-action"}`}>
          <span aria-hidden="true" className={`footer-chat-icon size-7 ${active === "chats" ? "bg-brand" : "bg-secondary group-active:bg-brand"}`} />
        </span>
        <span className={labelClassName}>Чат</span>
      </Link>
    </nav>
  );
}
