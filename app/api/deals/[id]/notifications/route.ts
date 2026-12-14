import { NextRequest, NextResponse } from "next/server";
import { mergeContractSignatureStatus } from "@/lib/contract-stage";
import { notifyOtherParticipant } from "@/lib/deal-notifications";
import { getRequestSupabase } from "@/lib/supabase/request";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: NextRequest, { params }: Context) {
  const auth = getRequestSupabase(request);
  if (!auth) return NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 });
  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) return NextResponse.json({ error: "Сессия истекла." }, { status: 401 });
  const { data: profile } = await auth.client.from("profiles").select("role").eq("id", userData.user.id).maybeSingle();
  const { id } = await params;
  const { data: deal, error } = await auth.client.from("deals").select("id, tenant_id, landlord_id, apartment, contract_status, service_status, current_stage").eq("id", id).maybeSingle();
  if (error || !deal) return NextResponse.json({ error: "Сделка не найдена." }, { status: 404 });
  const { data: signatureNotices } = await auth.client
    .from("deal_notifications")
    .select("deal_id, kind, title")
    .eq("recipient_id", userData.user.id)
    .eq("deal_id", deal.id)
    .eq("kind", "goskey_signed");
  const effectiveContractStatus = mergeContractSignatureStatus(deal.contract_status, signatureNotices ?? [], deal.id) ?? deal.contract_status;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Проверьте отправленные данные." }, { status: 400 }); }
  if (body.event === "contract_prepared") {
    if (deal.landlord_id !== userData.user.id) return NextResponse.json({ error: "Подготовить договор может только арендодатель." }, { status: 403 });
    if (deal.service_status !== "connected") return NextResponse.json({ error: "Сначала подключите арендатора к сделке." }, { status: 409 });
    const { error: prepareError } = await auth.client.from("deals")
      .update({ contract_status: "prepared" })
      .eq("id", deal.id)
      .eq("service_status", "connected")
      .eq("contract_status", "draft");
    if (prepareError) return NextResponse.json({ error: "Не удалось сохранить подготовленный договор." }, { status: 409 });
  } else if (body.event === "payment_completed") {
    if (profile?.role !== "tenant" || deal.tenant_id !== userData.user.id) return NextResponse.json({ error: "Оплатить сделку может только арендатор." }, { status: 403 });
    if (deal.contract_status !== "signed") return NextResponse.json({ error: "Сначала договор должны подписать обе стороны." }, { status: 409 });
    if (deal.current_stage !== "contract") return NextResponse.json({ ok: true, payment_status: "paid" });
    const { data: paidDeal, error: stageError } = await auth.client.from("deals").update({ current_stage: "move" }).eq("id", deal.id).eq("tenant_id", userData.user.id).eq("contract_status", "signed").eq("current_stage", "contract").select("id").maybeSingle();
    if (stageError) return NextResponse.json({ error: "Не удалось обновить этап сделки после оплаты." }, { status: 500 });
    if (!paidDeal) return NextResponse.json({ error: "Стадия сделки изменилась. Откройте ее заново." }, { status: 409 });
    const notification = await notifyOtherParticipant(auth.client, deal, userData.user.id, {
      kind: "payment_completed",
      title: "Деньги зарезервированы",
      body: `Анна внесла первый платеж и залог по объекту «${deal.apartment}». Средства зарезервированы и будут переведены после получения ключей.`,
      href: `/deal?state=success&role=landlord&account=1&mode=database&deal=${encodeURIComponent(deal.id)}`,
    });
    return NextResponse.json({ ok: true, payment_status: "paid", notification_sent: !notification.error }, { status: 200 });
  } else if (body.event === "signature_sent") {
    if (deal.landlord_id !== userData.user.id) return NextResponse.json({ error: "Отправить договор на подписание может только арендодатель." }, { status: 403 });
    if (!deal.tenant_id) return NextResponse.json({ error: "К сделке еще не подключен арендатор." }, { status: 409 });
    const notification = await notifyOtherParticipant(auth.client, deal, userData.user.id, {
      kind: "signature_sent",
      title: "Договор отправлен на подписание",
      body: `Игорь отправил договор по объекту «${deal.apartment}» на подписание.`,
      href: `/contract?role=tenant&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=terms`,
    });
    if (notification.error) return NextResponse.json({ error: "Не удалось отправить уведомление Анне." }, { status: 500 });
    const { error: statusError } = await auth.client.from("deals").update({ contract_status: "sent" }).eq("id", deal.id);
    if (statusError) return NextResponse.json({ error: "Уведомление отправлено, но не удалось обновить этап договора." }, { status: 500 });
  } else if (body.event === "tenant_signing") {
    if (profile?.role !== "tenant" || deal.tenant_id !== userData.user.id || body.signer_role !== "tenant") return NextResponse.json({ error: "Войдите в аккаунт Анны, чтобы начать подписание." }, { status: 403 });
    if (!["sent", "signing", "landlord_signed", "signed"].includes(effectiveContractStatus ?? "")) return NextResponse.json({ error: "Договор еще не отправлен на подписание." }, { status: 409 });
    if (effectiveContractStatus === "sent") {
      const notification = await notifyOtherParticipant(auth.client, deal, userData.user.id, {
        kind: "tenant_signing",
        title: "Подпишите договор через Госключ",
        body: `Анна начала подписание договора по объекту «${deal.apartment}» через Госключ.`,
        href: `/contract?role=landlord&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=goskey`,
      });
      if (notification.error) return NextResponse.json({ error: "Не удалось уведомить Игоря о подписании." }, { status: 500 });
      const { error: statusError } = await auth.client.from("deals").update({ contract_status: "signing" }).eq("id", deal.id);
      if (statusError) return NextResponse.json({ error: "Не удалось обновить этап подписания." }, { status: 500 });
    }
  } else if (body.event === "goskey_signed") {
    if (deal.tenant_id !== userData.user.id && deal.landlord_id !== userData.user.id) return NextResponse.json({ error: "Подписать договор могут только участники сделки." }, { status: 403 });
    if (!["sent", "signing", "tenant_signed", "landlord_signed", "signed"].includes(effectiveContractStatus ?? "")) return NextResponse.json({ error: "Сначала отправьте договор на подписание." }, { status: 409 });
    const signerRole = deal.tenant_id === userData.user.id ? "tenant" : "landlord";
    if (profile?.role !== signerRole || body.signer_role !== signerRole) return NextResponse.json({ error: `Чтобы подписать как ${signerRole === "landlord" ? "Игорь" : "Анна"}, войдите в соответствующий аккаунт.` }, { status: 403 });
    const alreadySigned = signerRole === "tenant"
      ? effectiveContractStatus === "tenant_signed" || effectiveContractStatus === "signed"
      : effectiveContractStatus === "landlord_signed" || effectiveContractStatus === "signed";
    if (alreadySigned) return NextResponse.json({ ok: true, contract_status: effectiveContractStatus }, { status: 200 });
    const otherAlreadySigned = signerRole === "tenant" ? effectiveContractStatus === "landlord_signed" : effectiveContractStatus === "tenant_signed";
    const nextStatus = otherAlreadySigned ? "signed" : signerRole === "tenant" ? "tenant_signed" : "landlord_signed";
    const signerName = signerRole === "tenant" ? "Анна" : "Игорь";
    const title = nextStatus === "signed" ? "Договор подписан обеими сторонами" : `${signerName} подписал договор через Госключ`;
    const bodyText = nextStatus === "signed"
      ? `Договор по объекту «${deal.apartment}» подписан Анной и Игорем через Госключ.`
      : `${signerName} подписал договор по объекту «${deal.apartment}» через Госключ. Ожидается подпись второго участника.`;
    const notification = await notifyOtherParticipant(auth.client, deal, userData.user.id, {
      kind: "goskey_signed",
      title,
      body: bodyText,
      href: `/contract?role=${signerRole === "tenant" ? "landlord" : "tenant"}&mode=database&account=1&deal=${encodeURIComponent(deal.id)}&step=goskey`,
    });
    if (notification.error) return NextResponse.json({ error: "Не удалось уведомить второго участника." }, { status: 500 });
    const { error: statusError } = await auth.client.from("deals").update({ contract_status: nextStatus }).eq("id", deal.id);
    if (statusError) return NextResponse.json({ error: "Уведомление отправлено, но не удалось обновить этап договора." }, { status: 500 });
    return NextResponse.json({ ok: true, contract_status: nextStatus }, { status: 200 });
  } else return NextResponse.json({ error: "Неизвестный тип уведомления." }, { status: 400 });
  return NextResponse.json({ ok: true }, { status: 201 });
}
