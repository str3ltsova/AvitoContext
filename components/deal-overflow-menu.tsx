"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function DealOverflowMenu({ accountMode }: { accountMode: boolean }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState<boolean | null>(accountMode ? true : null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    void supabase.auth.getSession().then(({ data }) => {
      setIsSignedIn(Boolean(data.session));
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsSignedIn(Boolean(session));
    });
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

  async function handleAction() {
    setOpen(false);
    if (isSignedIn) await getSupabaseBrowserClient().auth.signOut();
    router.replace("/auth");
    router.refresh();
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Дополнительные действия"
        className="flex h-11 w-11 items-center justify-center rounded-control text-title leading-none text-secondary transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
        onClick={() => setOpen((current) => !current)}
        type="button"
      >
        •••
      </button>
      {open && (
        <div
          className="absolute right-0 top-full z-30 mt-1 min-w-48 rounded-card border border-line bg-canvas p-1 shadow-card"
          role="menu"
        >
          <button
            className={`w-full rounded-control px-3 py-2 text-left text-button font-medium transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand ${isSignedIn ? "text-danger" : "text-ink"}`}
            onClick={() => void handleAction()}
            role="menuitem"
            disabled={isSignedIn === null}
            type="button"
          >
            {isSignedIn === null ? "Проверяем аккаунт…" : isSignedIn ? "Выйти из аккаунта" : "Войти в аккаунт"}
          </button>
        </div>
      )}
    </div>
  );
}
