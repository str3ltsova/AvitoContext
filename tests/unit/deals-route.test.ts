import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/deals/route";
import { getRequestSupabase } from "@/lib/supabase/request";

vi.mock("@/lib/supabase/request");

describe("POST /api/deals", () => {
  it("отклоняет JSON null с HTTP 400 до записи объявления", async () => {
    const from = vi.fn().mockReturnValue({
      select: () => ({ eq: () => ({ maybeSingle: async () => ({
        data: { id: "landlord", role: "landlord" },
      }) }) }),
    });
    vi.mocked(getRequestSupabase).mockReturnValue({
      token: "test-token",
      client: {
        auth: { getUser: async () => ({ data: { user: { id: "landlord" } } }) },
        from,
      },
    } as unknown as NonNullable<ReturnType<typeof getRequestSupabase>>);

    const response = await POST(new NextRequest("http://localhost/api/deals", {
      method: "POST",
      body: "null",
      headers: { "content-type": "application/json" },
    }));

    if (!response) throw new Error("Обработчик не вернул ответ");

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Проверьте формат отправленных данных." });
    expect(from.mock.calls).toEqual([["profiles"]]);
  });
});
