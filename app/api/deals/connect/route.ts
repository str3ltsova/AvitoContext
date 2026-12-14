import { normalizeRussianUiText } from "@/lib/ui-text";
import { NextRequest, NextResponse } from "next/server";
import { notifyOtherParticipant } from "@/lib/deal-notifications";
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

  const { data: activeDeals, error: activeDealsError } = await auth.client
    .from("deals")
    .select("id")
    .eq("tenant_id", userData.user.id)
    .in("service_status", ["invited", "connected"])
    .limit(1);
  if (activeDealsError) return NextResponse.json({ error: "Не удалось проверить текущее приглашение." }, { status: 500 });
  const hasActiveInvitation = (activeDeals ?? []).length > 0;

  const { data, error } = await auth.client.rpc("kt3_connect_landlord_listing");
  if (error) {
    const errorMessage = error.code === "PGRST202"
      ? "API Supabase еще не обновило список функций. Попробуйте еще раз через минуту."
      : error.code === "42883"
        ? "В базе не хватает функции для выбора арендодателя. Нужно применить миграцию подключения."
      : /[А-Яа-яЁё]/.test(error.message)
        ? error.message
        : "Не удалось подключить сервис. Попробуйте еще раз.";
    return NextResponse.json({ error: normalizeRussianUiText(errorMessage) }, { status: 409 });
  }
  const connection = Array.isArray(data) ? data[0] : data;
  if (!connection) return NextResponse.json({ error: "Не удалось подключить сервис." }, { status: 409 });
  if (!hasActiveInvitation && connection.connection_status === "invited") {
    const { error: stageError } = await auth.client.from("deals")
      .update({ contract_status: "draft", current_stage: "contract" })
      .eq("id", connection.deal_id)
      .eq("tenant_id", userData.user.id)
      .eq("service_status", "invited");
    if (stageError) return NextResponse.json({ error: "Не удалось подготовить новый договор для приглашения." }, { status: 409 });
  }
  const { data: deal } = await auth.client.from("deals").select("id, tenant_id, landlord_id, apartment").eq("id", connection.deal_id).maybeSingle();
  if (deal && !hasActiveInvitation) await notifyOtherParticipant(auth.client, deal, userData.user.id, {
    kind: "service_connected",
    title: "Арендатор подключился к сделке",
    body: `Сделка по объекту «${deal.apartment}» готова к подготовке договора.`,
    href: `/contract?role=landlord&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=prepare-documents`,
  });
  return NextResponse.json({ id: connection.deal_id, service_status: connection.connection_status }, { status: 201 });
}
