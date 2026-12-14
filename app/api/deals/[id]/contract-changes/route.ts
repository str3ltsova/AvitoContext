import { NextRequest, NextResponse } from "next/server";
import { notifyOtherParticipant } from "@/lib/deal-notifications";
import { getRequestSupabase } from "@/lib/supabase/request";

type Context = { params: Promise<{ id: string }> };

async function getIdentity(request: NextRequest, dealId: string) {
  const auth = getRequestSupabase(request);
  if (!auth) return { response: NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 }) };
  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) return { response: NextResponse.json({ error: "Сессия истекла." }, { status: 401 }) };
  const { data: deal, error } = await auth.client.from("deals").select("id, tenant_id, landlord_id").eq("id", dealId).maybeSingle();
  if (error || !deal) return { response: NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 }) };
  const role = deal.tenant_id === userData.user.id ? "tenant" : deal.landlord_id === userData.user.id ? "landlord" : null;
  if (!role) return { response: NextResponse.json({ error: "Нет доступа к этой сделке." }, { status: 403 }) };
  return { ...auth, user: userData.user, deal, role };
}

export async function GET(request: NextRequest, { params }: Context) {
  const { id } = await params;
  const identity = await getIdentity(request, id);
  if ("response" in identity) return identity.response;
  const { data, error } = await identity.client.from("contract_change_proposals").select("id, clause, comment, status, created_at, resolved_at, created_by").eq("deal_id", id).order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: "Не удалось загрузить историю правок." }, { status: 500 });
  return NextResponse.json({ proposals: (data ?? []).map((proposal) => ({ ...proposal, author_role: proposal.created_by === identity.deal.tenant_id ? "tenant" : "landlord" })), role: identity.role });
}

export async function POST(request: NextRequest, { params }: Context) {
  const { id } = await params;
  const identity = await getIdentity(request, id);
  if ("response" in identity) return identity.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Проверьте заполнение формы." }, { status: 400 }); }
  const clause = typeof body.clause === "string" ? body.clause.trim() : "";
  const comment = typeof body.comment === "string" ? body.comment.trim() : "";
  if (!clause || clause.length > 160 || !comment || comment.length > 3000) return NextResponse.json({ error: "Выберите пункт и добавьте комментарий до 3000 символов." }, { status: 400 });
  const { data, error } = await identity.client.from("contract_change_proposals").insert({ deal_id: id, created_by: identity.user.id, clause, comment }).select("id, clause, comment, status, created_at, resolved_at, created_by").single();
  if (error) return NextResponse.json({ error: "Не удалось отправить предложение." }, { status: 500 });
  const recipientRole = identity.role === "tenant" ? "landlord" : "tenant";
  const notification = await notifyOtherParticipant(identity.client, identity.deal, identity.user.id, {
    kind: "contract_change_proposed",
    title: "Новые правки по договору",
    body: `${identity.role === "tenant" ? "Арендатор" : "Арендодатель"} предложил правку: ${clause}`,
    href: `/documents?role=${recipientRole}&account=1&mode=database`,
  });
  if (notification.error) return NextResponse.json({ error: "Правка сохранена, но уведомление не отправилось. Игорь увидит ее в Документах после обновления." }, { status: 500 });
  return NextResponse.json({ proposal: data }, { status: 201 });
}

export async function PATCH(request: NextRequest, { params }: Context) {
  const { id } = await params;
  const identity = await getIdentity(request, id);
  if ("response" in identity) return identity.response;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Проверьте отправленные данные." }, { status: 400 }); }
  const proposalId = typeof body.proposalId === "string" ? body.proposalId : "";
  const status = body.status;
  if (!proposalId || (status !== "accepted" && status !== "rejected")) return NextResponse.json({ error: "Выберите подтверждение или отклонение." }, { status: 400 });
  const { data, error } = await identity.client.from("contract_change_proposals").update({ status, resolved_by: identity.user.id, resolved_at: new Date().toISOString() }).eq("id", proposalId).eq("deal_id", id).eq("status", "pending").select("id, clause, comment, status, created_at, resolved_at, created_by").maybeSingle();
  if (error) return NextResponse.json({ error: "Не удалось сохранить решение." }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Предложение уже рассмотрено или не найдено." }, { status: 409 });
  const recipientRole = data.created_by === identity.deal.tenant_id ? "tenant" : "landlord";
  await notifyOtherParticipant(identity.client, identity.deal, identity.user.id, {
    kind: `contract_change_${status}`,
    title: status === "accepted" ? "Правку подтвердили" : "Предложение отклонили",
    body: `${data.clause}: ${status === "accepted" ? "изменение принято" : "изменение не принято"}.`,
    href: `/documents?role=${recipientRole}&account=1&mode=database`,
  });
  return NextResponse.json({ proposal: data });
}
