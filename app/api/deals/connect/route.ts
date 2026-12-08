import { NextRequest, NextResponse } from "next/server";
import { getRequestSupabase } from "@/lib/supabase/request";

export async function POST(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 });

  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) return NextResponse.json({ error: "Сессия истекла. Войдите снова." }, { status: 401 });

  const { data: profile, error: profileError } = await auth.client
    .from("profiles")
    .select("id, role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || !profile) return NextResponse.json({ error: "Профиль не найден." }, { status: 403 });
  if (profile.role !== "tenant") return NextResponse.json({ error: "Подключить сервис может арендатор." }, { status: 403 });

  const { data, error } = await auth.client.rpc("kt3_connect_landlord_listing");
  if (error) {
    const errorMessage = error.code === "PGRST202"
      ? "API Supabase ещё не обновило список функций. Попробуйте ещё раз через минуту."
      : error.code === "42883"
        ? "В базе не хватает функции для выбора арендодателя. Нужно применить миграцию подключения."
      : /[А-Яа-яЁё]/.test(error.message)
        ? error.message
        : "Не удалось подключить сервис. Попробуйте ещё раз.";
    return NextResponse.json({ error: errorMessage }, { status: 409 });
  }
  const connection = Array.isArray(data) ? data[0] : data;
  if (!connection) return NextResponse.json({ error: "Не удалось подключить сервис." }, { status: 409 });
  return NextResponse.json({ id: connection.deal_id, service_status: connection.connection_status }, { status: 201 });
}
