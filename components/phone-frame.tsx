/** Макетная область смартфона всегда имеет размер 402 × 874 до масштабирования превью. */
export function PhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex h-[874px] w-[402px] flex-none flex-col overflow-hidden bg-canvas md:rounded-large md:shadow-card">
      {children}
    </div>
  );
}

/** Строка системного статуса (время и значки) — 44 px. */
export function StatusBar() {
  return (
    <div className="flex h-11 flex-none items-center justify-between px-gutter">
      <p className="text-body font-semibold">21:35</p>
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
    <div className="relative h-[22px] flex-none bg-canvas">
      <span
        aria-hidden="true"
        className="absolute bottom-2 left-1/2 h-[5px] w-[131px] -translate-x-1/2 rounded-pill bg-ink opacity-90"
      />
    </div>
  );
}
