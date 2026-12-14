"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { normalizeRussianUiText } from "@/lib/ui-text";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import type { ChatRole } from "@/lib/chat";
import { ProfileAvatar } from "@/components/profile-avatar";
import { NoWidows } from "@/components/no-widows";
import { CONTRACT_AWAITING_SIGNATURE, getContractSignatureNotificationStorageKey, getContractStageStorageKey } from "@/lib/contract-stage";

type Notification = { id: string; deal_id?: string | null; kind: string; title: string; body: string; href: string; created_at: string; read_at: string | null };

async function getAccessToken() {
  const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
  return session?.access_token ?? null;
}

function loadNotifications(token: string) {
  return fetchAccountApi("/api/notifications", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
}

export function DealNotifications({ accountMode, role }: { accountMode: boolean; role: ChatRole }) {
  const [unread, setUnread] = useState(0);
  const href = `/notifications?role=${role}${accountMode ? "&account=1&mode=database" : ""}`;

  useEffect(() => {
    if (!accountMode) return;
    let active = true;
    const loadCount = async () => {
      try {
        const token = await getAccessToken();
        if (!token) return;
        const response = await loadNotifications(token);
        if (!response.ok) return;
        const result = await response.json() as { notifications?: Notification[]; unread_count?: number };
        const localNotice = role === "tenant" ? JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as Notification | null : null;
        const hasSavedSignatureNotice = (result.notifications ?? []).some((item) => item.kind === "signature_sent");
        const localUnread = localNotice && !localNotice.read_at && !hasSavedSignatureNotice ? 1 : 0;
        if (active) setUnread((result.unread_count ?? 0) + localUnread);
      } catch { /* The full notification screen reports loading errors. */ }
    };
    void loadCount();
    const timer = window.setInterval(loadCount, 15000);
    const refresh = () => { void loadCount(); };
    window.addEventListener("focus", refresh);
    window.addEventListener("deal-notification-update", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); window.removeEventListener("deal-notification-update", refresh); };
  }, [accountMode, role]);

  const warmNotifications = () => {
    if (!accountMode) return;
    void getAccessToken().then((token) => token ? loadNotifications(token) : undefined).catch(() => {});
  };

  return <Link aria-label={`Уведомления${unread ? `, непрочитанных: ${unread}` : ""}`} className="relative flex size-11 items-center justify-center rounded-control text-canvas" href={href} onFocus={warmNotifications} onPointerEnter={warmNotifications} prefetch>
    <img alt="" aria-hidden="true" className="size-7" height={28} src="/assets/deal-home-bell.svg" width={28} />
    {unread > 0 && <span aria-hidden="true" className="absolute right-1 top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-[#FF453A] px-1 text-[10px] font-semibold leading-4 text-white">{unread > 9 ? "9+" : unread}</span>}
  </Link>;
}

export function NotificationsScreen({ role, accountMode }: { role: ChatRole; accountMode: boolean }) {
  const [items, setItems] = useState<Notification[]>([]);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const [loading, setLoading] = useState(true);
  const unread = items.filter((item) => !item.read_at).length;
  const backHref = `/deal?state=success&role=${role}${accountMode ? "&account=1&mode=database" : ""}`;

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true);
    try {
      const token = await getAccessToken();
      if (!token) throw new Error("Войдите в аккаунт, чтобы открыть уведомления.");
      const response = await loadNotifications(token);
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось загрузить уведомления.");
      let notifications = (result.notifications ?? []) as Notification[];
      if (role === "tenant" && accountMode && !notifications.some((item) => item.kind === "signature_sent")) {
        const key = getContractSignatureNotificationStorageKey(accountMode);
        let localNotification = JSON.parse(window.localStorage.getItem(key) ?? "null") as Notification | null;
        if (!localNotification && window.localStorage.getItem(getContractStageStorageKey(accountMode)) === CONTRACT_AWAITING_SIGNATURE) {
          localNotification = {
            id: "local:signature_sent:account-1",
            kind: "signature_sent",
            title: "Договор отправлен на подписание",
            body: "Игорь отправил вам договор на подписание. Откройте его, чтобы ознакомиться.",
            href: "/contract?role=tenant&mode=database&account=1&step=document",
            created_at: new Date().toISOString(),
            read_at: null,
          };
          window.localStorage.setItem(key, JSON.stringify(localNotification));
        }
        if (localNotification) notifications = [localNotification, ...notifications];
      }
      setItems(notifications);
    } catch { setItems([]); }
    finally { setLoading(false); }
  }, [accountMode, role]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(true); }, 15000);
    const refresh = () => { void load(true); };
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [load]);

  useEffect(() => () => {
    if (!itemsRef.current.some((item) => !item.read_at)) return;
    const readAt = new Date().toISOString();
    const localNotice = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as Notification | null;
    if (localNotice && !localNotice.read_at) window.localStorage.setItem(getContractSignatureNotificationStorageKey(accountMode), JSON.stringify({ ...localNotice, read_at: readAt }));
    void getAccessToken().then((token) => {
      if (!token) return;
      return fetchAccountApi("/api/notifications", {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
        keepalive: true,
      });
    }).then((response) => {
      if (response?.ok) window.dispatchEvent(new Event("deal-notification-update"));
    }).catch(() => { /* Keep the notification screen responsive while leaving it. */ });
  }, [accountMode]);

  const markAllRead = async () => {
    if (!unread) return;
    try {
      const token = await getAccessToken();
      if (!token) throw new Error();
      const response = await fetchAccountApi("/api/notifications", { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ markAllRead: true }) });
      if (!response.ok) throw new Error();
      const readAt = new Date().toISOString();
      const localNotice = JSON.parse(window.localStorage.getItem(getContractSignatureNotificationStorageKey(accountMode)) ?? "null") as Notification | null;
      if (localNotice && !localNotice.read_at) window.localStorage.setItem(getContractSignatureNotificationStorageKey(accountMode), JSON.stringify({ ...localNotice, read_at: readAt }));
      setItems((current) => current.map((item) => item.read_at ? item : { ...item, read_at: readAt }));
      window.dispatchEvent(new Event("deal-notification-update"));
    } catch { await load(true); }
  };

  const openItem = async (item: Notification) => {
    if (!item.read_at) {
      try {
        const readAt = new Date().toISOString();
        if (item.id.startsWith("local:")) {
          window.localStorage.setItem(getContractSignatureNotificationStorageKey(accountMode), JSON.stringify({ ...item, read_at: readAt }));
          setItems((current) => current.map((notification) => notification.id === item.id ? { ...notification, read_at: readAt } : notification));
        } else {
          const token = await getAccessToken();
          if (token) await fetchAccountApi("/api/notifications", { method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ notificationId: item.id }), keepalive: true });
        }
      } catch { /* Navigation should still work if updating read state fails. */ }
    }
    window.dispatchEvent(new Event("deal-notification-update"));
  };

  return <div className="relative flex min-h-0 flex-1 flex-col bg-canvas text-ink">
    <header className="flex-none bg-canvas px-gutter pb-4 pt-2 @md:px-8">
      <div className="flex h-11 items-center justify-between">
        <Link aria-label="Назад" className="flex size-11 items-center text-ink" href={backHref} prefetch><img alt="" className="size-6" src="/assets/icon-back.svg" /></Link>
        <button className="text-[14px] font-medium text-[#9299A2]" disabled={!unread} onClick={markAllRead} type="button">Отметить все прочитанным</button>
      </div>
      <h1 className="mt-3 text-heading-large font-medium">Уведомления</h1>
    </header>
    <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter py-4 @md:px-8">
      {loading && <div aria-label="Загружаем уведомления" className="grid gap-3" role="status">{[0, 1, 2].map((item) => <div aria-hidden="true" className="h-24 animate-pulse rounded-sheet bg-surface" key={item} />)}</div>}
      <div className="grid gap-2">{items.map((item) => <Link className={`block rounded-[16px] border border-line p-4 shadow-card transition-colors hover:bg-surface ${item.read_at ? "bg-canvas" : "bg-[#F5F8FF]"}`} href={item.href} key={item.id} onNavigate={() => { void openItem(item); }}>
        <div className="flex items-start gap-3"><ProfileAvatar initials={role === "landlord" ? "АС" : "ИП"} size={40} src={role === "landlord" ? "/assets/avatar-anna.jpg" : "/assets/avatar-tenant.png"} /><span className="min-w-0 flex-1">{!item.read_at && <span className="mb-1 inline-flex rounded-pill bg-[#EEF4FF] px-2 py-1 text-[11px] font-medium leading-4 text-brand">Новое</span>}<h2 className="text-heading-small font-medium text-[#333333]"><NoWidows>{normalizeRussianUiText(item.title)}</NoWidows></h2><span className="mt-1 block text-[12px] leading-4 text-[#9299A2]">{normalizeRussianUiText(item.body)}</span><time className="mt-3 block text-[12px] text-[#9299A2]" dateTime={item.created_at}>{formatNotificationTime(item.created_at)}</time></span><img alt="" aria-hidden="true" className="size-5 flex-none" src="/assets/icon-chevron.svg" /></div>
      </Link>)}</div>
      {!loading && <section aria-label="Что дальше" className="mt-3 flex items-center gap-3 rounded-sheet bg-canvas p-4 shadow-card">
        <span className="flex size-10 flex-none items-center justify-center rounded-control bg-surface text-ink"><BellOutline /></span>
        <div className="min-w-0"><h2 className="text-[16px] font-medium leading-5 text-[#333333]">Что дальше</h2><p className="mt-1 text-[12px] leading-4 text-[#9299A2]">Здесь можно следить за этапами сделки. Сообщим вам, когда статус изменится.</p></div>
      </section>}
    </main>
    {!accountMode && <p className="flex-none border-t border-line px-gutter py-3 text-[12px] text-secondary">Для общих уведомлений подключите аккаунт.</p>}
  </div>;
}

function formatNotificationTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return value;
  const now = new Date();
  const time = new Intl.DateTimeFormat("ru-RU", { hour: "2-digit", minute: "2-digit" }).format(date);
  const sameDay = date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (sameDay) return `Сегодня, ${time}`;
  if (date.getFullYear() === yesterday.getFullYear() && date.getMonth() === yesterday.getMonth() && date.getDate() === yesterday.getDate()) return `Вчера, ${time}`;
  const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }).format(date);
  return `${dateLabel}, ${time}`;
}

function BellOutline() {
  return <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24"><path d="M9.14314 17.0818C10.0799 17.1929 11.0332 17.25 11.9998 17.25C12.9666 17.25 13.92 17.1928 14.8569 17.0817C16.7514 16.857 18.5783 16.4116 20.3111 15.7719C18.8743 14.177 17.9998 12.0656 17.9998 9.75V9.04919C17.9999 9.03281 18 9.01641 18 9C18 5.68629 15.3137 3 12 3C8.68629 3 6 5.68629 6 9L5.9998 9.75C5.9998 12.0656 5.12527 14.177 3.68848 15.7719C5.4214 16.4116 7.24843 16.857 9.14314 17.0818ZM14.8569 17.0817C14.9498 17.3711 15 17.6797 15 18C15 19.6569 13.6569 21 12 21C10.3431 21 9 19.6569 9 18C9 17.6797 9.05019 17.3712 9.14314 17.0818" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg>;
}
