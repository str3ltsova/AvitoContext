"use client";

import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { HomeIndicator, PhoneFrame, StatusBar } from "@/components/phone-frame";
import { getSupabaseBrowserClient } from "@/lib/supabase/browser";

const questions = [
  "Что уточнить до подписания договора?",
  "Как договориться о возврате залога?",
  "Что проверить при получении ключей?",
];

export function openAssistant() {
  history.pushState({ assistant: true }, "", "#assistant");
  window.dispatchEvent(new Event("assistant-open"));
}

export function RentalAssistant({ iconOnly = false }: { iconOnly?: boolean }) {
  if (iconOnly) return <button aria-label="Спросить о договоре" title="Спросить о договоре" type="button" className="flex size-9 items-center justify-center rounded-control text-brand hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand" onClick={openAssistant}>
    <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M10 4 12.5 11 19 13.5 12.5 16 10 23 7.5 16 1 13.5 7.5 11Z M19 1v7m-3.5-3.5h7"/></svg>
  </button>;
  return <button type="button" className="flex min-h-11 shrink-0 items-center gap-1 text-caption text-brand" onClick={openAssistant}>
      <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M10 4 12.5 11 19 13.5 12.5 16 10 23 7.5 16 1 13.5 7.5 11Z M19 1v7m-3.5-3.5h7"/></svg>
      Спросить о договоре
    </button>;
}

export function AssistantNavigation({ children }: { children: React.ReactNode }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const sync = () => setVisible(location.hash === "#assistant");
    const url = new URL(location.href);
    const preview = url.searchParams.get("llm");
    if (url.pathname === "/contract" && !url.hash && ["loading", "error", "timeout"].includes(preview ?? "")) {
      url.searchParams.delete("llm");
      history.replaceState(null, "", url);
      url.searchParams.set("llm", preview!);
      url.hash = "assistant";
      history.pushState({ assistant: true }, "", url);
    }
    sync();
    window.addEventListener("assistant-open", sync);
    window.addEventListener("popstate", sync);
    return () => {
      window.removeEventListener("assistant-open", sync);
      window.removeEventListener("popstate", sync);
    };
  }, []);

  function back() {
    if (history.state?.assistant) return history.back();
    history.replaceState(null, "", location.pathname + location.search);
    setVisible(false);
  }

  return <>
    <div className={visible ? "hidden" : "contents"} inert={visible}>{children}</div>
    {visible && <AssistantScreen back={back} />}
  </>;
}

function AssistantScreen({ back }: { back: () => void }) {
  const request = useRef<AbortController | null>(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<{question: string; answer: string}[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const field = useRef<HTMLTextAreaElement>(null);
  const latest = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const input = field.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = input.scrollHeight + "px";
  }, [question, loading]);

  useEffect(() => {
    latest.current?.scrollIntoView({ block: "nearest" });
  }, [messages, loading, error]);
  useEffect(() => {
    const preview = new URLSearchParams(location.search).get("llm");
    if (["loading", "error", "timeout"].includes(preview ?? "")) {
      setQuestion(questions[0]);
      setLoading(preview === "loading");
      if (preview !== "loading") setError(preview === "timeout" ? "Помощник не успел ответить" : "Не удалось получить ответ. Попробуйте позже");
    }
    return () => request.current?.abort();
  }, []);

  function reset() {
    request.current?.abort();
    request.current = null;
    setLoading(false);

    setError("");
  }

  async function ask(input: string) {
    if (loading) return;
    const text = input.trim();
    if (!text) return setError("Напишите вопрос об аренде");
    const controller = new AbortController();
    request.current = controller;
    setQuestion(text);
    setLoading(true);
    setError("");
    const timeout = AbortSignal.timeout(26000);
    try {
      const { data: { session } } = await getSupabaseBrowserClient().auth.getSession();
      if (controller.signal.aborted) return;
      if (!session) return setError("Войдите в аккаунт, чтобы задать вопрос");
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ question: text }),
        signal: AbortSignal.any([controller.signal, timeout]),
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok && result.answer) {
        setMessages(previous => [...previous, { question: text, answer: result.answer }]);
        setQuestion("");
      }
      else setError(result.error || "Не удалось получить ответ");
    } catch {
      if (!controller.signal.aborted) setError(timeout.aborted ? "Помощник не успел ответить" : "Проверьте подключение и повторите вопрос");
    } finally {
      if (request.current === controller) setLoading(false);
    }
  }

  return <PhoneFrame motion="forward">
    <StatusBar />
    <header className="mx-auto w-full max-w-xl px-gutter">
      <button type="button" autoFocus aria-label="Назад" className="-ml-2 flex size-11 items-center justify-center" onClick={back}>
        <img alt="" width={24} height={24} src="/assets/icon-back.svg" />
      </button>
    </header>
    <main className="no-scrollbar mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col overflow-y-auto px-gutter py-3 text-ink">
      <h1 className="text-heading-large font-heading">Помощник по аренде</h1>
      <p className="mt-2 text-body leading-5 text-disabled-text">ИИ подскажет, что уточнить у второй стороны.<br />Сам договор он не видит.</p>
      <div aria-live="polite" className="text-body [overflow-wrap:anywhere]">
        {messages.map((message, index) => (
          <div key={index} ref={!loading && index === messages.length - 1 ? latest : undefined}>
            <QuestionBubble text={message.question} />
            <p className="mt-4 whitespace-pre-wrap leading-[22px]">{message.answer}</p>
          </div>
        ))}
        {loading && <div ref={latest}>
          <QuestionBubble text={question} />
          <p role="status" className="mt-4 text-brand motion-safe:animate-pulse">Готовлю ответ…</p>
        </div>}
      </div>
    </main>
    <footer className="mx-auto grid w-full max-w-xl gap-2 px-gutter pb-3">
      {error && <p role="alert" className="text-body text-danger">{error}</p>}
      {!loading && !question && <div className="flex flex-col items-start gap-2">
        {questions.map(q => (
          <button key={q} type="button" className="min-h-11 max-w-full rounded-pill bg-secondary-action px-4 text-body text-brand active:opacity-70" onClick={() => void ask(q)}>
            {q}
          </button>
        ))}
      </div>}
      <form className="flex items-end gap-2 rounded-[24px] bg-surface p-1 focus-within:ring-1 focus-within:ring-brand"
        onSubmit={event => { event.preventDefault(); void ask(question); }}>
        <textarea ref={field} aria-label="Вопрос об аренде" rows={1} maxLength={600}
          className="min-w-0 flex-1 resize-none text-body outline-none"
          style={{ border: 0, padding: "12px", lineHeight: "20px", maxHeight: 124, background: "transparent" }}
          readOnly={loading} placeholder="Напишите свой вопрос" value={loading ? "" : question}
          onChange={event => { setQuestion(event.target.value); setError(""); }}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (question.trim() && !loading) event.currentTarget.form?.requestSubmit();
            }
          }} />
        {loading ? (
          <button key="cancel" type="button" aria-label="Отменить" className="grid size-11 place-items-center rounded-full bg-primary" onClick={reset}>
            <span className="size-3 rounded-sm bg-canvas" />
          </button>
        ) : (
          <button key="send" type="submit" aria-label={error ? "Повторить" : "Спросить"} disabled={!question.trim()}
            className="grid size-11 place-items-center rounded-full bg-primary text-on-primary">
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20V4m-7 7 7-7 7 7"/></svg>
          </button>
        )}
      </form>
      <p className="text-caption leading-4 text-disabled-text">Не указывайте личные данные. Вопросы и ответы могут храниться за пределами Авито и использоваться для обучения.</p>
    </footer>
    <HomeIndicator />
  </PhoneFrame>;
}

function QuestionBubble({ text }: { text: string }) {
  return <p className="ml-auto mt-5 w-fit max-w-[95%] whitespace-pre-wrap rounded-sheet rounded-br-sm bg-secondary-action p-3">{text}</p>;
}
