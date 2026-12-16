"use client";

import { openAssistant } from "@/components/rental-assistant";

import { clearInspectionDrafts } from "@/lib/inspection-draft";
import { fetchAccountApi } from "@/lib/account-api";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { ProfileAvatar } from "@/components/profile-avatar";
import type { ChatRole } from "@/lib/chat";
import { getActiveDealIdStorageKey, getContractReadyStorageKey, getContractSignatureNotificationStorageKey, getContractStageStorageKey } from "@/lib/contract-stage";

export function DealProfileMenu({ name, initials, accountMode, role, avatarSrc, avatarSize = 40 }: { name: string; initials: string; accountMode: boolean; role: ChatRole; avatarSrc?: string; avatarSize?: 32 | 40 }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0 });
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(accountMode ? true : null);
  const [resetBusy, setResetBusy] = useState(false);
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data }) => setIsSignedIn(Boolean(data.session)));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setIsSignedIn(Boolean(session)));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = rootRef.current?.querySelector("button");
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    setMenuPosition({ left: rect.left, top: rect.bottom + 4 });
  }, [open]);

  async function signOut() {
    setOpen(false);
    if (isSignedIn) await getSupabaseBrowserClient().auth.signOut();
    router.replace("/auth");
    router.refresh();
  }

  function stayOnScreen() {
    setOpen(false);
  }

  async function resetScenario() {
    const confirmed = window.confirm("Перезапустить сценарий с начала? У Анны не будет сделки, а объявления Игоря останутся доступными без сервиса.");
    if (!confirmed) return;

    setResetBusy(true);
    setResetError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }

      const response = await fetchAccountApi("/api/demo/reset", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось перезапустить сценарий.");

      await clearInspectionDrafts().catch(() => {});
      window.localStorage.removeItem(getContractStageStorageKey(accountMode));
      window.localStorage.removeItem(getContractReadyStorageKey(accountMode));
      window.localStorage.removeItem(getContractSignatureNotificationStorageKey(accountMode));
      window.localStorage.removeItem(getActiveDealIdStorageKey(accountMode));
      window.localStorage.removeItem("avito:contract-change-proposals");
      window.localStorage.removeItem("avito:contract-change-update");
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith("avito-moving-plan:")) window.localStorage.removeItem(key);
      }
      window.dispatchEvent(new Event("contract-change-update"));
      setOpen(false);
      window.location.replace(`/chat?state=success&role=${role}${accountMode ? "&account=1" : ""}`);
    } catch (error) {
      setResetError(error instanceof Error ? error.message : "Не удалось перезапустить сценарий.");
    } finally {
      setResetBusy(false);
    }
  }

  const menuItemClass = "w-full rounded-control px-3 py-2 text-left text-body font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand";

  return (
    <div className="relative flex min-w-0 items-center" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Профиль: ${name}`}
        className={`flex min-w-0 items-center rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${avatarSize === 32 ? "deal-home-profile-trigger gap-2" : "gap-0"}`}
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <ProfileAvatar initials={initials} size={avatarSize} src={avatarSrc ?? null} />
        <span className={avatarSize === 32 ? "deal-home-profile-name truncate" : "truncate text-heading-small font-medium"}>{name.split(" ")[0]}</span>
        <img alt="" aria-hidden="true" className="ml-1 size-6 flex-none" height={24} src={avatarSize === 32 ? "/assets/deal-home-chevron.svg" : "/assets/icon-chevron.svg"} width={24} />
      </button>
      {open && typeof document !== "undefined" && createPortal(
        <div className="fixed z-[100] w-[220px] min-w-0 rounded-card border border-line bg-canvas p-1 shadow-card" ref={menuRef} role="menu" style={menuPosition}>
          <button className={`${menuItemClass} text-ink`} onClick={stayOnScreen} role="menuitem" type="button">Настройки</button>
          <button className={`${menuItemClass} text-ink`} onClick={() => { setOpen(false); openAssistant(); }} role="menuitem" type="button">Поддержка</button>
          {accountMode && <button className={`${menuItemClass} text-ink`} disabled={resetBusy} onClick={() => void resetScenario()} role="menuitem" type="button">{resetBusy ? "Перезапускаем…" : "Перезапустить сценарий"}</button>}
          {resetError && <p aria-live="assertive" className="px-3 py-2 text-caption text-danger">{resetError}</p>}
          <div aria-hidden="true" className="my-1 border-t border-line" />
          <button className={`${menuItemClass} text-danger`} disabled={isSignedIn === null} onClick={() => void signOut()} role="menuitem" type="button">
            {isSignedIn === null ? "Проверяем аккаунт…" : isSignedIn ? "Выйти из аккаунта" : "Войти в аккаунт"}
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
