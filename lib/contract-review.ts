export const repairClause = "Пункт 6.2. Ремонт техники";

type ComparedCondition = {
  clause: string;
  inContract: string;
  agreed: string;
  suggestions: string[];
};

// Структурированная сверка условий учебного сценария.
export const rentalConditions: ComparedCondition[] = [{
  clause: repairClause,
  inContract: "Платит арендатор",
  agreed: "Платит собственник",
  suggestions: [
    "Прошу указать, что ремонт техники при обычном износе оплачивает собственник, как мы согласовали.",
    "Давайте уточним пункт 6.2: расходы на ремонт техники при обычном износе несёт собственник.",
  ],
}];

export function findContractMismatches(conditions: ComparedCondition[], corrected = false) {
  if (corrected) return [];
  return conditions.filter(({ inContract, agreed }) => inContract.trim().toLocaleLowerCase("ru") !== agreed.trim().toLocaleLowerCase("ru"));
}
