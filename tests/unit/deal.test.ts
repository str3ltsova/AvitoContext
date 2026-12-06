import { describe, expect, it } from "vitest";
import { deal, getStage } from "@/lib/deal";

describe("сделка", () => {
  it("содержит четыре функции в правильном порядке", () => {
    expect(deal.stages.map((stage) => stage.title)).toEqual([
      "Договор и документы",
      "Переезд",
      "Приёмка и заселение",
      "Паспорт дома",
    ]);
  });

  it("находит функцию по id", () => {
    expect(getStage("contract")?.title).toBe("Договор и документы");
    expect(getStage("house")?.title).toBe("Паспорт дома");
  });

  it("возвращает undefined для неизвестной функции", () => {
    expect(getStage("unknown")).toBeUndefined();
  });

  it("не содержит персональных данных в учебных данных", () => {
    const serialized = JSON.stringify(deal);
    expect(serialized).not.toMatch(/@|\+7|\d{3}-\d{2}-\d{2}/);
  });
});
