import Link from "next/link";
import { AppFooter } from "@/components/app-footer";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { counterparts, getChatRole } from "@/lib/chat";

type ChatsPageProps = {
  searchParams: Promise<{
    role?: string | string[];
    state?: string | string[];
    layout?: string | string[];
    account?: string | string[];
  }>;
};

export default async function ChatsPage({ searchParams }: ChatsPageProps) {
  const { role: queryRole, layout, account } = await searchParams;
  const role = getChatRole(queryRole);
  const counterpart = counterparts[role];
  const accountMode = account === "1";
  const demoChats = role === "landlord" ? [
    { name: "Елена Кузнецова", initials: "ЕК", preview: "Здравствуйте! Квартира ещё свободна?", time: "13:48" },
    { name: "Алексей Волков", initials: "АВ", preview: "Спасибо, я уточню дату переезда", time: "Вчера" },
  ] : [];

  return (
    <ScreenPreview
      responsive={layout === "responsive"}
    >
      <PhoneFrame>
        <StatusBar />
        <header className="flex-none border-b border-line px-gutter pb-4 pt-3 @md:px-8 @md:pb-6 @md:pt-6">
          <h1 className="text-heading-large font-medium">Все чаты</h1>
          <p className="mt-1 text-body text-secondary">Переписки по вашей аренде</p>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <Link
            aria-label={`Открыть чат с ${counterpart.name}`}
            className="flex items-center gap-3 border-b border-line px-gutter py-4 transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-2 @md:px-8 @md:py-5"
            href={`/chat?state=success&role=${role}${accountMode ? "&account=1" : ""}`}
          >
            {counterpart.avatar ? (
              <img
                alt=""
                aria-hidden="true"
                className="size-12 flex-none rounded-pill object-cover"
                height={48}
                src={counterpart.avatar}
                width={48}
              />
            ) : (
              <span
                aria-hidden="true"
                className="flex size-12 flex-none items-center justify-center rounded-pill bg-secondary-action text-button font-medium text-brand"
              >
                {counterpart.initials}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-3">
                <span className="truncate text-button font-medium">{counterpart.name}</span>
                <span className="flex-none text-caption text-secondary">14:21</span>
              </span>
              <span className="mt-1 block truncate text-body text-secondary">
                Договорились. Жду вас 20 ноября в 10:00
              </span>
            </span>
          </Link>
          {demoChats.map((chat) => (
            <div aria-disabled="true" className="flex cursor-default items-center gap-3 border-b border-line px-gutter py-4 @md:px-8 @md:py-5" key={chat.name}>
              <span aria-hidden="true" className="flex size-12 flex-none items-center justify-center rounded-pill bg-secondary-action text-button font-medium text-brand">
                {chat.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-3">
                  <span className="truncate text-button font-medium">{chat.name}</span>
                  <span className="flex-none text-caption text-secondary">{chat.time}</span>
                </span>
                <span className="mt-1 block truncate text-body text-secondary">{chat.preview}</span>
              </span>
            </div>
          ))}
        </main>
        <footer className="flex-none bg-canvas">
          <AppFooter active="chats" accountMode={accountMode} role={role} />
          <HomeIndicator />
        </footer>
      </PhoneFrame>
    </ScreenPreview>
  );
}
