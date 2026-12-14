"use client";

import { fetchAccountApi } from "@/lib/account-api";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { ChatRole } from "@/lib/chat";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function ChatBackLink({ role, accountMode }: { role: ChatRole; accountMode: boolean }) {
  const [serviceConnected, setServiceConnected] = useState(!accountMode);

  useEffect(() => {
    if (!accountMode) return;
    let active = true;

    const checkConnection = async () => {
      try {
        const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
        if (!session) return;
        const response = await fetchAccountApi("/api/deals", {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        if (!response.ok) return;
        const { deals = [] } = await response.json();
        const connected = deals.some((deal: { tenant_id?: string | null; service_status?: string }) =>
          Boolean(deal.tenant_id) && (deal.service_status === "invited" || deal.service_status === "connected"),
        );
        if (active) setServiceConnected(connected);
      } catch {
        // Keep the arrow decorative until the linked deal is confirmed.
      }
    };

    void checkConnection();
    return () => { active = false; };
  }, [accountMode]);

  const className = "flex size-6 items-center justify-center rounded-control";
  const icon = <img alt="" aria-hidden="true" className="size-6" height={24} src="/assets/icon-back.svg" width={24} />;

  if (!serviceConnected) return <span aria-hidden="true" className={className}>{icon}</span>;

  return <Link aria-label="Назад к списку чатов" className={`${className} transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`} href={`/chats?role=${role}${accountMode ? "&account=1" : ""}`}>{icon}</Link>;
}
