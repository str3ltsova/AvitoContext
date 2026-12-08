import { createClient } from "@supabase/supabase-js";

const required = [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "KT3_TENANT_EMAIL",
  "KT3_TENANT_PASSWORD",
  "KT3_LANDLORD_EMAIL",
  "KT3_LANDLORD_PASSWORD",
  "KT3_OTHER_TENANT_EMAIL",
  "KT3_OTHER_TENANT_PASSWORD",
];

const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  console.error(`Заполните переменные окружения: ${missing.join(", ")}`);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const makeClient = () => createClient(url, key, { auth: { persistSession: false } });

async function signIn(email, password, label) {
  const client = makeClient();
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.user) throw new Error(`Не удалось войти в тестовый аккаунт ${label}.`);
  const { data: profile, error: profileError } = await client
    .from("profiles")
    .select("id, role")
    .eq("id", data.user.id)
    .single();
  if (profileError || !profile) throw new Error(`Не удалось прочитать профиль ${label}.`);
  return { client, id: data.user.id, role: profile.role, label };
}

function assert(ok, message) {
  if (!ok) throw new Error(message);
  console.log(`✓ ${message}`);
}

async function main() {
  const [tenant, landlord, otherTenant] = await Promise.all([
    signIn(process.env.KT3_TENANT_EMAIL, process.env.KT3_TENANT_PASSWORD, "арендатора A"),
    signIn(process.env.KT3_LANDLORD_EMAIL, process.env.KT3_LANDLORD_PASSWORD, "арендодателя"),
    signIn(process.env.KT3_OTHER_TENANT_EMAIL, process.env.KT3_OTHER_TENANT_PASSWORD, "арендатора B"),
  ]);
  assert(tenant.role === "tenant", "аккаунт A имеет роль tenant");
  assert(landlord.role === "landlord", "аккаунт арендодателя имеет роль landlord");
  assert(otherTenant.role === "tenant", "аккаунт B имеет роль tenant");

  let dealId;
  try {
    const anon = makeClient();
    const anonymous = await anon.from("deals").select("id").limit(1);
    assert(anonymous.status === 401 && anonymous.error?.code === "42501", "анонимный GET deals: HTTP 401 / 42501");

    const { error: roleError, status: roleStatus } = await tenant.client
      .from("profiles")
      .update({ role: "landlord" })
      .eq("id", tenant.id)
      .select("id");
    const { data: tenantProfile } = await tenant.client.from("profiles").select("role").eq("id", tenant.id).single();
    assert(roleError?.code === "42501" && tenantProfile?.role === "tenant", `PATCH собственной роли: HTTP ${roleStatus} / 42501, осталась tenant`);

    const listing = {
      tenant_id: null,
      landlord_id: landlord.id,
      apartment: "KT-3 RLS check",
      district: "Санкт-Петербург, тестовый район",
      rent_amount: 45000,
      move_in: "2026-11-20",
      service_status: "not_connected",
    };
    const tenantInsert = await tenant.client.from("deals").insert({
      ...listing, tenant_id: tenant.id, service_status: "connected",
    }).select("id").maybeSingle();
    if (tenantInsert.data?.id) {
      dealId = tenantInsert.data.id;
    }
    assert(tenantInsert.error?.code === "42501", "арендатор не может создать сделку напрямую");

    const { data: inserted, error: insertError } = await landlord.client
      .from("deals")
      .insert(listing)
      .select("id")
      .single();
    if (insertError || !inserted) throw new Error("Не удалось создать временную тестовую сделку.");
    dealId = inserted.id;

    const [{ data: landlordRead, error: landlordReadError }, { data: outsiderRead, error: outsiderReadError, status: outsiderReadStatus }] = await Promise.all([
      landlord.client.from("deals").select("id").eq("id", dealId),
      otherTenant.client.from("deals").select("id").eq("id", dealId),
    ]);
    assert(!landlordReadError && landlordRead?.length === 1, "арендодатель читает сделку, где он участник");
    assert(outsiderReadStatus === 200 && !outsiderReadError && outsiderRead?.length === 0, "GET чужой сделки: HTTP 200 / []");

    const { data: outsiderUpdate, error: outsiderUpdateError, status: outsiderUpdateStatus } = await otherTenant.client
      .from("deals")
      .update({ rent_amount: 1 })
      .eq("id", dealId)
      .select("id");
    assert(outsiderUpdateStatus === 200 && !outsiderUpdateError && outsiderUpdate?.length === 0, "PATCH чужой сделки: HTTP 200 / []");

    const { data: outsiderDelete, error: outsiderDeleteError } = await otherTenant.client
      .from("deals")
      .delete()
      .eq("id", dealId)
      .select("id");
    assert(!outsiderDeleteError && outsiderDelete?.length === 0, "арендатор B не удаляет чужую сделку");

    const { error: invalidRentError, status: invalidRentStatus } = await landlord.client
      .from("deals")
      .insert({ ...listing, rent_amount: 0 });
    assert(invalidRentError?.code === "23514", `POST сделки с нулевой ставкой: HTTP ${invalidRentStatus} / 23514`);

    const { error: partySwapError } = await landlord.client
      .from("deals")
      .update({ landlord_id: otherTenant.id })
      .eq("id", dealId);
    assert(Boolean(partySwapError), "база отклоняет подмену стороны сделки");

    const ownerUpdate = await landlord.client
      .from("deals")
      .update({ rent_amount: 46000 })
      .eq("id", dealId)
      .select("rent_amount")
      .single();
    assert(!ownerUpdate.error && Number(ownerUpdate.data?.rent_amount) === 46000, "арендодатель меняет своё объявление");
  } finally {
    if (dealId) {
      const deletion = await landlord.client.from("deals").delete().eq("id", dealId).select("id");
      if (deletion.error || deletion.data?.length !== 1) {
        process.exitCode = 1;
        console.error("Не удалось подтвердить удаление временной сделки KT-3 RLS check.");
      } else {
        const read = await landlord.client.from("deals").select("id").eq("id", dealId);
        if (read.error || read.data?.length !== 0) {
          process.exitCode = 1;
          console.error("Не удалось подтвердить пустой ответ после удаления.");
        } else {
          console.log("✓ временная сделка удалена, повторный GET: HTTP 200 / []");
        }
      }
    }
    await Promise.all([tenant.client.auth.signOut({ scope: "local" }), landlord.client.auth.signOut({ scope: "local" }), otherTenant.client.auth.signOut({ scope: "local" })]);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Проверка КТ-3 завершилась ошибкой.");
  process.exitCode = 1;
});
