"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function DealProfileMenu({ name, initials, accountMode, avatarSrc }: { name: string; initials: string; accountMode: boolean; avatarSrc?: string }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(accountMode ? true : null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data }) => setIsSignedIn(Boolean(data.session)));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setIsSignedIn(Boolean(session)));
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsideClick(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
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

  async function signOut() {
    setOpen(false);
    if (isSignedIn) await getSupabaseBrowserClient().auth.signOut();
    router.replace("/auth");
    router.refresh();
  }

  function stayOnScreen() {
    setOpen(false);
  }

  const menuItemClass = "w-full rounded-control px-3 py-2 text-left text-body font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand";

  return (
    <div className="relative flex min-w-0 items-center" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Профиль: ${name}`}
        className="flex min-w-0 items-center gap-0 rounded-control text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        <span aria-hidden="true" className="relative mr-3 flex size-10 flex-none items-center justify-center overflow-hidden rounded-full bg-secondary-action text-button font-medium text-brand">
          {avatarSrc ? (
            avatarSrc.endsWith("avatar-anna.jpg") ? (
              <img alt="" className="absolute left-[-22px] top-[-16px] h-[99px] w-[84px] max-w-none" height={99} src={avatarSrc} width={84} />
            ) : (
              <img alt="" className="size-full object-cover" height={40} src={avatarSrc} width={40} />
            )
          ) : initials}
        </span>
        <span className="truncate text-heading-small font-medium">{name.split(" ")[0]}</span>
        <img alt="" aria-hidden="true" className="ml-1 size-6 flex-none" height={24} src="/assets/icon-chevron.svg" width={24} />
      </button>
      {open && (
        <div className="absolute left-0 top-full z-30 mt-1 w-[200px] min-w-0 rounded-card border border-line bg-canvas p-1 shadow-card" role="menu">
          <button className={`${menuItemClass} text-ink`} onClick={stayOnScreen} role="menuitem" type="button">Настройки</button>
          <button className={`${menuItemClass} text-ink`} onClick={stayOnScreen} role="menuitem" type="button">Поддержка</button>
          <div aria-hidden="true" className="my-1 border-t border-line" />
          <button className={`${menuItemClass} text-danger`} disabled={isSignedIn === null} onClick={() => void signOut()} role="menuitem" type="button">
            {isSignedIn === null ? "Проверяем аккаунт…" : isSignedIn ? "Выйти из аккаунта" : "Войти в аккаунт"}
          </button>
        </div>
      )}
    </div>
  );
}
