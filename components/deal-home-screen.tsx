import Link from "next/link";
import { AppFooter } from "@/components/app-footer";
import { DealProfileMenu } from "@/components/deal-profile-menu";
import { DealStageStatus } from "@/components/deal-stage-status";
import { DealHomeApartments } from "@/components/deal-home-apartments";
import { DealNotifications } from "@/components/deal-notifications";
import { DealOpenAction } from "@/components/deal-open-action";
import { DealHomeNextStep } from "@/components/deal-home-next-step";
import { HomeIndicator, StatusBar } from "@/components/phone-frame";
import type { ChatRole } from "@/lib/chat";

export function DealHomeScreen({ role, accountMode }: { role: ChatRole; accountMode: boolean }) {
  const isLandlord = role === "landlord";
  const accountQuery = accountMode ? "&account=1" : "";
  const dealHref = `/contract?role=${role}&mode=database${accountQuery}`;
  const editHref = `/deal?state=success&role=${role}&mode=database${accountQuery}&edit=new`;
  const avatarSrc = isLandlord ? "/assets/avatar-tenant.png" : "/assets/avatar-anna.jpg";
  const name = isLandlord ? "Игорь Петров" : "Анна Смирнова";

  return (
    <div className="relative flex h-full min-h-0 flex-col overflow-hidden bg-canvas">
      <section aria-label="Квартира и статус сделки" className="relative z-0 h-[337px] flex-none">
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[385px] overflow-hidden">
          <img alt="" className="size-full object-cover object-top" height={385} src="/assets/deal-home-apartment.png" width={402} />
        </div>

        <div className="relative z-10">
          <StatusBar />
          <header className="flex h-[60px] items-center justify-between px-gutter">
            <DealProfileMenu accountMode={accountMode} avatarSrc={avatarSrc} avatarSize={32} initials={isLandlord ? "ИП" : "АС"} name={name} role={role} />
            <DealNotifications accountMode={accountMode} role={role} />
          </header>
        </div>

        <div className="absolute left-gutter right-gutter top-[190px] text-canvas">
          <p className="text-caption">Санкт-Петербург</p>
          <h1 className="deal-home-address mt-1">Лесная улица 8, кв. 24</h1>
        </div>

        <div className="deal-home-status absolute bottom-[18px] left-gutter right-gutter z-20 rounded-control border px-4 py-3 text-canvas">
          <p className="text-caption">Стадия сделки</p>
          <p className="deal-home-status-title mt-1 flex items-center gap-2">
            <DealStageStatus accountMode={accountMode} role={role} />
          </p>
        </div>
      </section>

      <main className="no-scrollbar relative z-10 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto rounded-t-large bg-canvas px-gutter pb-5 pt-[18px]">
        <DealOpenAction accountMode={accountMode} href={dealHref} role={role} />

        <DealHomeNextStep accountMode={accountMode} role={role} />

        {isLandlord && <DealHomeApartments accountMode={accountMode} editHref={editHref} />}

        {!isLandlord && (
          <div className="grid grid-cols-2 gap-2">
            <FeatureLink href={`/documents?role=${role}${accountQuery}`} icon="document" title="Документы" subtitle="Договор и файлы" />
            <FeatureLink href={`/plan?role=${role}${accountQuery}`} icon="calendar" title="План переезда" subtitle="Даты и ключи" />
          </div>
        )}
      </main>

      <footer className="relative z-10 flex-none bg-canvas">
        <AppFooter active="deals" accountMode={accountMode} role={role} />
        <HomeIndicator />
      </footer>
    </div>
  );
}

function FeatureLink({ href, icon, title, subtitle }: { href: string; icon: "document" | "calendar"; title: string; subtitle: string }) {
  return (
    <Link className="flex min-h-[120px] flex-col rounded-sheet border border-line p-4 transition-colors hover:bg-surface" href={href} prefetch>
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control bg-[#F7F7F8]">
        <span className="size-6 bg-ink mask-contain mask-center mask-no-repeat" style={{ maskImage: `url(/assets/footer-${icon === "document" ? "documents" : "plan"}.svg)` }} />
      </span>
      <span className="deal-home-feature-title mt-2">{title}</span>
      <span className="deal-home-feature-subtitle">{subtitle}</span>
    </Link>
  );
}
