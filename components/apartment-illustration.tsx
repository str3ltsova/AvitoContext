export function ApartmentIllustration() {
  return (
    <svg
      aria-label="Иллюстрация комнаты в квартире"
      className="h-full w-full"
      role="img"
      viewBox="0 0 160 120"
    >
      <rect fill="var(--color-secondary-action)" height="120" rx="12" width="160" />
      <rect fill="var(--color-canvas)" height="76" rx="4" width="68" x="16" y="16" />
      <rect fill="var(--color-brand)" height="62" rx="2" width="56" x="22" y="22" />
      <path d="M50 22v62M22 53h56" stroke="var(--color-canvas)" strokeWidth="3" />
      <rect fill="var(--color-disabled-bg)" height="8" rx="4" width="68" x="16" y="94" />
      <rect fill="var(--color-accent-green)" height="36" rx="7" width="11" x="129" y="68" />
      <circle cx="134" cy="61" fill="var(--color-success)" r="18" />
      <circle cx="124" cy="70" fill="var(--color-accent-green)" r="8" />
      <rect fill="var(--color-primary)" height="22" rx="7" width="34" x="89" y="86" />
      <rect fill="var(--color-secondary-action-pressed)" height="7" rx="3" width="42" x="85" y="104" />
    </svg>
  );
}
