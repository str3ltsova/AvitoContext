import { AssistantNavigation } from "@/components/rental-assistant";
import { ContractFlow } from "@/components/contract-flow";
import type { ContractView } from "@/components/contract-flow";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { ScreenPreview } from "@/components/screen-preview";
import { getChatRole } from "@/lib/chat";

type ContractPageProps = {
  searchParams: Promise<{ role?: string | string[]; layout?: string | string[]; account?: string | string[]; mode?: string | string[]; deal?: string | string[]; step?: string | string[]; page?: string | string[]; document?: string | string[]; readonly?: string | string[] }>;
};

export default async function ContractPage({ searchParams }: ContractPageProps) {
  const { role, layout, account, mode, deal, step, page, document, readonly: readonlyParam } = await searchParams;
  const stepValue = Array.isArray(step) ? step[0] : step;
  const roleValue = getChatRole(role);
  const firstView: ContractView = roleValue === "landlord" ? "prepare-documents" : "terms";
  const validSteps: ContractView[] = roleValue === "landlord"
    ? ["prepare-documents", "generating", "document", "goskey", "goskey-waiting", "goskey-complete", "payment"]
    : ["terms", "full-terms", "suggest-changes", "document", "goskey", "goskey-waiting", "goskey-complete", "payment"];
  const initialView: ContractView = validSteps.includes(stepValue as ContractView) ? stepValue as ContractView : firstView;
  const pageValue = Number(Array.isArray(page) ? page[0] : page);
  const initialPage = Number.isInteger(pageValue) && pageValue >= 1 && pageValue <= 5 ? pageValue : 1;
  const requestedDocument = Array.isArray(document) ? document[0] : document;
  const validDocumentTitles = ["Договор найма жилого помещения", "Договор найма квартиры", "Дополнительное соглашение", "Соглашение о бронировании"];
  const initialDocumentTitle = validDocumentTitles.includes(requestedDocument ?? "") ? requestedDocument : "Договор найма жилого помещения";
  const readOnly = readonlyParam === "1";
  const params = new URLSearchParams({ role: roleValue });
  if (account === "1") params.set("account", "1");
  if (mode === "database") params.set("mode", "database");
  if (layout === "responsive") params.set("layout", "responsive");
  if (deal) params.set("deal", Array.isArray(deal) ? deal[0] : deal);

  return (
    <ScreenPreview responsive={layout === "responsive"}>
      <AssistantNavigation>
        <PhoneFrame>
          <StatusBar />
          <ContractFlow accountMode={account === "1"} backHref={readOnly ? `/documents?role=${roleValue}${account === "1" ? "&account=1" : ""}${mode === "database" ? "&mode=database" : ""}${layout === "responsive" ? "&layout=responsive" : ""}` : `/deal?state=success&${params.toString()}`} initialDocumentTitle={initialDocumentTitle} initialPage={initialPage} initialView={initialView} readOnly={readOnly} responsive={layout === "responsive"} role={roleValue} />
          <HomeIndicator />
        </PhoneFrame>
      </AssistantNavigation>
    </ScreenPreview>
  );
}
