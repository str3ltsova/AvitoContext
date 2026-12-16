import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/deals/[id]/route";
import { getRequestSupabase } from "@/lib/supabase/request";

vi.mock("@/lib/supabase/request");

describe("PATCH /api/deals/[id]", () => {
  it.each(["null", "[]"])("отклоняет некорректное JSON-тело %s с HTTP 400", async (body) => {
    const from = vi.fn();
    vi.mocked(getRequestSupabase).mockReturnValue({
      token: "test-token",
      client: {
        auth: {
          getUser: async () => ({ data: { user: { id: "tenant" } }, error: null }),
        },
        from,
      },
    } as unknown as NonNullable<ReturnType<typeof getRequestSupabase>>);

    const response = await PATCH(
      new NextRequest("http://localhost/api/deals/deal-1", {
        method: "PATCH",
        body,
        headers: { "content-type": "application/json" },
      }),
      { params: Promise.resolve({ id: "deal-1" }) },
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Проверьте формат отправленных данных.",
    });
    expect(from).not.toHaveBeenCalled();
  });
});
