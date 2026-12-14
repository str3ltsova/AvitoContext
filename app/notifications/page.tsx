import { NotificationsScreen } from "@/components/deal-notifications";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { getChatRole } from "@/lib/chat";

type NotificationsPageProps = { searchParams: Promise<{ role?: string | string[]; account?: string | string[]; layout?: string | string[] }> };

export default async function NotificationsPage({ searchParams }: NotificationsPageProps) {
  const params = await searchParams;
  const role = getChatRole(params.role);
  const accountMode = params.account === "1";
  return <ScreenPreview responsive={params.layout === "responsive"}>
    <PhoneFrame>
      <StatusBar />
      <NotificationsScreen accountMode={accountMode} role={role} />
      <HomeIndicator />
    </PhoneFrame>
  </ScreenPreview>;
}
