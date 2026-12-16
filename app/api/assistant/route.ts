import type { NextRequest } from "next/server";
import { askRental, validateQuestion } from "@/lib/rental-assistant";
import { getRequestSupabase } from "@/lib/supabase/request";

const limits = new Map<string, { until: number; count: number }>();

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const error = validateQuestion(body?.question);
  if (error) return Response.json({ error }, { status: 400 });
  const auth = getRequestSupabase(request);
  const user = auth && (await auth.client.auth.getUser(auth.token)).data.user;
  if (!user) return Response.json({ error: "Войдите в аккаунт, чтобы задать вопрос" }, { status: 401 });

  const now = Date.now();
  for (const [id, limit] of limits) if (limit.until <= now) limits.delete(id);
  const limit = limits.get(user.id) ?? { until: now + 60000, count: 0 };
  limits.set(user.id, limit);
  if (++limit.count > 6) return Response.json({ error: "Повторите через минуту" }, { status: 429 });

  const result = await askRental(body.question.trim(), request.signal);
  return Response.json(result, { status: result.status });
}
