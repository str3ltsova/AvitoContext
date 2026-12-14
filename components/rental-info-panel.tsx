import type { ReactNode } from "react";

export function RentalInfoPanel({ icon, title, description, children, tintIcon = false }: {
  icon: string;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
  tintIcon?: boolean;
}) {
  return (
    <section className="mx-auto flex min-h-[260px] w-full max-w-7xl flex-col items-center justify-center px-6 text-center @md:min-h-[320px] @lg:min-h-0 @lg:rounded-sheet @lg:bg-surface @lg:px-10 @lg:py-12">
      {tintIcon ? (
        <span aria-hidden="true" className="size-[52px] bg-brand mask-contain mask-center mask-no-repeat" style={{ maskImage: `url(${icon})` }} />
      ) : (
        <img alt="" className="size-[52px]" height={52} src={icon} width={52} />
      )}
      <h2 className="mt-2 max-w-[253px] text-heading-large font-medium">{title}</h2>
      <p className="mt-2 max-w-[297px] text-caption text-secondary">{description}</p>
      {children}
    </section>
  );
}
