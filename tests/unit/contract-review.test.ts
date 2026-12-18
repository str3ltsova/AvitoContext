import { describe, expect, it } from "vitest";
import { findContractMismatches, rentalConditions, repairClause } from "@/lib/contract-review";

describe("сверка условий договора", () => {
  it("возвращает расхождение с пунктом и готовыми комментариями", () => {
    const [mismatch] = findContractMismatches(rentalConditions);
    expect(mismatch.clause).toBe(repairClause);
    expect(mismatch.suggestions.length).toBeGreaterThan(0);
  });

  it("не предлагает правки для совпадающих или исправленных условий", () => {
    expect(findContractMismatches([{ ...rentalConditions[0], inContract: "  ПЛАТИТ СОБСТВЕННИК  " }])).toEqual([]);
    expect(findContractMismatches(rentalConditions, true)).toEqual([]);
  });
});
