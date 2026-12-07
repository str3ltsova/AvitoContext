import Link from "next/link";

const navigation = [
  { href: "/deal?state=success", label: "Сделки", short: "Дом" },
  { href: "/chat?state=success", label: "Чат", short: "Чат" },
  { href: "/connect?state=empty", label: "О сервисе", short: "Сервис" },
];

export function AppNavigation({
  active,
  hideOnMobile = false,
  showBottom = true,
}: {
  active: string;
  hideOnMobile?: boolean;
  showBottom?: boolean;
}) {
  return (
    <>
      <header className={`mx-auto w-full max-w-7xl items-center justify-between px-4 py-4 md:px-8 ${hideOnMobile ? "hidden md:flex" : "flex"}`}>
        <Link className="flex items-center gap-3 font-semibold" href="/deal?state=success">
          <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-pill bg-primary text-button text-on-primary">
            а
          </span>
          <span>Авито Контекст</span>
        </Link>
        <nav aria-label="Разделы сервиса" className="hidden items-center gap-2 md:flex">
          {navigation.map((item) => (
            <Link
              aria-current={active === item.label ? "page" : undefined}
              className={`rounded-pill px-4 py-2 text-button font-medium transition-colors hover:bg-surface ${active === item.label ? "bg-secondary-action text-brand" : "text-secondary"}`}
              href={item.href}
              key={item.label}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      {showBottom && <nav
        aria-label="Разделы сервиса"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-canvas px-3 pb-3 pt-2 md:hidden"
      >
        <div className="mx-auto grid max-w-sm grid-cols-3 gap-2">
          {navigation.map((item) => (
            <Link
              aria-current={active === item.label ? "page" : undefined}
              className={`flex flex-col items-center gap-1 rounded-card px-2 py-2 text-button font-medium ${active === item.label ? "bg-secondary-action text-brand" : "text-secondary"}`}
              href={item.href}
              key={item.label}
            >
              <span aria-hidden="true" className="text-button">{item.short === "Дом" ? "⌂" : item.short === "Чат" ? "▤" : "✓"}</span>
              {item.label}
            </Link>
          ))}
        </div>
      </nav>}
    </>
  );
}
