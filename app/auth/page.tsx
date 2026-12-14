import { LoginForm } from "@/components/login-form";

type AuthPageProps = { searchParams: Promise<{ mode?: string; result?: string; next?: string }> };

export default async function AuthPage({ searchParams }: AuthPageProps) {
  const { mode, result, next } = await searchParams;
  const signup = mode === "signup";
  const notice = result === "created"
    ? "Аккаунт создан. Теперь войдите с указанными почтой и паролем."
    : result === "check-email"
      ? "Аккаунт создан. Подтвердите почту, затем войдите."
      : result === "error"
        ? "Не удалось создать аккаунт. Проверьте данные и настройки Supabase."
        : result === "javascript-required"
          ? "Для входа включите JavaScript в браузере и обновите страницу."
        : "";

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-6 py-12">
      <h1 className="text-heading-large font-medium">Вход в сервис</h1>
      <p className="mt-2 text-body text-secondary">Войдите или создайте аккаунт арендатора.</p>
      <LoginForm initialSignup={signup} initialMessage={notice} nextPath={next} />
    </main>
  );
}
