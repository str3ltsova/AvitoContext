import Link from "next/link";
import { chatRoles, roleLabels, type ChatRole } from "@/lib/chat";
import type { ScreenState } from "@/lib/screen-state";

/** Постоянный переключатель стороны для всех экранов прототипа. */
export function RoleSwitcher({
  role,
  state,
  pathname,
}: {
  role: ChatRole;
  state: ScreenState;
  pathname: string;
}) {
  return (
    <nav
      aria-label="Чья это сторона переписки"
      className="sticky top-0 z-30 flex flex-none flex-col items-center gap-2 bg-surface px-4 py-3 md:pb-4 md:pt-4"
    >
      <p className="text-caption text-secondary">Что видит</p>
      <div className="flex gap-1 rounded-pill bg-canvas p-1 shadow-card">
        {chatRoles.map((item) => {
          const active = item === role;
          return (
            <Link
              aria-current={active ? "page" : undefined}
              className={`rounded-pill px-5 py-2 text-button-small font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                active ? "bg-primary text-on-primary" : "text-ink hover:bg-surface"
              }`}
              href={`${pathname}?state=${state}&role=${item}`}
              key={item}
              replace
              scroll={false}
            >
              {roleLabels[item]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
