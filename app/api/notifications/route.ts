import { NextRequest, NextResponse } from "next/server";
import { getRequestSupabase } from "@/lib/supabase/request";

async function getIdentity(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) return { response: NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 }) };
  const { data, error } = await auth.client.auth.getUser(auth.token);
  if (error || !data.user) return { response: NextResponse.json({ error: "Сессия истекла." }, { status: 401 }) };
  return { ...auth, user: data.user };
}

export async function GET(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;
  const { data, error } = await identity.client
    .from("deal_notifications")
    .select("id, deal_id, kind, title, body, href, created_at, read_at")
    .eq("recipient_id", identity.user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return NextResponse.json({ error: "Не удалось загрузить уведомления." }, { status: 500 });
  const seenUnreadInvitations = new Set<string>();
  const notifications = (data ?? []).filter((item) => {
    if (item.kind !== "service_connected" || item.read_at || !item.deal_id) return true;
    if (seenUnreadInvitations.has(item.deal_id)) return false;
    seenUnreadInvitations.add(item.deal_id);
    return true;
  });
  return NextResponse.json({ notifications, unread_count: notifications.filter((item) => !item.read_at).length });
}

export async function PATCH(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Проверьте отправленные данные." }, { status: 400 }); }
  let query = identity.client.from("deal_notifications").update({ read_at: new Date().toISOString() }).eq("recipient_id", identity.user.id).is("read_at", null);
  if (body.markAllRead !== true) {
    if (typeof body.notificationId !== "string") return NextResponse.json({ error: "Уведомление не найдено." }, { status: 400 });
    query = query.eq("id", body.notificationId);
  }
  const { error } = await query;
  if (error) return NextResponse.json({ error: "Не удалось отметить уведомления прочитанными." }, { status: 500 });
  return NextResponse.json({ ok: true });
}
