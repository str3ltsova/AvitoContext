import { NextRequest, NextResponse } from "next/server";
import { databaseErrorMessage } from "@/lib/supabase/api-response";
import { getRequestSupabase } from "@/lib/supabase/request";

export async function POST(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 });

  const { data, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !data.user) return NextResponse.json({ error: "Сессия истекла. Войдите снова." }, { status: 401 });

  const { data: profile, error: profileError } = await auth.client
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Профиль не найден." }, { status: 403 });
  if (profile.role !== "tenant" && profile.role !== "landlord") {
    return NextResponse.json({ error: "Перезапустить сценарий может только участник сделки." }, { status: 403 });
  }

  const { error: notificationError } = await auth.client.rpc("kt3_clear_demo_notifications");
  if (notificationError) {
    return NextResponse.json({ error: "Не удалось очистить уведомления сценария. Примените миграцию очистки и попробуйте снова." }, { status: 409 });
  }

  const { data: resetCount, error } = await auth.client.rpc("kt3_reset_demo_scenario");
  if (error) {
    const message = error.code === "PGRST202" || error.code === "42883"
      ? "Сброс сценария еще не подключен к базе. Примените миграцию сброса и попробуйте снова."
      : databaseErrorMessage(error.message);
    return NextResponse.json({ error: message }, { status: 409 });
  }
  return NextResponse.json({ reset: true, dealsReset: resetCount ?? 0 });
}
