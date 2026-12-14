import type { ReactNode } from "react";
import { AppFooter } from "@/components/app-footer";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { RentalTabContent } from "@/components/rental-tab-content";
import { ScreenPreview } from "@/components/screen-preview";
import { getChatRole } from "@/lib/chat";

export type RentalTabParams = Promise<{
  account?: string | string[];
  layout?: string | string[];
  role?: string | string[];
  state?: string | string[];
}>;

export async function RentalTab({ title, active, searchParams, children, standalone = false }: {
  title: string;
  active: "documents" | "plan";
  searchParams: RentalTabParams;
  children: ReactNode;
  standalone?: boolean;
}) {
  const { role, account, layout, state } = await searchParams;
  const accountMode = account === "1";
  const chatRole = getChatRole(role);
  const responsive = layout === "responsive";
  const dealsHref = `/deal?state=success&role=${chatRole}${accountMode ? "&mode=database&account=1" : ""}${responsive ? "&layout=responsive" : ""}`;

  return (
    <ScreenPreview responsive={responsive}>
      <PhoneFrame>
        <StatusBar />
        {!standalone && <header className="flex-none px-gutter pb-4 pt-3 @md:px-8 @md:py-6">
          <h1 className="text-heading-large font-medium">{title}</h1>
        </header>}
        <main className={`no-scrollbar flex min-h-0 flex-1 flex-col ${standalone ? "overflow-hidden [&>div]:min-h-0" : "overflow-y-auto px-gutter pb-8 pt-5 @md:px-8"}`}>
          <RentalTabContent accountMode={accountMode} active={active} dealsHref={dealsHref} previewEmpty={state === "empty"} role={chatRole}>
            {children}
          </RentalTabContent>
        </main>
        <footer className="flex-none bg-canvas">
          {!standalone && <AppFooter active={active} accountMode={accountMode} responsive={responsive} role={chatRole} />}
          <HomeIndicator />
        </footer>
      </PhoneFrame>
    </ScreenPreview>
  );
}
