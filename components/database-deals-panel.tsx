"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { deal as sampleDeal } from "@/lib/deal";
import { useDealAvailability } from "@/components/deal-availability";
import type { ChatRole } from "@/lib/chat";

type DealRow = {
  id: string;
  tenant_id: string | null;
  landlord_id: string;
  apartment: string;
  district: string;
  rent_amount: number;
  move_in: string;
  current_stage: string;
  status: string;
  service_status: "not_connected" | "invited" | "connected";
};
type DealForm = Pick<DealRow, "apartment" | "rent_amount" | "move_in" | "current_stage" | "status"> & { cityDistrict: string; streetAddress: string; floor: string; area: string };
const blank: DealForm = { apartment: "", cityDistrict: "", streetAddress: "", floor: "", area: "", rent_amount: 45000, move_in: "", current_stage: "contract", status: "upcoming" };
const fieldClassName = "min-h-11 w-full rounded-pill bg-surface px-4 text-body text-ink outline-none transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";
const stageLabels: Record<string, string> = { contract: "Подготовка договора", move: "Подготовка к переезду", acceptance: "Приёмка квартиры", house: "Паспорт дома" };
const statusLabels: Record<string, string> = { upcoming: "Предстоящая аренда", active: "Идёт аренда", completed: "Аренда завершена", cancelled: "Аренда отменена" };
const sampleForm: DealForm = { apartment: sampleDeal.apartment, cityDistrict: "Санкт-Петербург, Петроградский район", streetAddress: "Большая Пушкарская, дом 12, кв. 34", floor: "5", area: "38", rent_amount: 45000, move_in: "2026-11-20", current_stage: "contract", status: "upcoming" };

function parseAddress(value: string) {
  const [version, cityDistrict, streetAddress, floor, area] = value.split("|");
  if (version === "v2") return { cityDistrict, streetAddress, floor, area };
  return { cityDistrict: value.startsWith("Санкт-Петербург") ? value : `Санкт-Петербург, ${value}`, streetAddress: "", floor: "5", area: "38" };
}

function serializeAddress(form: DealForm) {
  return `v2|${form.cityDistrict.trim().replaceAll("|", " ")}|${form.streetAddress.trim().replaceAll("|", " ")}|${form.floor}|${form.area}`;
}

function formatMoveIn(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

export function DatabaseDealsPanel({ editId, editorBaseHref, returnHref, role, children }: { editId?: string; editorBaseHref: string; returnHref: string; role: ChatRole; children?: ReactNode }) {
  const router = useRouter();
  const { accountRole, loading, setAccountRole, setHasDeals, setLoading } = useDealAvailability();
  const initializedEditor = useRef("");
  const saveInFlight = useRef(false);
  const [deals, setDeals] = useState<DealRow[]>([]);
  const [form, setForm] = useState<DealForm>(editId === "new" ? sampleForm : blank);
  const editing = editId ?? "";
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { router.replace("/auth"); return; }
      let accessToken = session.access_token;
      let response = await fetch("/api/deals", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
      if (response.status === 401) {
        const { data } = await supabase.auth.refreshSession();
        if (!data.session) { router.replace("/auth"); return; }
        accessToken = data.session.access_token;
        response = await fetch("/api/deals", { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
      }
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось загрузить сделки.");
      setAccountRole(result.role);
      const sortedDeals = [...result.deals].sort((left: DealRow, right: DealRow) => {
        if (role === "landlord" && left.service_status !== right.service_status) {
          const order = { invited: 0, connected: 1, not_connected: 2 };
          return order[left.service_status] - order[right.service_status];
        }
        return 0;
      });
      setDeals(sortedDeals);
      setHasDeals(sortedDeals.length > 0);
      setMessage("");
    } catch (error) {
      setAccountRole(null);
      setHasDeals(null);
      setMessage(error instanceof Error ? error.message : "Не удалось загрузить данные.");
    } finally {
      setLoading(false);
    }
  }, [role, router, setAccountRole, setHasDeals, setLoading]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!editing) {
      initializedEditor.current = "";
      setForm(blank);
      return;
    }
    if (editing === "new") {
      if (initializedEditor.current !== editing) {
        initializedEditor.current = editing;
        setForm(sampleForm);
      }
      return;
    }
    const selected = deals.find((deal) => deal.id === editing);
    if (selected && initializedEditor.current !== editing) {
      initializedEditor.current = editing;
      setForm({ apartment: selected.apartment, ...parseAddress(selected.district), rent_amount: Number(selected.rent_amount), move_in: selected.move_in, current_stage: selected.current_stage, status: selected.status });
    }
  }, [deals, editing]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saveInFlight.current) return;
    saveInFlight.current = true;
    setMessage("");
    setBusy(true);
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) { router.replace("/auth"); return; }
      const updatingExistingDeal = Boolean(editing) && editing !== "new";
      const response = await fetch(updatingExistingDeal ? `/api/deals/${editing}` : "/api/deals", {
        method: updatingExistingDeal ? "PATCH" : "POST",
        headers: { Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ apartment: form.apartment, district: serializeAddress(form), rent_amount: form.rent_amount, move_in: form.move_in, current_stage: form.current_stage, status: form.status }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось сохранить сделку.");
      await load();
      router.replace(returnHref);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Не удалось сохранить данные.");
    } finally {
      saveInFlight.current = false;
      setBusy(false);
    }
  }

  function openEditor(deal?: DealRow) {
    router.push(`${editorBaseHref}&edit=${encodeURIComponent(deal?.id ?? "new")}`);
  }

  const emptyList = !editing && !loading && !message && deals.length === 0;

  return (
    <section className={`mx-auto w-full max-w-7xl ${emptyList ? "flex min-h-full flex-col" : ""}`}>
      {editing ? (
        loading ? <p aria-live="polite" className="py-10 text-center text-caption text-secondary">Загружаем сделку…</p> : editId !== "new" && !deals.some((deal) => deal.id === editing) ? (
          <p aria-live="polite" className="rounded-card bg-surface p-5 text-caption text-secondary">Не удалось найти эту сделку в вашем аккаунте.</p>
        ) : (
          <form className="grid gap-4 @md:grid-cols-2" id="deal-editor-form" onSubmit={save}>
            <label className="grid gap-1 text-caption">Название<input className={`${fieldClassName} mt-1`} maxLength={120} minLength={3} onChange={(e) => setForm({ ...form, apartment: e.target.value })} required value={form.apartment} /></label>
            <label className="grid gap-1 text-caption">Город и район<input className={fieldClassName} maxLength={44} minLength={2} onChange={(e) => setForm({ ...form, cityDistrict: e.target.value })} placeholder="Санкт-Петербург, Петроградский район" required value={form.cityDistrict} /></label>
            <label className="grid gap-1 text-caption @md:col-span-2">Улица, дом и квартира<input className={fieldClassName} maxLength={44} minLength={2} onChange={(e) => setForm({ ...form, streetAddress: e.target.value })} placeholder="Большая Пушкарская, дом 12, кв. 34" required value={form.streetAddress} /></label>
            <fieldset className="grid gap-1 text-caption @md:col-span-2">
              <legend>Этаж и площадь</legend>
              <div className="grid grid-cols-2 gap-3">
                <input aria-label="Этаж" className={fieldClassName} max={200} min={0} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="Этаж" required type="number" value={form.floor} />
                <input aria-label="Площадь в квадратных метрах" className={fieldClassName} max={10000} min={1} onChange={(e) => setForm({ ...form, area: e.target.value })} placeholder="Площадь, м²" required type="number" value={form.area} />
              </div>
            </fieldset>
            <label className="grid gap-1 text-caption">Аренда, ₽<input className={fieldClassName} max={100000000} min={1} onChange={(e) => setForm({ ...form, rent_amount: Number(e.target.value) })} required type="number" value={form.rent_amount} /></label>
            <label className="grid gap-1 text-caption">Дата заезда<input className={fieldClassName} onChange={(e) => setForm({ ...form, move_in: e.target.value })} required type="date" value={form.move_in} /></label>
            {message && <p aria-live="assertive" className="rounded-card bg-danger-bg p-3 text-caption text-danger @md:col-span-2">{message}</p>}
          </form>
        )
      ) : loading ? (
        <div role="status">
          <span className="sr-only">{role === "landlord" ? "Загружаем объявления…" : "Загружаем данные аренды…"}</span>
          <div aria-hidden="true" className="flex items-center gap-3 rounded-sheet bg-surface px-5 py-[23px] @lg:py-8">
            <div className="size-20 flex-none rounded-card deal-skeleton" />
            <div className="min-w-0 flex-1 space-y-2 pr-6">
              <div className="h-7 w-2/5 rounded-pill deal-skeleton" />
              <div className="h-5 w-3/4 rounded-control deal-skeleton" />
              <div className="h-3 w-full rounded-control deal-skeleton" />
            </div>
          </div>
        </div>
      ) : (
        <>
          {message ? <p aria-live="assertive" className="mt-4 rounded-card bg-danger-bg p-3 text-caption text-danger">{message}</p> : deals.length ? (
            <div className={role === "landlord" ? "grid gap-3" : "grid gap-3"}>
              {deals.map((currentDeal) => {
                const propertyAddress = parseAddress(currentDeal.district);
                const location = [propertyAddress.cityDistrict, propertyAddress.streetAddress, propertyAddress.floor && `${propertyAddress.floor} этаж`, propertyAddress.area && `${propertyAddress.area} м²`].filter(Boolean).join(" · ");
                const details = `${Number(currentDeal.rent_amount).toLocaleString("ru-RU")} ₽ в месяц, заезд ${formatMoveIn(currentDeal.move_in)}`;
                const badge = currentDeal.service_status === "not_connected"
                  ? "Сервис не подключён"
                  : currentDeal.service_status === "invited"
                    ? role === "landlord" ? "Ожидает подтверждения" : "Приглашение отправлено"
                    : currentDeal.current_stage === "contract" ? "Необходим договор" : stageLabels[currentDeal.current_stage] ?? statusLabels[currentDeal.status] ?? "Предстоящая аренда";
                const cardLabel = role === "landlord" ? "Объявление о квартире" : "Предстоящая аренда";
                const editLabel = role === "landlord" ? "Редактировать объявление" : "Редактировать предстоящую аренду";
                const counterparty = currentDeal.tenant_id
                  ? role === "landlord" ? "Арендатор · Анна Смирнова" : "Арендодатель · Игорь Петров"
                  : "";

                return (
                  <article aria-label={cardLabel} className="relative mx-auto flex w-full items-center gap-3 rounded-sheet bg-surface py-[23px] pl-[17px] pr-14 @md:px-6 @md:pr-16 @lg:py-8" key={currentDeal.id}>
                    <img alt="Интерьер квартиры" className="size-20 flex-none rounded-card object-cover" height={80} src="/assets/apartment-photo.png" width={80} />
                    <div className="min-w-0 flex-1">
                      <span className="inline-flex min-h-9 items-center rounded-pill bg-secondary-action px-6 text-button-small font-medium text-brand">{badge}</span>
                      <h2 className="break-words text-heading-small font-medium">{currentDeal.apartment}</h2>
                      {counterparty && <p className="text-caption text-secondary">{counterparty}</p>}
                      <p className="break-words text-caption text-secondary">{location} · {details}</p>
                    </div>
                    <button aria-label={editLabel} className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-pill bg-canvas text-secondary transition-colors hover:bg-secondary-action hover:text-brand focus-visible:outline-2 focus-visible:outline-brand @md:right-4 @md:top-4" onClick={() => openEditor(currentDeal)} title={editLabel} type="button">
                      <svg aria-hidden="true" className="size-5" fill="none" viewBox="0 0 24 24"><path d="m14.5 6.5 3 3M4 20l4.25-.85L19.1 8.3a2.12 2.12 0 0 0-3-3L5.25 16.15 4 20Z" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" /></svg>
                    </button>
                  </article>
                );
              })}
              {role === "tenant" && children}
            </div>
          ) : <section className="mx-auto my-auto flex min-h-[260px] w-full max-w-7xl flex-col items-center justify-center px-6 text-center @md:min-h-[320px] @lg:min-h-0 @lg:rounded-sheet @lg:bg-surface @lg:px-10 @lg:py-12">
            <img alt="" aria-hidden="true" className="size-[52px]" height={52} src="/assets/podgotovka.svg" width={52} />
            <h2 className="mt-2 whitespace-nowrap text-heading-large font-medium">{role === "landlord" ? "Объявлений нет" : "Аренды отсутствуют"}</h2>
            <p className="mt-2 max-w-[297px] text-caption text-secondary">{role === "landlord" ? "Здесь появятся ваши объекты и приглашения в Авито Контекст." : "Вернитесь в Авито Недвижимость, чтобы найти квартиру и начать новую аренду."}</p>
          </section>}
        </>
      )}
    </section>
  );
}
