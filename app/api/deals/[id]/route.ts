import { NextRequest, NextResponse } from "next/server";
import { notifyOtherParticipant } from "@/lib/deal-notifications";
import { databaseErrorMessage } from "@/lib/supabase/api-response";
import { getRequestSupabase } from "@/lib/supabase/request";

type RouteContext = { params: Promise<{ id: string }> };

async function getAuthorizedClient(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) return { response: NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 }) };
  const { data, error } = await auth.client.auth.getUser(auth.token);
  if (error || !data.user) return { response: NextResponse.json({ error: "Сессия истекла." }, { status: 401 }) };
  return { ...auth, user: data.user };
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  const identity = await getAuthorizedClient(request);
  if ("response" in identity) return identity.response;
  const { id } = await params;
  let input: Record<string, unknown>;
  try {
    const body: unknown = await request.json();
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
    }
    input = body as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
  }

  const allowed = ["apartment", "district", "address", "area_sqm", "rent_amount", "move_in", "current_stage", "status", "photo_urls"] as const;
  const changes = Object.fromEntries(allowed.filter((key) => key in input).map((key) => [key, input[key]]));
  if (!Object.keys(changes).length) return NextResponse.json({ error: "Нет данных для изменения." }, { status: 400 });
  if ("apartment" in changes && (typeof changes.apartment !== "string" || changes.apartment.trim().length < 3 || changes.apartment.trim().length > 120)) {
    return NextResponse.json({ error: "Название объекта должно содержать от 3 до 120 символов." }, { status: 400 });
  }
  if ("district" in changes && (typeof changes.district !== "string" || changes.district.trim().length < 2 || changes.district.trim().length > 120)) {
    return NextResponse.json({ error: "Укажите адрес длиной от 2 до 120 символов." }, { status: 400 });
  }
  if ("address" in changes && (typeof changes.address !== "string" || changes.address.trim().length < 2 || changes.address.trim().length > 120)) {
    return NextResponse.json({ error: "Укажите улицу, дом и квартиру: от 2 до 120 символов." }, { status: 400 });
  }
  if ("area_sqm" in changes && (typeof changes.area_sqm !== "number" || !Number.isFinite(changes.area_sqm) || changes.area_sqm < 1 || changes.area_sqm > 10000)) {
    return NextResponse.json({ error: "Площадь должна быть от 1 до 10 000 м²." }, { status: 400 });
  }
  if ("rent_amount" in changes && (typeof changes.rent_amount !== "number" || !Number.isFinite(changes.rent_amount) || changes.rent_amount < 1 || changes.rent_amount > 100_000_000)) {
    return NextResponse.json({ error: "Укажите сумму аренды от 1 до 100 000 000 ₽." }, { status: 400 });
  }
  if ("move_in" in changes && (typeof changes.move_in !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(changes.move_in))) {
    return NextResponse.json({ error: "Укажите дату в формате ГГГГ-ММ-ДД." }, { status: 400 });
  }
  if ("current_stage" in changes && !["contract", "move", "acceptance", "house"].includes(String(changes.current_stage))) {
    return NextResponse.json({ error: "Выберите один из доступных этапов сделки." }, { status: 400 });
  }
  if ("status" in changes && !["upcoming", "active", "completed", "cancelled"].includes(String(changes.status))) {
    return NextResponse.json({ error: "Выберите один из доступных статусов." }, { status: 400 });
  }
  if ("photo_urls" in changes && (!Array.isArray(changes.photo_urls) || changes.photo_urls.length > 10 || changes.photo_urls.some((url) => typeof url !== "string" || url.length > 2048 || !url.startsWith("https://")))) {
    return NextResponse.json({ error: "Проверьте список фотографий." }, { status: 400 });
  }

  const { data: currentDeal, error: currentDealError } = await identity.client
    .from("deals")
    .select("id, tenant_id, landlord_id, apartment, district, address, area_sqm, rent_amount, move_in, current_stage, status")
    .eq("id", id)
    .maybeSingle();
  if (currentDealError || !currentDeal) return NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 });
  if (currentDeal.tenant_id !== identity.user.id && currentDeal.landlord_id !== identity.user.id) return NextResponse.json({ error: "Нет доступа к этой сделке." }, { status: 403 });

  if (currentDeal.landlord_id !== identity.user.id && Object.keys(changes).some(key => key !== "current_stage")) {
    return NextResponse.json({ error: "Условия объявления может менять только арендодатель." }, { status: 403 });
  }

  const watchedKeys = ["apartment", "district", "address", "area_sqm", "rent_amount", "move_in", "current_stage", "status"] as const;
  const changedKeys = watchedKeys.filter((key) => key in changes && changes[key] !== currentDeal[key]);

  const { data, error } = await identity.client
    .from("deals")
    .update(changes)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message) }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 });

  if (changedKeys.length) {
    const stageNames: Record<string, string> = { contract: "подготовка договора", move: "переезд", acceptance: "приемка квартиры", house: "проживание" };
    const statusNames: Record<string, string> = { upcoming: "предстоит", active: "активна", completed: "завершена", cancelled: "отменена" };
    const messages = changedKeys.map((key) => {
      if (key === "current_stage") return `Этап сделки: ${stageNames[String(changes.current_stage)] ?? String(changes.current_stage)}.`;
      if (key === "status") return `Статус аренды: ${statusNames[String(changes.status)] ?? String(changes.status)}.`;
      if (key === "rent_amount") return `Размер аренды изменен: ${Number(changes.rent_amount).toLocaleString("ru-RU")} ₽.`;
      if (key === "move_in") return `Дата заезда изменена: ${String(changes.move_in)}.`;
      if (key === "district" || key === "address") return "Обновлен адрес объекта.";
      return "Обновлены данные объекта.";
    });
    const recipientRole = currentDeal.tenant_id === identity.user.id ? "landlord" : "tenant";
    const stage = String(changes.current_stage ?? currentDeal.current_stage ?? "contract");
    const href = changedKeys.includes("current_stage") && stage === "contract"
      ? `/contract?role=${recipientRole}&mode=database&account=1&deal=${encodeURIComponent(id)}&step=terms`
      : changedKeys.includes("current_stage") && ["move", "acceptance"].includes(stage)
        ? `/plan?role=${recipientRole}&account=1&deal=${encodeURIComponent(id)}`
        : `/deal?state=success&role=${recipientRole}&mode=database&account=1&deal=${encodeURIComponent(id)}`;
    await notifyOtherParticipant(identity.client, currentDeal, identity.user.id, {
      kind: "deal_updated",
      title: "Обновилась информация по сделке",
      body: `${currentDeal.apartment}: ${messages.join(" ")}`,
      href,
    });
  }
  return NextResponse.json({ id: data.id });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const identity = await getAuthorizedClient(request);
  if ("response" in identity) return identity.response;
  const { id } = await params;
  const { data, error } = await identity.client
    .from("deals")
    .delete()
    .eq("id", id)
    .eq("landlord_id", identity.user.id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message, "delete") }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Квартира не найдена или у вас нет доступа." }, { status: 404 });
  return NextResponse.json({ deleted: data.id });
}
