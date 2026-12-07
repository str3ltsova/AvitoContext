"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

type DealRow = {
  id: string;
  tenant_id: string;
  landlord_id: string;
  apartment: string;
  district: string;
  rent_amount: number;
  move_in: string;
  current_stage: string;
  status: string;
};
type DealForm = Pick<DealRow, "apartment" | "district" | "rent_amount" | "move_in" | "landlord_id" | "current_stage" | "status">;
const blank: DealForm = { apartment: "", district: "", rent_amount: 45000, move_in: "", landlord_id: "", current_stage: "contract", status: "upcoming" };

export function DatabaseDealsPanel() {
  const router = useRouter();
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [role, setRole] = useState<"tenant" | "landlord" | null>(null);
  const [form, setForm] = useState<DealForm>(blank);
  const [editing, setEditing] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) { router.replace("/auth"); return; }
      const response = await fetch("/api/deals", { headers: { Authorization: `Bearer ${session.access_token}` }, cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось загрузить сделки.");
      setDeals(result.deals);
      setRole(result.role);
      setLoadFailed(false);
      setMessage("");
    } catch (error) {
      setLoadFailed(true);
      setMessage(error instanceof Error ? error.message : "Не удалось загрузить данные.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => { void load(); }, [load]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) { router.replace("/auth"); return; }
      const response = await fetch(editing ? `/api/deals/${editing}` : "/api/deals", {
        method: editing ? "PATCH" : "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось сохранить сделку.");
      setForm(blank);
      setEditing("");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось сохранить данные.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setMessage("");
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) { router.replace("/auth"); return; }
      const response = await fetch(`/api/deals/${id}`, { method: "DELETE", headers: { Authorization: `Bearer ${session.access_token}` } });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось удалить сделку.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось удалить сделку.");
    }
  }

  async function signOut() {
    await getSupabaseBrowserClient().auth.signOut();
    router.replace("/auth");
    router.refresh();
  }

  function edit(deal: DealRow) {
    setEditing(deal.id);
    setForm({ apartment: deal.apartment, district: deal.district, rent_amount: Number(deal.rent_amount), move_in: deal.move_in, landlord_id: deal.landlord_id, current_stage: deal.current_stage, status: deal.status });
    setMessage("");
  }

  return (
    <section className="mx-auto w-full max-w-3xl rounded-sheet bg-surface p-5 @md:p-8">
      <header className="flex items-start justify-between gap-4">
        <div>
          <p className="text-caption text-brand">Данные из Supabase</p>
          <h2 className="mt-1 text-heading-small font-medium">Предстоящие аренды</h2>
          {role && <p className="mt-1 text-caption text-secondary">Вы вошли как {role === "tenant" ? "арендатор" : "арендодатель"}</p>}
        </div>
        <button className="rounded-button bg-canvas px-4 py-2 text-caption text-secondary" onClick={signOut} type="button">Выйти</button>
      </header>

      {loading ? <p aria-live="polite" className="py-10 text-center text-caption text-secondary">Загружаем данные…</p> : deals.length === 0 ? (
        <p className="my-5 rounded-card bg-canvas px-4 py-6 text-center text-caption text-secondary">В базе пока нет сделок для вашего аккаунта.</p>
      ) : (
        <ul className="mt-5 grid gap-3">
          {deals.map((deal) => (
            <li className="rounded-card bg-canvas p-4" key={deal.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-medium">{deal.apartment}</h3>
                  <p className="mt-1 text-caption text-secondary">{deal.district} · {Number(deal.rent_amount).toLocaleString("ru-RU")} ₽ · заезд {deal.move_in}</p>
                  <p className="mt-1 text-caption text-secondary">Этап: {deal.current_stage} · статус: {deal.status}</p>
                </div>
                <div className="flex gap-2">
                  <button className="rounded-control bg-secondary-action px-3 py-2 text-caption text-brand" onClick={() => edit(deal)} type="button">Изменить</button>
                  <button className="rounded-control bg-danger-bg px-3 py-2 text-caption text-danger" onClick={() => void remove(deal.id)} type="button">Удалить</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {(role === "tenant" || Boolean(editing)) && (
        <form className="mt-6 grid gap-3 border-t border-line pt-5 @md:grid-cols-2" onSubmit={save}>
          <h3 className="text-title font-medium @md:col-span-2">{editing ? "Изменить сделку" : "Новая сделка"}</h3>
          <label className="grid gap-1 text-caption">Объект<input maxLength={120} minLength={3} onChange={(e) => setForm({ ...form, apartment: e.target.value })} required value={form.apartment} /></label>
          <label className="grid gap-1 text-caption">Район<input maxLength={120} minLength={2} onChange={(e) => setForm({ ...form, district: e.target.value })} required value={form.district} /></label>
          <label className="grid gap-1 text-caption">Аренда, ₽<input max={100000000} min={1} onChange={(e) => setForm({ ...form, rent_amount: Number(e.target.value) })} required type="number" value={form.rent_amount} /></label>
          <label className="grid gap-1 text-caption">Дата заезда<input onChange={(e) => setForm({ ...form, move_in: e.target.value })} required type="date" value={form.move_in} /></label>
          {!editing && <label className="grid gap-1 text-caption @md:col-span-2">UUID профиля арендодателя<input onChange={(e) => setForm({ ...form, landlord_id: e.target.value })} pattern="[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89aAbB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}" required title="Скопируйте UUID профиля из Supabase → Authentication → Users" value={form.landlord_id} /></label>}
          <label className="grid gap-1 text-caption">Этап<select onChange={(e) => setForm({ ...form, current_stage: e.target.value })} value={form.current_stage}><option value="contract">Договор</option><option value="move">Переезд</option><option value="acceptance">Приёмка</option><option value="house">Паспорт дома</option></select></label>
          <label className="grid gap-1 text-caption">Статус<select onChange={(e) => setForm({ ...form, status: e.target.value })} value={form.status}><option value="upcoming">Предстоящая</option><option value="active">Активная</option><option value="completed">Завершённая</option><option value="cancelled">Отменённая</option></select></label>
          <button className="min-h-11 rounded-button bg-primary px-4 text-button text-on-primary disabled:opacity-60 @md:col-span-2" disabled={busy} type="submit">{busy ? "Сохраняем…" : editing ? "Сохранить изменения" : "Создать сделку"}</button>
          {editing && <button className="min-h-10 rounded-button bg-canvas text-caption text-secondary @md:col-span-2" onClick={() => { setEditing(""); setForm(blank); }} type="button">Отменить редактирование</button>}
        </form>
      )}
      {message && <p aria-live="assertive" className="mt-4 rounded-card bg-danger-bg p-3 text-caption text-danger">{message}</p>}
      {loadFailed && !loading && <button className="mt-2 min-h-10 rounded-button bg-canvas px-4 text-caption text-brand" onClick={() => void load()} type="button">Повторить загрузку</button>}
    </section>
  );
}
