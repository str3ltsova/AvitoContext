const common = {
  "aria-hidden": true,
  className: "size-6 flex-none",
  fill: "none",
  height: 24,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.8,
  viewBox: "0 0 24 24",
  width: 24,
} as const;

export function DocIcon() {
  return (
    <svg {...common} className="size-6 flex-none text-accent-green" stroke="currentColor">
      <path d="M6 3.5h8l4 4v13H6z" />
      <path d="M14 3.5v4h4M9 12h6M9 15.5h6" />
    </svg>
  );
}

export function MoveIcon() {
  return (
    <svg {...common} className="size-6 flex-none text-accent-red" stroke="currentColor">
      <path d="M2.5 6.5h11v9h-11zM13.5 9.5h4l3 3.5v2.5h-7" />
      <circle cx="7" cy="17.5" r="1.7" />
      <circle cx="17" cy="17.5" r="1.7" />
    </svg>
  );
}

export function KeyIcon() {
  return (
    <svg {...common} className="size-6 flex-none text-accent-purple" stroke="currentColor">
      <circle cx="8" cy="9" r="3.5" />
      <path d="M10.5 11.5 20 21M15.5 16.5l2.5-2.5M18 19l2-2" />
    </svg>
  );
}

export function HomeIcon() {
  return (
    <svg {...common} className="size-6 flex-none text-brand" stroke="currentColor">
      <path d="M4 11 12 4l8 7v9H4zM10 20v-6h4v6" />
    </svg>
  );
}
