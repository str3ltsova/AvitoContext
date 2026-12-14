"use client";

import { fetchAccountApi } from "@/lib/account-api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ChatRole } from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";
import { getActiveDealIdStorageKey } from "@/lib/contract-stage";

const buttonClass = "connect-service-button flex min-h-[52px] w-full cursor-pointer items-center justify-center rounded-button bg-primary px-6 py-4 text-button-primary leading-4 font-normal text-on-primary transition-colors hover:bg-primary-pressed active:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export function ConnectServiceButton({ href, role, accountMode, onConnected, label = "Подключить сервис" }: { href: string; role: ChatRole; accountMode: boolean; onConnected?: () => void; label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!accountMode || role !== "tenant") {
    return <Link className={buttonClass} href={href}>Подключить сервис</Link>;
  }

  async function connect() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }

      const response = await fetchAccountApi("/api/deals/connect", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось подключить сервис.");
      if (accountMode && typeof result.id === "string") window.localStorage.setItem(getActiveDealIdStorageKey(accountMode), result.id);
      if (onConnected) {
        onConnected();
        setBusy(false);
        router.refresh();
      } else router.replace(href);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось подключить сервис.");
      setBusy(false);
    }
  }

  return (
    <div className="w-full">
      <button className={`${buttonClass} ${busy ? "cursor-wait opacity-70" : ""}`} disabled={busy} onClick={() => void connect()} type="button">
        {busy ? "Отправляем приглашение…" : label}
      </button>
      {error && <p aria-live="assertive" className="mt-2 text-caption text-danger">{error}</p>}
    </div>
  );
}
