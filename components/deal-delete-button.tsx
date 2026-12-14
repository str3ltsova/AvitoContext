"use client";

import { fetchAccountApi } from "@/lib/account-api";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function DealDeleteButton({ dealId, returnHref }: { dealId: string; returnHref: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy || !window.confirm("Удалить эту квартиру? Это действие нельзя отменить.")) return;
    setBusy(true);
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (!session) {
        router.replace("/auth");
        return;
      }
      const response = await fetchAccountApi(`/api/deals/${dealId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Не удалось удалить сделку.");
      router.replace(returnHref);
      router.refresh();
    } catch (error) {
      window.alert(error instanceof Error ? error.message : "Не удалось удалить сделку.");
      setBusy(false);
    }
  }

  return (
    <button aria-label="Удалить сделку" className="flex size-11 flex-none items-center justify-center text-danger transition-opacity hover:opacity-60 focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-40" disabled={busy} onClick={() => void remove()} title="Удалить сделку" type="button">
      <svg aria-hidden="true" className="size-6" fill="none" viewBox="0 0 24 24">
        <path d="M14.7404 9L14.3942 18M9.60577 18L9.25962 9M4.77235 5.79057C5.91878 5.61744 7.07849 5.48485 8.25 5.39432C9.48744 5.2987 10.738 5.25 12 5.25C13.262 5.25 14.5126 5.2987 15.75 5.39432C16.9215 5.48485 18.0812 5.61744 19.2276 5.79057C19.5696 5.84221 19.9104 5.89747 20.25 5.95629M19.2276 5.79057L18.1598 19.6726C18.0696 20.8448 17.0921 21.75 15.9164 21.75H8.08357C6.90786 21.75 5.93037 20.8448 5.8402 19.6726L4.77235 5.79057M3.75 5.95629C4.08957 5.89744 4.43037 5.84221 4.77235 5.79057M15.75 5.39432V4.47819C15.75 3.29882 14.8393 2.31423 13.6606 2.27652C13.1092 2.25889 12.5556 2.25 12 2.25C11.4444 2.25 10.8908 2.25889 10.3394 2.27652C9.16065 2.31423 8.25 3.29882 8.25 4.47819V5.39432" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
