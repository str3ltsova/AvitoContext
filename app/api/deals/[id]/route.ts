import { NextRequest, NextResponse } from "next/server";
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
    input = await request.json();
  } catch {
    return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
  }

  const allowed = ["apartment", "district", "rent_amount", "move_in", "current_stage", "status"] as const;
  const changes = Object.fromEntries(allowed.filter((key) => key in input).map((key) => [key, input[key]]));
  if (!Object.keys(changes).length) return NextResponse.json({ error: "Нет данных для изменения." }, { status: 400 });
  if ("apartment" in changes && (typeof changes.apartment !== "string" || changes.apartment.trim().length < 3 || changes.apartment.trim().length > 120)) {
    return NextResponse.json({ error: "Название объекта должно содержать от 3 до 120 символов." }, { status: 400 });
  }
  if ("district" in changes && (typeof changes.district !== "string" || changes.district.trim().length < 2 || changes.district.trim().length > 120)) {
    return NextResponse.json({ error: "Укажите адрес длиной от 2 до 120 символов." }, { status: 400 });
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

  const { data, error } = await identity.client
    .from("deals")
    .update(changes)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message) }, { status: 400 });
  if (!data) return NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 });
  return NextResponse.json({ id: data.id });
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  const identity = await getAuthorizedClient(request);
  if ("response" in identity) return identity.response;
  const { id } = await params;
  // The demo may contain several saved versions of the same deal. Remove
  // those duplicates together so an older version does not reappear after
  // deleting the visible card.
  const { data: target, error: lookupError } = await identity.client
    .from("deals")
    .select("id, tenant_id, landlord_id, apartment, district")
    .eq("id", id)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: databaseErrorMessage(lookupError.message, "delete") }, { status: 400 });
  if (!target) return NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 });

  let deletion = identity.client
    .from("deals")
    .delete({ count: "exact" })
    .eq("landlord_id", target.landlord_id)
    .eq("apartment", target.apartment)
    .eq("district", target.district);
  deletion = target.tenant_id === null ? deletion.is("tenant_id", null) : deletion.eq("tenant_id", target.tenant_id);
  const { count, error } = await deletion;
  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message, "delete") }, { status: 400 });
  if (!count) return NextResponse.json({ error: "Сделка не найдена или у вас нет доступа." }, { status: 404 });
  return NextResponse.json({ deleted: count });
}
