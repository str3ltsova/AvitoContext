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
      title: "Приемка и заселение",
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

export function formatMoveInDate(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", timeZone: "UTC" }).format(date);
}

export function canOpenHandover(value?: string | null, now = new Date()) {
  if (!value || !formatMoveInDate(value)) return false;
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Europe/Moscow", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const today = ["year", "month", "day"].map((unit) => parts.find((part) => part.type === unit)?.value).join("-");
  return today >= value;
}
