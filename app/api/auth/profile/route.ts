import { NextRequest, NextResponse } from "next/server";
import { getRequestSupabase } from "@/lib/supabase/request";

export async function GET(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) {
    return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 });
  }

  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) {
    return NextResponse.json({ error: "Сессия истекла. Войдите снова." }, { status: 401 });
  }

  const { data: profile, error } = await auth.client
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (error || !profile) {
    return NextResponse.json({ error: "Профиль не найден." }, { status: 403 });
  }
  if (profile.role !== "tenant" && profile.role !== "landlord") {
    return NextResponse.json({ error: "Для аккаунта ещё не назначена роль участника сделки." }, { status: 403 });
  }

  return NextResponse.json({ role: profile.role });
}
