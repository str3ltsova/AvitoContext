"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { emptyInspectionDraft, readInspectionDraft, saveInspectionDraft, type InspectionDraft, type InspectionEntry } from "@/lib/inspection-draft";

const rooms = [
  {
    id: "living",
    title: "Гостиная",
    shot: "Снимите комнату от входа, чтобы в кадр попали пол, стены и мебель.",
    condition: [
      { title: "Стены и пол", detail: "Посмотрите, нет ли пятен сырости, плесени и повреждений. Осмотрите пол рядом с мебелью и место под батареей." },
      { title: "Окно и дверь", detail: "Откройте и закройте их. Попробуйте режим проветривания и осмотрите стекло." },
      { title: "Свет и розетки", detail: "Включите свет. Посмотрите, плотно ли розетки держатся в стене." },
    ],
    inventory: [
      { title: "Диван", icon: "M4 13V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v4M5 18v2m14-2v2M4 18h16a2 2 0 0 0 2-2v-3a2 2 0 0 0-4 0v1H6v-1a2 2 0 0 0-4 0v3a2 2 0 0 0 2 2Z", detail: "Осмотрите обивку и проверьте, как он раскладывается, если есть механизм." },
      { title: "Журнальный стол", icon: "M3 9h18v5H3zM6 14v6m12-6v6", detail: "Осмотрите столешницу и проверьте, не шатается ли стол." },
      { title: "Торшер", icon: "M7 3h10l3 9H4l3-9ZM12 12v8m-4 1h8", detail: "Включите и выключите свет." },
    ],
    defect: { id: "floor", title: "Царапина на полу возле дивана", shot: "Снимите царапину крупным планом, затем покажите ее расположение относительно дивана." },
  },
  {
    id: "kitchen",
    title: "Кухня",
    shot: "Снимите общим планом кухонную мебель, мойку и технику.",
    condition: [
      { title: "Столешница и плитка", detail: "Осмотрите края и стыки, где чаще заметны сколы и вздутия." },
      { title: "Запахи и свет", detail: "Обратите внимание на запах сырости или канализации. Включите свет над рабочей зоной, если он есть." },
    ],
    inventory: [
      { title: "Холодильник", icon: "M6 3h12v18H6zM6 10h12M9 6v1m0 6v2", detail: "Проверьте, что холодильник и морозилка охлаждают, а дверца плотно закрывается." },
      { title: "Плита с духовкой", icon: "M4 4h16v16H4zM4 9h16M8 13h8v4H8zM8 6.5h.01m4 0h.01m4 0h.01", detail: "Вместе с арендодателем проверьте, что конфорки и духовка включаются." },
      { title: "Кухонный гарнитур и мойка", icon: "M3 11h18v3H3zM5 14v6h14v-6m-7 0v6m0-9V6a3 3 0 0 1 6 0v1", detail: "Откройте шкафы. Пустите воду и проверьте слив и трубы под мойкой." },
    ],
  },
  {
    id: "bathroom",
    title: "Ванная",
    shot: "Снимите ванную от входа, чтобы были видны сантехника, стены и пол.",
    condition: [
      { title: "Следы сырости", detail: "Осмотрите швы у ванны, углы и участки под трубами. Если есть пятна, уточните, устранили ли причину." },
      { title: "Запах из слива", detail: "Проверьте, нет ли стойкого запаха канализации у раковины и ванны." },
    ],
    inventory: [
      { title: "Ванна и душ", icon: "M3 12h18l-1 5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2l-1-5Zm2 0V6a3 3 0 0 1 6 0v1M6 19l-1 2m13-2 1 2", detail: "Проверьте температуру, цвет и запах воды. Переключите на душ и посмотрите, как уходит вода." },
      { title: "Раковина с тумбой", icon: "M3 11h18a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Zm9 0V6a3 3 0 0 1 6 0v1M9 16v4m6-4v4", detail: "Откройте кран и посмотрите, сухо ли под раковиной." },
      { title: "Унитаз", icon: "M4 4h6v9H4zM10 10h10v2a6 6 0 0 1-6 6h-3l-2 3H6v-4a5 5 0 0 0 4-5", detail: "Смойте воду и проверьте, нет ли протечек у основания." },
      { title: "Стиральная машина", icon: "M4 3h16v18H4zM4 8h16m-12-2h.01m3 0h.01M16 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z", detail: "Попросите арендодателя показать запуск и слив воды." },
    ],
    defect: { id: "tile", title: "Скол на плитке рядом с ванной", shot: "Снимите скол крупным планом, затем покажите плитку рядом с ванной общим планом." },
  },
];

const entryLabels = {
  evidence: "Фото или видео пункта",
  defect: "Зафиксировать дефект",
  mismatch: "Квартира не соответствует",
};
const warningIcon = "M12 9v4m0 4h.01M10.3 4.5a2 2 0 0 1 3.4 0l7.2 12.6a2 2 0 0 1-1.7 2.9H4.8a2 2 0 0 1-1.7-2.9z";
const plusIcon = "M12 5v14M5 12h14";
const cameraIcon = "M8 6l1-2h6l1 2h3a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3Zm7 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z";
type Editor = { kind: InspectionEntry["kind"]; itemId: string; title: string; shot?: string };

function InspectionIcon({ path, className = "size-5" }: { path: string; className?: string }) {
  return <svg aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" viewBox="0 0 24 24">
    <path d={path} />
  </svg>;
}

function InspectionMedia({ file }: { file: File }) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url) return null;
  return file.type.startsWith("video/")
    ? <video aria-label={file.name} className="max-h-40 w-full rounded-control bg-surface" controls preload="metadata" src={url} />
    : <img alt={file.name} className="max-h-40 w-full rounded-control bg-surface object-contain" loading="lazy" src={url} />;
}

function InspectionAttachments({ entries, disabled, onRemove }: {
  entries: InspectionEntry[];
  disabled: boolean;
  onRemove: (entry: InspectionEntry, index: number) => void;
}) {
  return <div className="grid gap-2">
    {entries.map((entry) => <div className="grid gap-2" key={entry.id}>
      {entry.text && <p className="whitespace-pre-wrap break-words text-caption text-secondary">{entry.text}</p>}
      {entry.files.length > 0 && <div className="grid grid-cols-2 gap-2">
        {entry.files.map((file, index) => <div className="grid content-start gap-1" key={index}>
          <InspectionMedia file={file} />
          <button
            aria-label={`Удалить ${file.name}`}
            className="flex min-h-9 items-center justify-center gap-1 rounded-control bg-canvas px-2 text-caption text-danger hover:bg-danger-bg disabled:opacity-60"
            disabled={disabled}
            onClick={() => onRemove(entry, index)}
            type="button"
          >
            <img alt="" className="size-4" height={16} src="/assets/trash.svg" width={16} />
            Удалить
          </button>
        </div>)}
      </div>}
    </div>)}
  </div>;
}

export function InspectionChecklist({ backHref, draftKey }: { backHref: string; draftKey: string }) {
  const [draft, setDraft] = useState(emptyInspectionDraft);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [formError, setFormError] = useState("");
  const [activeRoom, setActiveRoom] = useState(0);
  const [review, setReview] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void readInspectionDraft(draftKey)
      .then((saved) => { if (active) setDraft(saved ?? emptyInspectionDraft); })
      .catch(() => { if (active) setStorageError("Не удалось загрузить сохраненный осмотр."); })
      .finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [draftKey]);

  useEffect(() => {
    if (editor && !dialog.current?.open) dialog.current?.showModal();
  }, [editor]);

  async function save(next: InspectionDraft) {
    setSaving(true);
    setStorageError("");
    try {
      await saveInspectionDraft(draftKey, next);
      setDraft(next);
      return true;
    } catch {
      setStorageError("Не удалось сохранить данные осмотра. Проверьте, есть ли свободное место в браузере.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  function openEditor(next: Editor) {
    setFormError("");
    setEditor(next);
  }

  function selectRoom(index: number) {
    setActiveRoom(index);
    setReview(false);
    scrollArea.current?.scrollTo({ top: 0, behavior: "instant" });
  }

  function removeAttachment(entry: InspectionEntry, index: number) {
    const files = entry.files.filter((_, fileIndex) => fileIndex !== index);
    const entries = draft.entries.flatMap((current) => {
      if (current.id !== entry.id) return [current];
      return files.length || current.text ? [{ ...current, files }] : [];
    });
    const lostEvidence = entry.kind === "evidence" && !entries.some((current) =>
      current.kind === "evidence" && current.itemId === entry.itemId && current.files.length > 0
    );
    const checked = lostEvidence ? draft.checked.filter((id) => id !== entry.itemId) : draft.checked;
    void save({ checked, entries });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || saving) return;
    const form = new FormData(event.currentTarget);
    const files = form.getAll("media").filter((file): file is File => file instanceof File && file.size > 0);
    const text = String(form.get("comment") ?? "").trim();
    if (editor.kind !== "evidence" && !text) {
      setFormError("Добавьте описание.");
      return;
    }
    if ((editor.kind === "evidence" && !files.length) || files.some((file) => !/^(image|video)\//.test(file.type))) {
      setFormError("Выберите фото или видео.");
      return;
    }
    const entry = { id: crypto.randomUUID(), kind: editor.kind, itemId: editor.itemId, text, files };
    if (await save({ ...draft, entries: [...draft.entries, entry] })) dialog.current?.close();
    else setFormError("Не удалось сохранить запись. Проверьте свободное место и попробуйте еще раз.");
  }

  const evidenceByItem = Map.groupBy(draft.entries.filter(({ kind }) => kind === "evidence"), ({ itemId }) => itemId);
  const addedEntries = draft.entries.filter(({ kind }) => kind === "defect" || kind === "extra");
  const mismatches = draft.entries.filter(({ kind }) => kind === "mismatch");
  const overviewEntries = evidenceByItem.get("overview") ?? [];
  const hasEvidence = (id: string) => Boolean(evidenceByItem.get(id)?.some(({ files }) => files.length > 0));

  function renderEvidence(id: string, title: string, shot: string, reported = false) {
    const entries = evidenceByItem.get(id) ?? [];
    const hasMedia = entries.some(({ files }) => files.length > 0);
    const checked = draft.checked.includes(id);

    return <div className={`grid gap-2 rounded-sheet border p-3 ${reported ? "border-accent-red/25 bg-accent-red-subtle" : "bg-secondary-action " + (hasMedia ? "border-transparent" : "border-dashed border-brand/50")}`}>
      {reported && <p className="px-1 text-caption font-medium text-danger">Отмечено арендодателем</p>}
      <button
        className="flex min-h-12 w-full items-center gap-3 rounded-control text-left disabled:opacity-60"
        disabled={!ready || saving}
        onClick={() => openEditor({ kind: "evidence", itemId: id, title, shot })}
        type="button"
      >
        <span className={`grid size-10 shrink-0 place-items-center rounded-control bg-canvas ${hasMedia ? "text-success" : reported ? "text-danger" : "text-brand"}`}>
          <InspectionIcon path={hasMedia ? "m5 12 4 4L19 6" : reported ? warningIcon : cameraIcon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-heading-small leading-5 font-medium">{title}</span>
          <span className="mt-1 block text-caption text-disabled-text">{hasMedia ? "Фото или видео добавлено" : "Добавить фото или видео"}</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-canvas text-brand">
          <InspectionIcon className="size-4" path={plusIcon} />
        </span>
      </button>
      {entries.length > 0 && <details className="rounded-control px-2">
        <summary className="cursor-pointer py-2 text-caption text-disabled-text">Вложения и замечания</summary>
        <InspectionAttachments disabled={saving} entries={entries} onRemove={removeAttachment} />
      </details>}
      {reported && hasMedia && <button
        aria-pressed={checked}
        className="min-h-10 rounded-control bg-canvas px-3 text-body font-medium text-ink aria-pressed:text-success"
        disabled={!ready || saving}
        onClick={() => void save({
          ...draft,
          checked: checked ? draft.checked.filter((checkedId) => checkedId !== id) : [...draft.checked, id],
        })}
        type="button"
      >{checked ? "Сверено с описью" : "Подтвердить сверку"}</button>}
    </div>;
  }

  const pendingByRoom = rooms.map(({ id, defect }) => {
    const pending = [];
    if (!hasEvidence(id)) pending.push("Добавить общий вид комнаты");
    if (defect && !hasEvidence(defect.id)) pending.push("Снять замечание арендодателя");
    else if (defect && !draft.checked.includes(defect.id)) pending.push("Подтвердить сверку замечания");
    return pending;
  });
  const room = rooms[activeRoom];
  const nextRoom = rooms[activeRoom + 1];

  function advanceInspection() {
    if (nextRoom) {
      selectRoom(activeRoom + 1);
      return;
    }
    setReview(true);
    scrollArea.current?.scrollTo({ top: 0, behavior: "instant" });
  }

  return <section className="flex min-h-0 flex-1 flex-col" aria-labelledby="inspection-title">
    <header className="shrink-0 bg-canvas px-gutter pb-3 @md:px-8">
      <div className="mx-auto grid max-w-md gap-3">
        <div className="flex min-h-12 items-center justify-between">
          <Link aria-label="Назад к экрану «Сегодня день приемки»" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-control" href={backHref}>
            <img alt="" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />
          </Link>
          <button
            className="min-h-11 whitespace-nowrap rounded-control px-1 text-right text-caption leading-[14px]! font-medium text-danger transition-none! hover:scale-100! active:scale-100! disabled:opacity-60"
            disabled={!ready || saving}
            onClick={() => openEditor({ kind: "mismatch", itemId: "", title: entryLabels.mismatch })}
            type="button"
          >{entryLabels.mismatch}</button>
        </div>
        <div>
          <h1 className="text-heading-large font-medium" id="inspection-title">{review ? "Итоги осмотра" : "Осмотр квартиры"}</h1>
          {review && <p className="mt-1 text-body leading-5 text-secondary">Сверьте фото и замечания перед подписью акта.</p>}
        </div>
        {!review && <nav aria-label="Комнаты" className="relative grid grid-cols-3 rounded-full bg-surface p-1">
          <div className="pointer-events-none absolute inset-1" aria-hidden="true">
            <span className="block h-full w-1/3 rounded-full bg-primary motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-out" style={{ transform: `translateX(${activeRoom * 100}%)` }} />
          </div>
          {rooms.map(({ id, title }, index) => <button
            aria-current={index === activeRoom ? "step" : undefined}
            className={`relative min-h-10 rounded-full px-1 text-body font-medium hover:scale-100! active:scale-100! motion-reduce:transition-none! ${index === activeRoom ? "text-on-primary" : "text-ink"}`}
            key={id}
            onClick={() => selectRoom(index)}
            type="button"
          >{title}</button>)}
        </nav>}
      </div>
    </header>

    <div className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-4 pt-2 @md:px-8" ref={scrollArea}>
      <div className="mx-auto grid max-w-md gap-4">
        {storageError && <p className="text-caption text-danger" role="alert">{storageError}</p>}
        {review ? <section aria-label="Фото и замечания по комнатам" className="grid gap-3">
          {rooms.map(({ id, title, defect }, index) => {
            const pending = pendingByRoom[index];
            const shots = [{ id, title: "Общий вид комнаты" }, ...(defect ? [defect] : [])];
            return <div className="grid gap-2 rounded-sheet border border-line p-3" key={id}>
              <button className="flex min-h-10 items-start justify-between gap-3 rounded-control text-left" onClick={() => selectRoom(index)} type="button">
                <span className="min-w-0">
                  <span className="block text-heading-small font-medium">{title}</span>
                  <span className={`mt-1 block text-caption ${pending.length ? "text-disabled-text" : "text-success"}`}>{pending.length ? pending.join(". ") : "Фото и сверка сохранены"}</span>
                </span>
                <img alt="" className="mt-1 size-4 shrink-0" height={16} src="/assets/icon-chevron.svg" width={16} />
              </button>
              {shots.map(({ id: shotId, title: shotTitle }) => {
                const entries = evidenceByItem.get(shotId);
                return entries?.length ? <div className="grid gap-2 border-t border-line pt-2" key={shotId}>
                  <p className="text-caption font-medium">{shotTitle}</p>
                  <InspectionAttachments disabled={saving} entries={entries} onRemove={removeAttachment} />
                </div> : null;
              })}
            </div>;
          })}
        </section> : <section aria-label={room.title} className="grid gap-4" key={room.id}>
          <div className="grid gap-2" aria-label="Съемка" role="group">
            {room.defect && renderEvidence(room.defect.id, room.defect.title, room.defect.shot, true)}
            {renderEvidence(room.id, "Общий вид комнаты", room.shot)}
          </div>
          <section aria-labelledby="inventory-title" className="grid gap-1 rounded-sheet border border-line bg-canvas px-4 pt-3">
            <h2 className="text-heading-small font-medium" id="inventory-title">Опись</h2>
            <ul className="divide-y divide-line">
              {room.inventory.map(({ title, detail, icon }) => <li key={title}>
                <details className="group">
                  <summary className="flex! min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 rounded-control py-3 text-[15px] leading-5 [&::-webkit-details-marker]:hidden">
                    <InspectionIcon className="size-5 shrink-0 text-disabled-text" path={icon} />
                    <span className="min-w-0 flex-1">{title}</span>
                    <InspectionIcon className="size-4 shrink-0 text-disabled-text group-open:rotate-180" path="m6 9 6 6 6-6" />
                  </summary>
                  <p className="pb-3 pl-8 pr-6 text-caption text-disabled-text">{detail}</p>
                </details>
              </li>)}
            </ul>
            <details className="group border-t border-line">
              <summary className="flex! min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 rounded-control py-3 text-[15px] leading-5 font-medium text-brand [&::-webkit-details-marker]:hidden">
                <InspectionIcon className="size-5 shrink-0" path="M21 21l-5-5m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z" />
                <span className="min-w-0 flex-1">Что проверить в комнате</span>
                <InspectionIcon className="size-4 shrink-0 group-open:rotate-180" path="m6 9 6 6 6-6" />
              </summary>
              <dl className="grid gap-3 pb-3">
                {room.condition.map(({ title, detail }) => <div className="grid gap-1" key={title}>
                  <dt className="text-body font-medium">{title}</dt>
                  <dd className="text-caption text-disabled-text">{detail}</dd>
                </div>)}
              </dl>
            </details>
          </section>
        </section>}
        {mismatches.length > 0 && <details className="rounded-sheet bg-danger-bg p-3">
          <summary className="cursor-pointer text-body font-medium">{entryLabels.mismatch}</summary>
          <div className="mt-2"><InspectionAttachments disabled={saving} entries={mismatches} onRemove={removeAttachment} /></div>
        </details>}
        {overviewEntries.length > 0 && <section className="grid gap-3 rounded-sheet border border-line bg-canvas p-4 shadow-card">
          <h2 className="text-lg font-medium">Общий вид квартиры</h2>
          <InspectionAttachments disabled={saving} entries={overviewEntries} onRemove={removeAttachment} />
        </section>}
        {addedEntries.length > 0 && (review || addedEntries.some(({ itemId }) => !itemId || itemId === room.id)) && <section className="grid gap-3 rounded-sheet border border-line bg-canvas p-4 shadow-card">
          <h2 className="text-heading-small font-medium">Добавлено при осмотре</h2>
          {addedEntries.filter(({ itemId }) => review || !itemId || itemId === room.id).map((entry) => <div className="grid gap-1 border-t border-line pt-3" key={entry.id}>
            <p className="text-caption font-medium">{[rooms.find(({ id }) => id === entry.itemId)?.title, entry.kind === "defect" ? "Дефект" : "Пункт вне описи"].filter(Boolean).join(" · ")}</p>
            <InspectionAttachments disabled={saving} entries={[entry]} onRemove={removeAttachment} />
          </div>)}
        </section>}
      </div>
    </div>

    <div className="shrink-0 bg-canvas px-gutter pb-4 pt-3 @md:px-8">
      <div className="mx-auto grid w-full max-w-md gap-2">
        <button
          className="flex min-h-[52px] items-center justify-center rounded-button bg-primary px-4 text-body font-medium text-on-primary hover:bg-primary-pressed"
          onClick={review ? () => selectRoom(activeRoom) : advanceInspection}
          type="button"
        >
          {review ? "Вернуться к осмотру" : nextRoom ? "Перейти к следующей комнате" : "Посмотреть итоги"}
        </button>
        {!review && <button
          className="min-h-[52px] rounded-button bg-surface px-4 text-body font-medium text-ink hover:brightness-95 active:brightness-90 disabled:opacity-60"
          disabled={!ready || saving}
          onClick={() => openEditor({ kind: "defect", itemId: room.id, title: entryLabels.defect })}
          type="button"
        >{entryLabels.defect}</button>}
      </div>
    </div>

    <dialog
      aria-labelledby="inspection-editor-title"
      className="fixed inset-0 m-auto max-h-[85dvh] w-[calc(100%-32px)] max-w-[366px] overflow-y-auto rounded-sheet bg-canvas p-4 text-ink shadow-card backdrop:bg-black/50"
      onClose={() => setEditor(null)}
      ref={dialog}
    >
      {editor && <form className="grid gap-3" onSubmit={(event) => void submit(event)}>
        <h2 className="text-heading-small font-medium" id="inspection-editor-title">{editor.title}</h2>
        {editor.shot && <p className="rounded-control bg-secondary-action px-3 py-2 text-caption">{editor.shot}</p>}
        <label className="grid gap-1 text-body">
          {editor.kind === "evidence" ? "Замечание (необязательно)" : editor.kind === "mismatch" ? "Что не совпало?" : "Описание"}
          <textarea className="min-h-20 rounded-control border border-line p-2" maxLength={1000} name="comment" placeholder={editor.kind === "mismatch" ? "Например, другой адрес или квартира отличается от объявления" : editor.kind === "defect" ? "Напишите, где нашли дефект и что повреждено" : undefined} required={editor.kind !== "evidence"} />
        </label>
        <label className="grid gap-1 text-body">
          {editor.kind === "mismatch" ? "Фото или видео (необязательно)" : "Фото или видео"}
          <input accept="image/*,video/*" className="w-full text-caption file:mr-2 file:rounded-control file:border-0 file:bg-secondary-action file:px-3 file:py-2 file:font-medium file:text-brand" multiple name="media" required={editor.kind === "evidence"} type="file" />
        </label>
        {formError && <p className="text-caption text-danger" role="alert">{formError}</p>}
        <button className="min-h-11 rounded-button bg-primary px-4 text-on-primary" disabled={saving} type="submit">{saving ? "Сохраняем…" : "Сохранить"}</button>
        <button className="min-h-11 rounded-button bg-surface px-4 text-ink hover:brightness-95 active:brightness-90" disabled={saving} onClick={() => dialog.current?.close()} type="button">Отмена</button>
      </form>}
    </dialog>
  </section>;
}
