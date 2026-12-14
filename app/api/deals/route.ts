import { NextRequest, NextResponse } from "next/server";
import { databaseErrorMessage } from "@/lib/supabase/api-response";
import { getRequestSupabase } from "@/lib/supabase/request";

type DealInput = {
  apartment?: unknown;
  district?: unknown;
  address?: unknown;
  area_sqm?: unknown;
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
    return { response: NextResponse.json({ error: "Для этого аккаунта еще не назначена роль участника сделки." }, { status: 403 }) };
  }

  return { ...auth, user: userData.user, profile };
}

export async function GET(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;

  const column = identity.profile.role === "tenant" ? "tenant_id" : "landlord_id";
  const dealColumns = "id, tenant_id, landlord_id, apartment, district, rent_amount, move_in, current_stage, status, created_at, updated_at";
  const { data, error } = await identity.client
    .from("deals")
    .select(`${dealColumns}, service_status, contract_status, photo_urls`)
    .eq(column, identity.user.id)
    .order("created_at", { ascending: false });

  const isMissingColumn = (error: { code: string; message: string } | null) =>
    error && (error.code === "42703" || error.code === "PGRST204");
  if (error && isMissingColumn(error) && /photo_urls/i.test(error.message)) {
    const withoutPhotos = await identity.client
      .from("deals")
      .select(`${dealColumns}, service_status, contract_status`)
      .eq(column, identity.user.id)
      .order("created_at", { ascending: false });
    if (!withoutPhotos.error) {
      return NextResponse.json({ deals: (withoutPhotos.data ?? []).map((deal) => ({ ...deal, photo_urls: [] })), role: identity.profile.role });
    }
    if (!isMissingColumn(withoutPhotos.error) || !/service_status|contract_status/i.test(withoutPhotos.error.message)) {
      return NextResponse.json({ error: databaseErrorMessage(withoutPhotos.error.message, "load") }, { status: 500 });
    }
  }

  // Keep compatibility with databases that predate the contract and invitation fields.
  if (error && isMissingColumn(error) && /service_status|photo_urls|contract_status/i.test(error.message)) {
    const legacy = await identity.client
      .from("deals")
      .select("id, tenant_id, landlord_id, apartment, district, rent_amount, move_in, current_stage, status, service_status, created_at, updated_at")
      .eq(column, identity.user.id)
      .order("created_at", { ascending: false });
    if (legacy.error && /service_status/i.test(legacy.error.message)) {
      const older = await identity.client.from("deals").select("id, tenant_id, landlord_id, apartment, district, rent_amount, move_in, current_stage, status, created_at, updated_at").eq(column, identity.user.id).order("created_at", { ascending: false });
      if (older.error) return NextResponse.json({ error: databaseErrorMessage(older.error.message, "load") }, { status: 500 });
      return NextResponse.json({ deals: (older.data ?? []).map((deal) => ({ ...deal, service_status: "connected", contract_status: "draft", photo_urls: [] })), role: identity.profile.role });
    }
    if (legacy.error) return NextResponse.json({ error: databaseErrorMessage(legacy.error.message, "load") }, { status: 500 });
    return NextResponse.json({ deals: (legacy.data ?? []).map((deal) => ({ ...deal, contract_status: "draft", photo_urls: [] })), role: identity.profile.role });
  }

  if (error) return NextResponse.json({ error: databaseErrorMessage(error.message, "load") }, { status: 500 });
  return NextResponse.json({ deals: data ?? [], role: identity.profile.role });
}

export async function POST(request: NextRequest) {
  const identity = await getIdentity(request);
  if ("response" in identity) return identity.response;
  if (identity.profile.role !== "landlord") {
    return NextResponse.json({ error: "Добавить объявление может только арендодатель." }, { status: 403 });
  }

  let input: DealInput;
  try {
    const body: unknown = await request.json();
    if (body === null || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
    }
    input = body as DealInput;
  } catch {
    return NextResponse.json({ error: "Проверьте формат отправленных данных." }, { status: 400 });
  }

  const apartment = typeof input.apartment === "string" ? input.apartment.trim() : "";
  const district = typeof input.district === "string" ? input.district.trim() : "";
  const address = typeof input.address === "string" ? input.address.trim() : "";
  const area = Number(input.area_sqm);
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
  if (address.length < 2 || address.length > 120) {
    return NextResponse.json({ error: "Укажите улицу, дом и квартиру: от 2 до 120 символов." }, { status: 400 });
  }
  if (!Number.isFinite(area) || area < 1 || area > 10000) {
    return NextResponse.json({ error: "Площадь должна быть от 1 до 10 000 м²." }, { status: 400 });
  }

  const { data, error } = await identity.client
    .from("deals")
    .insert({
      tenant_id: null,
      landlord_id: identity.user.id,
      service_status: "not_connected",
      apartment,
      district,
      address,
      area_sqm: area,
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
