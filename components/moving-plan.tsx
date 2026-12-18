"use client";

import { InspectionChecklist } from "@/components/inspection-checklist";
import Link from "next/link";
import { HandoverPhotoCarousel } from "@/components/handover-photo-carousel";
import { fetchAccountApi } from "@/lib/account-api";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useRentalAccount } from "@/components/rental-tab-content";
import { useEffect, useState, type FormEvent } from "react";
import type { ChatRole } from "@/lib/chat";
import { RentalInfoPanel } from "@/components/rental-info-panel";
import { canOpenHandover, formatMoveInDate } from "@/lib/deal";

const stages = [
  ["За неделю", "Согласуйте дату заезда, подготовьте договор и выберите способ перевозки вещей."],
  ["Накануне", "Подтвердите время встречи, соберите вещи на первый день и уточните, где разгружать вещи."],
  ["В день заезда", "Сверьте квартиру с описью, сфотографируйте показания счетчиков, подпишите акт и получите ключи."],
  ["После заезда", "Сохраните договор, акт и подтверждения оплаты. Запишите контакты собственника и управляющей компании."],
];

const movingEvents = [
  { offset: -7, title: "Организовать перевозку", description: "Выберите, как перевезти вещи, и согласуйте время с перевозчиком.", icon: null },
  { offset: -1, title: "Подготовиться к заезду", description: "Подтвердите время встречи с Игорем и соберите вещи на первый день.", icon: "/assets/footer-documents.svg" },
  { offset: 0, title: "Принять квартиру и получить ключи", description: "Сверьте опись, снимите показания счетчиков и подпишите акт с Игорем.", icon: "/assets/service-key.png" },
  { offset: 1, title: "Сохранить документы", description: "Сохраните акт и подтверждение оплаты. Запишите контакты управляющей компании.", icon: "/assets/footer-documents.svg" },
] as const;

const weekdayFormat = new Intl.DateTimeFormat("ru-RU", { weekday: "short", timeZone: "UTC" });

const handoverTips = [
  {
    title: "Сверьте адрес и квартиру",
    text: "Сравните адрес с договором, а комнаты — с объявлением. Начните осмотр вместе с арендодателем.",
    icon: "M20 20l-5-5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  },
  {
    title: "Проверьте, как все работает",
    text: "Откройте окна и двери, включите свет и технику, проверьте воду и слив. Сверьте вещи с описью.",
    icon: "M6 3h8l5 5v13H6zM14 3v5h5M9 12h7M9 16h5",
  },
  {
    title: "Сохраните фото и замечания",
    text: "Снимите комнаты и повреждения. Перед подписью сверьте записи с актом, а при передаче ключей проверьте замки.",
    icon: "M10.3 4.5a2 2 0 0 1 3.4 0l7.2 12.6a2 2 0 0 1-1.7 2.9H4.8a2 2 0 0 1-1.7-2.9zM12 9v4m0 3h.01",
  },
] as const;

function MovingTimeline({ moveIn, apartment, dealHref, photo, handoverDay, onHandover, starting }: { moveIn?: string; apartment?: string; dealHref: string; photo?: string; handoverDay: boolean; onHandover?: () => void; starting: boolean }) {
  const moveInDate = formatMoveInDate(moveIn);
  if (!moveInDate) return <p className="text-body text-secondary">События появятся, когда будет назначена дата заезда.</p>;

  const start = new Date(`${moveIn}T00:00:00Z`);
  const dateForOffset = (offset: number) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + offset);
    return date;
  };
  const firstDate = dateForOffset(movingEvents[0].offset).toISOString().slice(0, 10);
  const lastDate = dateForOffset(movingEvents[movingEvents.length - 1].offset).toISOString().slice(0, 10);
  return <section aria-label="График переезда" className="grid gap-5">
    <article className="overflow-hidden rounded-sheet border border-line bg-canvas shadow-card">
      <div className="px-2 pt-2">
        <img alt="Интерьер квартиры" className={`mx-auto block h-auto w-full rounded-control ${photo ? "" : "max-w-[344px]"}`} height={photo ? undefined : 230} src={photo || "/assets/apartment-photo.png"} width={photo ? undefined : 344} />
      </div>
      <div className="grid gap-3 p-4">
        <div>
          <h2 className="text-heading-small font-medium">{apartment || "Однокомнатная квартира"}</h2>
          <p className="mt-1 text-caption text-secondary">Санкт-Петербург, Лесная улица, д. 8, кв. 24</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
          <p className="text-caption text-secondary">
            С <time dateTime={firstDate}>{formatMoveInDate(firstDate)}</time> по <time dateTime={lastDate}>{formatMoveInDate(lastDate)}</time>
          </p>
          <Link className="inline-flex min-h-11 items-center justify-center rounded-control bg-neutral-action px-3 text-caption font-medium text-ink focus-visible:outline-2 focus-visible:outline-brand" href={dealHref} prefetch>Открыть сделку</Link>
        </div>
      </div>
    </article>
    <ol className="grid auto-rows-fr gap-3">
      {movingEvents.map(({ offset, title, description, icon }) => {
        const date = dateForOffset(offset);
        const isoDate = date.toISOString().slice(0, 10);
        const isMoveInDay = offset === 0;
        const isCurrent = offset === (handoverDay ? 0 : -7);
        const dateLabel = `${formatMoveInDate(isoDate)}${isMoveInDay ? ", день приемки" : ""}`;
        return <li className="relative grid grid-cols-[38px_minmax(0,1fr)] gap-2 before:absolute before:bottom-[-24px] before:left-[19px] before:top-12 before:w-px before:bg-line last:before:hidden" key={offset}>
          <div className="relative z-10 grid self-start justify-items-center gap-1 bg-canvas pt-3 text-caption capitalize text-secondary">
            {weekdayFormat.format(date)}
            {isMoveInDay && onHandover ? (
              <button aria-label={`Запустить день приемки: ${dateLabel}`} className="grid size-8 place-items-center rounded-full bg-secondary-action font-medium text-brand" disabled={starting} onClick={onHandover} type="button">{date.getUTCDate()}</button>
            ) : (
              <time aria-current={isCurrent ? "date" : undefined} aria-label={dateLabel} className={`grid size-8 place-items-center rounded-full font-medium ${isCurrent ? "bg-brand text-white" : "bg-surface text-ink"}`} dateTime={isoDate}>{date.getUTCDate()}</time>
            )}
          </div>
          <article className={`flex h-[112px] rounded-sheet bg-canvas shadow-card ring-1 ${isMoveInDay ? "ring-brand/30" : "ring-line"}`}>
            <span aria-hidden="true" className={`grid size-[112px] flex-none place-items-center overflow-hidden rounded-control ${isMoveInDay ? "bg-secondary-action" : "bg-surface"}`}>
              {icon ? <img alt="" className={isMoveInDay ? "size-4/5 object-contain" : "size-9"} src={icon} />
                : <svg className="size-6 text-ink" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6"><path d="M3 5h11v12H3zM14 9h4l3 4v4h-7" /><circle cx="7" cy="18" r="2" fill="var(--color-surface)" /><circle cx="18" cy="18" r="2" fill="var(--color-surface)" /></svg>}
            </span>
            <div className="min-w-0 self-center px-3 py-2">
              <h3 className="text-body font-medium">
                {isMoveInDay && onHandover
                  ? <button className="text-left text-brand" disabled={starting} onClick={onHandover} type="button">{starting ? "Запускаем приемку…" : title}</button>
                  : title}
              </h3>
              <p className="mt-1 text-caption text-secondary">{description}</p>
            </div>
          </article>
        </li>;
      })}
    </ol>
  </section>;
}

const transportOptions = [
  { id: "luggage", name: "Чемодан", description: "Для небольшого объема. Вещи едут с вами. Проверьте нормы багажа." },
  { id: "shipping", name: "Почта или доставка", description: "Для коробок. Уточните сроки, упаковку и ограничения." },
  { id: "movers", name: "Перевозчик", description: "Для мебели и большого объема. Уточните стоимость, погрузку и страховку." },
] as const;

type Item = { id: string; label: string; checked: boolean };
type Plan = { items: Item[]; transport: string };
const initialPlan: Plan = {
  items: [
    { id: "documents", label: "Документы и договор", checked: false },
    { id: "essentials", label: "Вещи на первый день", checked: false },
    { id: "charger", label: "Зарядка и необходимые лекарства", checked: false },
  ],
  transport: "",
};

function isPaidDeal(deal: { contract_status?: string; current_stage?: string }) {
  return deal.contract_status === "signed" && ["move", "acceptance", "house"].includes(deal.current_stage ?? "");
}

export function MovingPlan({ accountMode, handoverView = false, inspectionView = false, role }: { accountMode: boolean; handoverView?: boolean; inspectionView?: boolean; role: ChatRole }) {
  const [storageKey, setStorageKey] = useState<string | null>(null);
  const [plan, setPlan] = useState<Plan>(initialPlan);
  const [itemName, setItemName] = useState("");
  const [ready, setReady] = useState(false);
  const [openSection, setOpenSection] = useState<"checklist" | "transport" | null>(null);
  const account = useRentalAccount();
  const [starting, setStarting] = useState(false);
  const [handoverError, setHandoverError] = useState("");
  const [startedDealId, setStartedDealId] = useState<string | null>(null);
  const paidDeal = account?.selectedDealId
    ? account.deals.find((deal) => deal.id === account.selectedDealId)
    : account?.deals.find(isPaidDeal);
  const hasPaidDeal = account?.role === role && paidDeal && isPaidDeal(paidDeal);

  const handoverDay = Boolean(hasPaidDeal && (paidDeal.current_stage === "acceptance" || startedDealId === paidDeal.id));
  const dealParam = paidDeal ? `&deal=${encodeURIComponent(paidDeal.id)}` : "";
  const dealHref = `/deal?state=success&role=tenant${accountMode ? "&account=1&mode=database" : ""}${dealParam}`;
  const handoverHref = `/plan?role=tenant&account=1&view=handover${dealParam}`;

  async function startHandover() {
    if (!paidDeal || starting || handoverDay) return;
    setStarting(true);
    setHandoverError("");
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) throw new Error("Войдите в аккаунт Анны.");
      const response = await fetchAccountApi(`/api/deals/${encodeURIComponent(paidDeal.id)}/handover`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "Не удалось запустить приемку.");
      setStartedDealId(paidDeal.id);
    } catch (error) {
      setHandoverError(error instanceof Error ? error.message : "Не удалось запустить приемку.");
    } finally {
      setStarting(false);
    }
  }

  useEffect(() => {
    let key = accountMode ? (account ? `avito-moving-plan:${account.userId}` : null) : `avito-moving-plan:demo:${role}`;
    let saved = initialPlan;
    try {
      const stored = key ? localStorage.getItem(key) : null;
      if (stored) {
        const value = JSON.parse(stored) as Plan | null;
        if (Array.isArray(value?.items) && typeof value.transport === "string") saved = value;
      }
    } catch {
      key = null;
    }
    setPlan(saved);
    setStorageKey(key);
    setReady(true);
  }, [account, accountMode, role]);

  function updatePlan(next: Plan) {
    setPlan(next);
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setStorageKey(null);
    }
  }

  function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const label = itemName.trim();
    if (!label) return;
    updatePlan({ ...plan, items: [...plan.items, { id: crypto.randomUUID(), label, checked: false }] });
    setItemName("");
  }

  const checkedCount = plan.items.filter(({ checked }) => checked).length;

  if (accountMode && !hasPaidDeal) {
    return <div className="flex flex-1 items-center justify-center">
      <RentalInfoPanel
        description={role === "landlord" ? "План переезда появится после согласования даты заезда с арендатором." : "План переезда появится после согласования договора и даты заезда."}
        icon="/assets/empty-plan.svg"
        title="Планов пока нет"
      />
    </div>;
  }

  if (accountMode && role === "tenant" && handoverView) {
    if (!handoverDay) return <p className="p-5 text-secondary">День приемки еще не начался.</p>;
    if (inspectionView && account && paidDeal) {
      const draftKey = `${account.userId}:${paidDeal.id}`;
      return <InspectionChecklist backHref={handoverHref} draftKey={draftKey} key={draftKey} />;
    }

    return <section aria-labelledby="handover-intro-title" className="flex min-h-0 flex-1 flex-col">
      <div className="no-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto px-gutter py-4 @md:px-8">
        <div className="mx-auto my-auto grid w-full max-w-md shrink-0 gap-5">
          <HandoverPhotoCarousel />
          <div className="text-center">
            <h1 className="text-heading-large font-medium" id="handover-intro-title">Сегодня день приемки</h1>
            <p className="mx-auto mt-2 max-w-[320px] text-body text-secondary">Осмотрите квартиру вместе с арендодателем перед подписанием акта</p>
          </div>
          <ol className="grid gap-3 rounded-sheet border border-line bg-canvas p-4 shadow-card">
            {handoverTips.map(({ title, text, icon }) => <li className="flex items-start gap-3" key={title}>
              <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-control bg-surface">
                <svg className="size-5 text-[#526678]" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7" viewBox="0 0 24 24">
                  <path d={icon} />
                </svg>
              </span>
              <div className="min-w-0">
                <h2 className="connect-feature-title text-ink">{title}</h2>
                <p className="mt-0.5 text-caption text-secondary">{text}</p>
              </div>
            </li>)}
          </ol>
        </div>
      </div>
      <div className="mx-auto grid w-full max-w-[402px] flex-none gap-2 bg-canvas px-gutter pb-4 pt-2">
        <Link className="flex min-h-[52px] items-center justify-center rounded-button bg-primary px-4 text-on-primary" href={`${handoverHref}&step=inspection`}>Начать осмотр</Link>
        <Link className="flex min-h-[52px] items-center justify-center rounded-button bg-neutral-action px-4 text-ink hover:bg-neutral-action-pressed" href={dealHref}>Вернуться на главную</Link>
      </div>
    </section>;
  }

  if (accountMode && role === "landlord") {
    const date = formatMoveInDate(paidDeal?.move_in);
    return <section id="handover" className="grid gap-3 rounded-sheet border border-line p-4">
      {!handoverView && <h2 className="text-heading-small font-medium">Приемка квартиры</h2>}
      {date && <p className="text-body">Дата переезда: {date}</p>}
      {canOpenHandover(paidDeal?.move_in)
        ? <p className="text-body text-secondary">Сверьте состояние квартиры и опись с Анной, подпишите акт приема-передачи и передайте ключи.</p>
        : <p className="text-body text-secondary">{date ? "Приемка откроется в день переезда." : "Дата приемки пока не назначена."}</p>}
    </section>;
  }

  return (
    <div className="space-y-6">
      {role === "tenant" && <div className="grid grid-cols-2 gap-2">
        {([["checklist", "Личный чек-лист"], ["transport", "Перевозка вещей"]] as const).map(([id, label]) => <button
          aria-controls={`moving-plan-${id}`}
          aria-expanded={openSection === id}
          className={`flex min-h-[104px] min-w-0 flex-col items-start justify-start gap-3 rounded-sheet border p-4 text-left focus-visible:outline-2 focus-visible:outline-brand ${openSection === id ? "border-brand/30 bg-secondary-action text-brand" : "border-line bg-canvas text-ink hover:bg-surface"}`}
          key={id}
          onClick={() => setOpenSection((current) => current === id ? null : id)}
          type="button"
        >
          <span aria-hidden="true" className="size-6 shrink-0 bg-current mask-contain mask-center mask-no-repeat" style={{ maskImage: id === "checklist" ? "url(/assets/footer-documents.svg)" : "url(/assets/footer-plan.svg)" }} />
          <span className="deal-home-feature-title">{label}</span>
        </button>)}
      </div>}
      {role !== "tenant" && <section className="overflow-hidden rounded-large bg-surface">
        <div className="relative flex min-h-23 items-center justify-between overflow-hidden bg-accent-purple-subtle px-4 py-4">
          <h2 className="relative z-10 max-w-36 text-heading-small font-medium">До и после заезда</h2>
          <img alt="" className="pointer-events-none absolute -right-2 -top-5 w-32 object-contain" src="/assets/service-house.png" />
        </div>
        <ol className="space-y-3 px-4 py-4">
          {stages.map(([time, description]) => (
            <li className="relative pl-6 before:absolute before:left-[5px] before:top-4 before:h-full before:w-px before:bg-accent-purple/25 last:before:hidden" key={time}>
              <span aria-hidden="true" className="absolute left-0 top-1 size-3 rounded-pill border-2 border-accent-purple bg-surface" />
              <h3 className="text-body font-medium leading-5">{time}</h3>
              <p className="mt-0.5 text-body leading-5 text-secondary">{description}</p>
            </li>
          ))}
        </ol>
      </section>}
      <section hidden={role === "tenant" && openSection !== "checklist"} id="moving-plan-checklist">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-heading-small font-medium">Что взять с собой</h2>
          <p className="rounded-pill bg-accent-green-subtle px-2.5 py-1 text-caption text-success" aria-live="polite">
            {checkedCount} из {plan.items.length} собрано
          </p>
        </div>
        <div aria-hidden="true" className="mb-3 h-1.5 overflow-hidden rounded-pill bg-surface">
          <div className="h-full rounded-pill bg-accent-green motion-safe:transition-[width]" style={{ width: `${100 * checkedCount / plan.items.length}%` }} />
        </div>
        <fieldset className="grid divide-y divide-line rounded-sheet border border-line px-3 py-1" disabled={!ready}>
          <legend className="sr-only">Личный чек-лист</legend>
          {plan.items.map((item) => (
            <label className="flex! min-h-11 cursor-pointer items-center gap-3 px-1 py-2 text-body" key={item.id}>
              <input
                checked={item.checked}
                className="size-5! shrink-0 accent-brand p-0!"
                onChange={(event) => updatePlan({ ...plan, items: plan.items.map((entry) => (
                  entry.id === item.id ? { ...entry, checked: event.target.checked } : entry
                )) })}
                type="checkbox"
              />
              <span className={`break-words ${item.checked ? "text-secondary line-through" : ""}`}>{item.label}</span>
            </label>
          ))}
        </fieldset>
        <form className="mt-2 flex gap-2" onSubmit={addItem}>
          <input aria-label="Новый пункт" className="min-w-0 flex-1 rounded-control bg-surface px-3 text-body" disabled={!ready} maxLength={100} onChange={(event) => setItemName(event.target.value)} placeholder="Добавить свою вещь" required value={itemName} />
          <button className="min-h-11 rounded-button bg-neutral-action px-4 text-button-small font-medium text-ink disabled:opacity-60" disabled={!ready} type="submit">Добавить</button>
        </form>
        {ready && !storageKey && <p className="mt-2 text-caption text-secondary">Изменения доступны до закрытия страницы.</p>}
      </section>
      <section hidden={role === "tenant" && openSection !== "transport"} id="moving-plan-transport">
      <fieldset className="grid gap-2" disabled={!ready}>
        <legend className="mb-3 text-heading-small font-medium">Как перевезти вещи</legend>
        {transportOptions.map(({ id, name, description }) => (
          <label className={`flex! cursor-pointer items-start gap-3 rounded-sheet border p-3 transition-colors ${plan.transport === id ? "border-brand bg-secondary-action" : "border-line hover:bg-surface"}`} key={id}>
            <input checked={plan.transport === id} className="mt-0.5 size-5! shrink-0 accent-brand p-0!" name="transport" onChange={() => updatePlan({ ...plan, transport: id })} type="radio" value={id} />
            <span className="flex-1">
              <span className="block text-body font-medium leading-5">{name}</span>
              <span className="block text-caption text-secondary">{description}</span>
            </span>
          </label>
        ))}
        <p className="mt-1 text-caption text-secondary">Выбранный способ сохраняется в плане. Для почты и перевозчика заказ оформляется у выбранной службы.</p>
      </fieldset>
      </section>
      {handoverError && <p className="text-caption text-danger" role="alert">{handoverError}</p>}
      {handoverDay && role === "tenant" && <Link className="flex min-h-[52px] items-center justify-center rounded-button bg-primary px-4 text-on-primary" href={handoverHref} prefetch>Приемка квартиры</Link>}
      {role === "tenant" && <MovingTimeline
        apartment={paidDeal?.apartment}
        photo={paidDeal?.photo_urls?.[0]}
        dealHref={dealHref}
        handoverDay={handoverDay}
        onHandover={hasPaidDeal && paidDeal.current_stage === "move" && !handoverDay ? () => void startHandover() : undefined}
        starting={starting}
        moveIn={accountMode ? paidDeal?.move_in : "2026-11-20"}
      />}
    </div>
  );
}
