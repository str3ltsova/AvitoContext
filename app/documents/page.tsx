import { RentalTab, type RentalTabParams } from "@/components/rental-tab";
import { LandlordDocumentsWorkspace } from "@/components/landlord-documents-workspace";
import { TenantDocumentsWorkspace } from "@/components/tenant-documents-workspace";
import { getChatRole } from "@/lib/chat";

export default async function DocumentsPage({ searchParams }: { searchParams: RentalTabParams }) {
  const params = await searchParams;
  const role = getChatRole(params.role);
  return <RentalTab active="documents" searchParams={Promise.resolve(params)} title="Документы">
    {role === "landlord" ? <LandlordDocumentsWorkspace accountMode={params.account === "1"} /> : <TenantDocumentsWorkspace accountMode={params.account === "1"} />}
  </RentalTab>;
}
