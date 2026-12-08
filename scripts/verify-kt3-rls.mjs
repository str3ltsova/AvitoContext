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
    const { error: anonymousError } = await anon.from("deals").select("id").limit(1);
    assert(Boolean(anonymousError), "анонимный клиент не читает deals");

    const { error: roleError } = await tenant.client
      .from("profiles")
      .update({ role: "landlord" })
      .eq("id", tenant.id)
      .select("id");
    const { data: tenantProfile } = await tenant.client.from("profiles").select("role").eq("id", tenant.id).single();
    assert(Boolean(roleError) && tenantProfile?.role === "tenant", "арендатор не может назначить себе роль landlord");

    const { data: inserted, error: insertError } = await tenant.client
      .from("deals")
      .insert({
        tenant_id: tenant.id,
        landlord_id: landlord.id,
        apartment: "KT-3 RLS check",
        district: "Санкт-Петербург, тестовый район",
        rent_amount: 45000,
        move_in: "2026-11-20",
      })
      .select("id")
      .single();
    if (insertError || !inserted) throw new Error("Не удалось создать временную тестовую сделку.");
    dealId = inserted.id;

    const [{ data: landlordRead, error: landlordReadError }, { data: outsiderRead, error: outsiderReadError }] = await Promise.all([
      landlord.client.from("deals").select("id").eq("id", dealId),
      otherTenant.client.from("deals").select("id").eq("id", dealId),
    ]);
    assert(!landlordReadError && landlordRead?.length === 1, "арендодатель читает сделку, где он участник");
    assert(!outsiderReadError && outsiderRead?.length === 0, "арендатор B не читает чужую сделку");

    const { data: outsiderUpdate, error: outsiderUpdateError } = await otherTenant.client
      .from("deals")
      .update({ rent_amount: 1 })
      .eq("id", dealId)
      .select("id");
    assert(!outsiderUpdateError && outsiderUpdate?.length === 0, "арендатор B не меняет чужую сделку");

    const { data: outsiderDelete, error: outsiderDeleteError } = await otherTenant.client
      .from("deals")
      .delete()
      .eq("id", dealId)
      .select("id");
    assert(!outsiderDeleteError && outsiderDelete?.length === 0, "арендатор B не удаляет чужую сделку");

    const { error: invalidRentError } = await tenant.client.from("deals").insert({
      tenant_id: tenant.id,
      landlord_id: landlord.id,
      apartment: "Invalid rent check",
      district: "Санкт-Петербург, тестовый район",
      rent_amount: 0,
      move_in: "2026-11-20",
    });
    assert(Boolean(invalidRentError), "база отклоняет сделку с нулевой арендной платой");

    const { error: partySwapError } = await tenant.client
      .from("deals")
      .update({ landlord_id: otherTenant.id })
      .eq("id", dealId);
    assert(Boolean(partySwapError), "база отклоняет подмену стороны сделки");

    const { data: ownerRead, error: ownerReadError } = await tenant.client.from("deals").select("id").eq("id", dealId);
    assert(!ownerReadError && ownerRead?.length === 1, "арендатор A читает свою сделку");
  } finally {
    if (dealId) {
      const { error } = await tenant.client.from("deals").delete().eq("id", dealId);
      if (error) console.error("Не удалось удалить временную сделку. Удалите строку с apartment = KT-3 RLS check вручную.");
      else console.log("✓ временная сделка удалена");
    }
    await Promise.all([tenant.client.auth.signOut(), landlord.client.auth.signOut(), otherTenant.client.auth.signOut()]);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Проверка КТ-3 завершилась ошибкой.");
  process.exitCode = 1;
});
