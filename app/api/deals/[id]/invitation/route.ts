import { NextRequest, NextResponse } from "next/server";
import { notifyOtherParticipant } from "@/lib/deal-notifications";
import { databaseErrorMessage } from "@/lib/supabase/api-response";
import { getRequestSupabase } from "@/lib/supabase/request";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: RouteContext) {
  const auth = getRequestSupabase(request);
  if (!auth) return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 });

  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) return NextResponse.json({ error: "Сессия истекла. Войдите снова." }, { status: 401 });

  const { data: profile, error: profileError } = await auth.client
    .from("profiles")
    .select("role")
    .eq("id", userData.user.id)
    .maybeSingle();
  if (profileError || profile?.role !== "landlord") {
    return NextResponse.json({ error: "Приглашение может обработать только арендодатель." }, { status: 403 });
  }

  const { id } = await params;
  let action: unknown;
  try {
    action = (await request.json()).action;
  } catch {
    return NextResponse.json({ error: "Укажите действие с приглашением." }, { status: 400 });
  }
  if (action !== "accept" && action !== "decline") {
    return NextResponse.json({ error: "Выберите: принять приглашение или отказаться." }, { status: 400 });
  }

  const { data: invitedDeal } = await auth.client.from("deals").select("id, tenant_id, landlord_id, apartment").eq("id", id).eq("landlord_id", userData.user.id).maybeSingle();

  const changes = action === "accept"
    ? { service_status: "connected", current_stage: "contract", contract_status: "draft" }
    : { service_status: "not_connected" };
  const { data, error } = await auth.client
    .from("deals")
    .update(changes)
    .eq("id", id)
    .eq("landlord_id", userData.user.id)
    .eq("service_status", "invited")
    .select("id, service_status")
    .maybeSingle();
  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message) }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Приглашение уже обработано или не найдено." }, { status: 404 });
  if (invitedDeal?.tenant_id) {
    const notification = await notifyOtherParticipant(auth.client, invitedDeal, userData.user.id, {
      kind: action === "accept" ? "invitation_accepted" : "invitation_declined",
      title: action === "accept" ? "Приглашение принято" : "Приглашение отклонено",
      body: action === "accept"
        ? `Игорь принял приглашение по объекту «${invitedDeal.apartment}».`
        : `Игорь отклонил приглашение по объекту «${invitedDeal.apartment}». Нажмите «Отправить приглашение», чтобы отправить его повторно.`,
      href: `/deal?state=success&role=tenant&mode=database&account=1&deal=${encodeURIComponent(id)}`,
    });
    if (notification.error) return NextResponse.json({ error: "Приглашение отклонено, но уведомление не отправилось. Анна сможет увидеть обновленный статус в сделке." }, { status: 500 });
  }
  return NextResponse.json({ id: data.id, service_status: data.service_status });
}
