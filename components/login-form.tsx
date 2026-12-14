"use client";

import { fetchAccountApi } from "@/lib/account-api";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

export function LoginForm({ initialSignup, initialMessage, nextPath }: { initialSignup: boolean; initialMessage: string; nextPath?: string }) {
  const router = useRouter();
  const signup = initialSignup;
  const [message, setMessage] = useState(initialMessage);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const displayName = String(form.get("displayName") ?? "").trim();
    try {
      const supabase = getSupabaseBrowserClient();
      const result = signup
        ? await supabase.auth.signUp({ email, password, options: { data: { display_name: displayName } } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (result.error) {
        setMessage("Не удалось выполнить вход. Проверьте почту и пароль.");
        return;
      }
      if (signup && !result.data.session) {
        setMessage("Аккаунт создан. Теперь войдите с указанными почтой и паролем.");
        return;
      }
      const session = result.data.session;
      if (!session) {
        setMessage("Не удалось получить сессию. Войдите еще раз.");
        return;
      }
      const profileResponse = await fetch("/api/auth/profile", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const profile = await profileResponse.json();
      if (!profileResponse.ok || (profile.role !== "tenant" && profile.role !== "landlord")) {
        setMessage(profile.error ?? "Для аккаунта еще не назначена роль участника сделки.");
        return;
      }
      let destination = `/chat?state=success&role=${profile.role}&account=1`;
      const dealsResponse = await fetchAccountApi("/api/deals", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (dealsResponse.ok) {
        const { deals = [] } = await dealsResponse.json();
        const hasConnectedDeal = deals.some((deal: { tenant_id?: string | null; service_status?: string }) =>
          Boolean(deal.tenant_id) && (deal.service_status === "invited" || deal.service_status === "connected"),
        );
        if (hasConnectedDeal) destination = `/deal?state=success&role=${profile.role}&account=1&mode=database`;
      }
      const safeNextPath = nextPath?.startsWith("/") && !nextPath.startsWith("//") ? nextPath : null;
      const nextRole = safeNextPath ? new URL(safeNextPath, window.location.origin).searchParams.get("role") : null;
      router.replace(safeNextPath && (!nextRole || nextRole === profile.role) ? safeNextPath : destination);
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Проверьте настройки подключения к сервису.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form action={signup ? "/api/auth/signup" : "/api/auth/signin"} className="mt-8 grid gap-4" method="post" onSubmit={submit}>
      {signup && (
        <label className="grid gap-2 text-caption">
          Имя
          <input autoComplete="name" minLength={2} maxLength={60} name="displayName" required />
        </label>
      )}
      <label className="grid gap-2 text-caption">
        Почта
        <input autoComplete="email" name="email" required type="email" />
      </label>
      <label className="grid gap-2 text-caption">
        Пароль
        <input autoComplete={signup ? "new-password" : "current-password"} minLength={8} name="password" required type="password" />
      </label>
      {message && <p aria-live="polite" className="rounded-card bg-danger-bg p-3 text-caption text-danger">{message}</p>}
      <button className="flex min-h-13 w-full items-center justify-center rounded-button bg-primary px-6 text-button font-medium text-on-primary transition-colors active:bg-primary-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60" disabled={busy} type="submit">
        {busy ? "Подождите…" : signup ? "Создать аккаунт арендатора" : "Войти"}
      </button>
      <Link aria-current={signup ? "page" : undefined} className="flex min-h-13 w-full items-center justify-center rounded-button bg-secondary-action text-button font-medium text-brand transition-colors hover:bg-secondary-action-pressed active:bg-secondary-action-pressed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={signup ? "/auth" : "/auth?mode=signup"}>
        {signup ? "Уже есть аккаунт? Войти" : "Создать аккаунт"}
      </Link>
      <p className="text-caption text-secondary">Новый аккаунт автоматически получает роль арендатора. Роль арендодателя назначается администратором и не выбирается в форме.</p>
    </form>
  );
}
