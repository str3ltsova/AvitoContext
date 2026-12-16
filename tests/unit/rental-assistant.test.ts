import { afterEach, expect, it, vi } from "vitest";
import { askRental, validateQuestion } from "@/lib/rental-assistant";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("отсекает пустые, слишком длинные вопросы и контакты", () => {
  for (const q of [" ", null, "а".repeat(601), "test@example.com", "+7 999 123 45 67"])
    expect(validateQuestion(q)).toBeTruthy();
  expect(validateQuestion("Что проверить про залог?")).toBeUndefined();
});

it("при исчерпании квоты не вызывает платную модель", async () => {
  vi.stubEnv("TOKENHARBOR_API_KEY", "fixture");
  const send = vi.fn().mockResolvedValue(new Response(null, {status: 429}));
  vi.stubGlobal("fetch", send);
  expect((await askRental("Залог?")).status).toBe(429);
  expect(send).toHaveBeenCalledTimes(1);
  expect(JSON.parse(send.mock.calls[0][1].body).model).toBe("deepseek-v4.1-flash:free");
});
