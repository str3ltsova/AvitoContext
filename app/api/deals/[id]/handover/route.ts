import { NextRequest, NextResponse } from "next/server";
import { getRequestSupabase } from "@/lib/supabase/request";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = getRequestSupabase(request);
  if (!auth) return NextResponse.json({ error: "Войдите в аккаунт Анны." }, { status: 401 });
  const { id } = await params;
  if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
    return NextResponse.json({ error: "Сделка не найдена." }, { status: 404 });
  }

  const { error } = await auth.client.rpc("kt3_start_demo_handover", { target_deal: id });
  if (error) {
    const message = error.code === "P0001" ? error.message : "Не удалось запустить приемку. Попробуйте еще раз.";
    return NextResponse.json({ error: message }, { status: error.code === "P0001" ? 409 : 500 });
  }
  return NextResponse.json({ ok: true });
}
