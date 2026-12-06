export type DealStageStatus = "done" | "current" | "upcoming";

export type DealStage = {
  id: string;
  title: string;
  summary: string;
  status: DealStageStatus;
  due: string;
};

export type Deal = {
  id: string;
  apartment: string;
  district: string;
  rentLabel: string;
  moveIn: string;
  tenant: string;
  landlord: string;
  nextStep: string;
  stages: DealStage[];
};

// Учебные обезличенные данные: без телефонов, email и точного адреса.
export const deal: Deal = {
  id: "deal-spb-001",
  apartment: "Однокомнатная квартира",
  district: "Санкт-Петербург · Петроградский район · 38 м²",
  rentLabel: "45 000 ₽ в месяц",
  moveIn: "20 ноября",
  tenant: "Арендатор",
  landlord: "Собственник",
  nextStep: "Проверить данные и условия договора",
  stages: [
    {
      id: "contract",
      title: "Договор и документы",
      summary:
        "Проверим данные участников, согласуем условия и подпишем договор.",
      status: "current",
      due: "20 ноября, 18:00",
    },
    {
      id: "move",
      title: "Переезд",
      summary:
        "Составим план под вашу дату заезда и подготовимся к встрече.",
      status: "upcoming",
      due: "25 ноября, 12:00",
    },
    {
      id: "acceptance",
      title: "Приёмка и заселение",
      summary: "Сверим квартиру с описью, оформим акт и подтвердим ключи.",
      status: "upcoming",
      due: "1 декабря, 10:00",
    },
    {
      id: "house",
      title: "Паспорт дома",
      summary:
        "Подскажем необходимые контактные данные при проблемах и аварийных случаях.",
      status: "upcoming",
      due: "После заселения",
    },
  ],
};

export function getStage(id: string): DealStage | undefined {
  return deal.stages.find((stage) => stage.id === id);
}
