"use client";

import { useRef, useState, type PointerEvent } from "react";

const photos = [
  { file: "apartment", label: "Гостиная" },
  { file: "bathroom", label: "Ванная" },
  { file: "kitchen", label: "Кухня" },
] as const;

export function HandoverPhotoCarousel() {
  const [{ active, previous }, setSlide] = useState({ active: 0, previous: 0 });
  const swipeStart = useRef<{ id: number; x: number; y: number } | null>(null);

  function showPhoto(index: number) {
    setSlide((slide) => {
      return index === slide.active ? slide : { active: index, previous: slide.active };
    });
  }

  function stepPhoto(direction: 1 | -1) {
    setSlide(({ active }) => ({
      active: (active + direction + photos.length) % photos.length,
      previous: active,
    }));
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    if (!event.isPrimary || event.pointerType === "mouse" || (event.target as Element).closest("button")) return;
    swipeStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function finishSwipe(event: PointerEvent<HTMLElement>) {
    const start = swipeStart.current;
    if (!start || start.id !== event.pointerId) return;
    swipeStart.current = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) >= 35 && Math.abs(dx) > Math.abs(dy)) stepPhoto(dx < 0 ? 1 : -1);
  }

  return (
    <figure
      aria-label="Фотографии квартиры"
      className="relative aspect-[440/295] touch-pan-y overflow-hidden rounded-sheet bg-surface"
      onLostPointerCapture={() => { swipeStart.current = null; }}
      onPointerCancel={() => { swipeStart.current = null; }}
      onPointerDown={startSwipe}
      onPointerUp={finishSwipe}
    >
      {photos.map(({ file, label }, index) => (
        <img
          alt={label}
          aria-hidden={index !== active}
          className={`absolute inset-0 size-full object-cover ${index === active ? "z-10 motion-safe:animate-[handover-photo-reveal_700ms_ease-in-out]" : index === previous ? "z-0" : "invisible"}`}
          decoding="async"
          fetchPriority={index === 0 ? "high" : "low"}
          key={file}
          sizes="(max-width: 402px) calc(100vw - 36px), (min-width: 768px) 448px, 366px"
          src={`/assets/handover-${file}-440.webp`}
          srcSet={`/assets/handover-${file}-440.webp 440w, /assets/handover-${file}-880.webp 880w`}
        />
      ))}
      <div className="absolute inset-x-0 bottom-2 z-20 flex justify-center">
        <div className="flex items-center">
          {photos.map(({ label }, index) => (
            <button
              aria-current={index === active ? "true" : undefined}
              aria-label={`Показать фото: ${label}`}
              className="grid h-8 place-items-center rounded-full px-[3px] focus-visible:outline-2 focus-visible:outline-white"
              key={label}
              onClick={() => showPhoto(index)}
              type="button"
            >
              <span aria-hidden="true" className={`relative block h-2 overflow-hidden rounded-full bg-white/55 motion-safe:transition-[width] ${index === active ? "w-7 motion-reduce:bg-white" : "w-2"}`}>
                {index === active && (
                  <span
                    className="absolute inset-0 origin-left bg-white motion-safe:animate-[handover-photo-progress_5s_linear_forwards]"
                    onAnimationEnd={() => stepPhoto(1)}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      </div>
    </figure>
  );
}
