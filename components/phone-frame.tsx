/** Контент занимает ширину и высоту приложения; на широких экранах это уже не рамка смартфона. */
export function PhoneFrame({ children, motion }: { children: React.ReactNode; motion?: "forward" | "back" }) {
  const enterClass = motion === "forward"
    ? "screen-enter-forward"
    : motion === "back"
      ? "screen-enter-back"
      : "";

  return (
    <div className={`relative flex h-full w-full min-w-0 flex-col overflow-hidden bg-canvas ${enterClass}`} data-screen-transition>
      {children}
    </div>
  );
}

/** Строка системного статуса (время и значки) — 44 px. */
export function StatusBar() {
  return (
    <div className="flex h-11 flex-none items-center justify-between px-gutter @md:hidden">
      <p className="text-body font-medium">14:21</p>
      <img
        alt=""
        aria-hidden="true"
        className="h-[18px] w-[67px]"
        height={18}
        src="/assets/status-icons.svg"
        width={67}
      />
    </div>
  );
}

export function HomeIndicator() {
  return (
    <div className="relative h-[22px] flex-none bg-canvas @md:hidden">
      <span
        aria-hidden="true"
        className="absolute bottom-2 left-1/2 h-[5px] w-[131px] -translate-x-1/2 rounded-pill bg-ink opacity-90"
      />
    </div>
  );
}
