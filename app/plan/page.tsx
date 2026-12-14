import { MovingPlan } from "@/components/moving-plan";
import { RentalTab, type RentalTabParams } from "@/components/rental-tab";
import { getChatRole } from "@/lib/chat";

type PlanParams = Promise<Awaited<RentalTabParams> & { view?: string | string[]; step?: string | string[] }>;

export default async function PlanPage({ searchParams }: { searchParams: PlanParams }) {
  const { role, account, view, step } = await searchParams;
  const chatRole = getChatRole(role);
  const handoverView = account === "1" && view === "handover";

  const inspectionView = handoverView && chatRole === "tenant" && step === "inspection";

  return (
    <RentalTab active="plan" standalone={handoverView && chatRole === "tenant"} searchParams={searchParams} title={inspectionView ? "Осмотр квартиры" : handoverView ? "Приемка квартиры" : "План переезда"}>
      <MovingPlan accountMode={account === "1"} handoverView={handoverView} inspectionView={inspectionView} role={chatRole} />
    </RentalTab>
  );
}
