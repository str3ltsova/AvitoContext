"use client";

import { useState } from "react";

/** Поле ввода: текст набирается, но никуда не отправляется (учебный макет). */
export function MessageComposer() {
  const [value, setValue] = useState("");

  return (
    <div className="flex-none bg-canvas">
      <div className="mx-auto w-full max-w-5xl px-gutter pb-3 pt-0 @md:px-8 @md:pb-5 @md:pt-4">
        <div className="flex h-12 items-center gap-3 rounded-large border border-line px-3 focus-within:border-secondary">
          <img alt="" className="size-6 flex-none" height={24} src="/assets/icon-chat.svg" width={24} />
          <input
            aria-label="Написать сообщение"
            autoComplete="off"
            className="composer-input min-w-0 flex-1 text-body text-ink placeholder:text-secondary"
            onChange={(event) => setValue(event.target.value)}
            placeholder="Написать сообщение"
            type="text"
            value={value}
          />
          <button
            aria-label="Отправить сообщение (в макете не работает)"
            className="flex size-6 flex-none cursor-default items-center justify-center rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            type="button"
          >
            <img alt="" className="size-6" height={24} src="/assets/icon-chevron.svg" width={24} />
          </button>
        </div>
      </div>

      <div className="relative h-[22px]">
        <span
          aria-hidden="true"
          className="absolute bottom-2 left-1/2 h-[5px] w-[131px] -translate-x-1/2 rounded-pill bg-ink opacity-90"
        />
      </div>
    </div>
  );
}
