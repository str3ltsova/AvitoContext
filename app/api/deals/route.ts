import { NextRequest, NextResponse } from "next/server";
import { databaseErrorMessage } from "@/lib/supabase/api-response";
import { getRequestSupabase } from "@/lib/supabase/request";

type DealInput = {
  apartment?: unknown;
  district?: unknown;
  rent_amount?: unknown;
  move_in?: unknown;
  current_stage?: unknown;
  status?: unknown;
};

async function getIdentity(request: NextRequest) {
  const auth = getRequestSupabase(request);
  if (!auth) return { response: NextResponse.json({ error: "Войдите в аккаунт." }, { status: 401 }) };

  const { data: userData, error: userError } = await auth.client.auth.getUser(auth.token);
  if (userError || !userData.user) {
    return { response: NextResponse.json({ error: "Сессия истекла. Войдите снова." }, { status: 401 }) };
  }

  const { data: profile, error: profileError } = await auth.client
    .from("profiles")
    .select("id, role")
    .eq("id", userData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return { response: NextResponse.json({ error: "Профиль не найден." }, { status: 403 }) };
  }
  if (profile.role !== "tenant" && profile.role !== "landlord") {
    return { response: NextResponse.json({ error: "Для этого аккаунта ещё не назначена роль участника сделки." }, { status: 403 }) };
  }

  return { ...auth, user: userData.user, profile };
}

export async function GET(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;

  const column = identity.profile.role === "tenant" ? "tenant_id" : "landlord_id";
  const { data, error } = await identity.client
    .from("deals")
    .select("id, tenant_id, landlord_id, apartment, district, rent_amount, move_in, current_stage, status, service_status, created_at, updated_at")
    .eq(column, identity.user.id)
    .order("created_at", { ascending: false });

  // Keep the empty tenant screen usable while a deployed Supabase project is
  // waiting for the service invitation migration. Legacy rows still load.
  if (error && /service_status/i.test(error.message) && (error.code === "42703" || error.code === "PGRST204")) {
    const legacy = await identity.client
      .from("deals")
      .select("id, tenant_id, landlord_id, apartment, district, rent_amount, move_in, current_stage, status, created_at, updated_at")
      .eq(column, identity.user.id)
      .order("created_at", { ascending: false });
    if (legacy.error) return NextResponse.json({ error: databaseErrorMessage(legacy.error.message, "load") }, { status: 500 });
    return NextResponse.json({ deals: (legacy.data ?? []).map((deal) => ({ ...deal, service_status: "connected" })), role: identity.profile.role });
  }

  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message, "load") }, { status: 500 });
  return NextResponse.json({ deals: data ?? [], role: identity.profile.role });
}

export async function POST(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;
  if (identity.profile.role !== "tenant") {
    return NextResponse.json({ error: "Создать сделку может арендатор." }, { status: 403 });
  }

  let input: DealInput;
  try {
    input = (await request.json()) as DealInput;
  } catch {
    return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
  }

  const apartment = typeof input.apartment === "string" ? input.apartment.trim() : "";
  const district = typeof input.district === "string" ? input.district.trim() : "";
  const rent = Number(input.rent_amount);
  const moveIn = typeof input.move_in === "string" ? input.move_in : "";
  if (apartment.length < 3 || apartment.length > 120 || district.length < 2 || district.length > 120) {
    return NextResponse.json({ error: "Проверьте название и адрес квартиры." }, { status: 400 });
  }
  if (!Number.isFinite(rent) || rent < 1 || rent > 100_000_000) {
    return NextResponse.json({ error: "Укажите сумму аренды от 1 до 100 000 000 ₽." }, { status: 400 });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(moveIn)) {
    return NextResponse.json({ error: "Укажите дату заезда." }, { status: 400 });
  }

  const { data: linkedDeals, error: linkedDealsError } = await identity.client
    .from("deals")
    .select("landlord_id")
    .eq("tenant_id", identity.user.id);
  if (linkedDealsError) return NextResponse.json({ error: databaseErrorMessage(linkedDealsError.message, "load") }, { status: 500 });
  const linkedLandlords = [...new Set((linkedDeals ?? []).map((deal) => deal.landlord_id))];
  let landlordId = linkedLandlords.length === 1 ? linkedLandlords[0] : null;
  if (!landlordId && linkedLandlords.length === 0) {
    const { data, error } = await identity.client.rpc("kt3_unique_landlord_id");
    if (!error) landlordId = data;
  }
  if (!landlordId) return NextResponse.json({ error: "Не удалось определить арендодателя для этой сделки. Откройте приглашение от арендодателя и попробуйте снова." }, { status: 409 });

  const { data, error } = await identity.client
    .from("deals")
    .insert({
      tenant_id: identity.user.id,
      landlord_id: landlordId,
      apartment,
      district,
      rent_amount: rent,
      move_in: moveIn,
      current_stage: input.current_stage ?? "contract",
      status: input.status ?? "upcoming",
    })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message) }, { status: 400 });
  return NextResponse.json({ id: data.id }, { status: 201 });
}
