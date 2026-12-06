/**
 * Верхний «овалчик» экрана подключения (Figma 2090:7776–7781).
 * Все размеры в процентах от овала 366 × 66, поэтому он сохраняет пропорции на любой ширине.
 * Домик и ключ вынесены за границы овала: домик выглядывает сверху (−17 px), а не лежит внутри.
 */
export function ConnectHero() {
  return (
    <div aria-hidden="true" className="relative aspect-[366/66] w-full">
      {/* Овал с градиентом; красная плашка внутри него обрезается скруглением */}
      <div className="absolute inset-0 overflow-hidden rounded-hero-oval bg-gradient-to-r from-hero-cyan via-hero-teal to-hero-green">
        <div className="absolute left-[36.34%] top-[19.7%] h-[34.85%] w-[31.42%] rounded-l-control rounded-tr-large bg-accent-red shadow-hero-inset" />
      </div>

      {/* Фиолетовая плашка */}
      <div className="absolute left-[21.31%] top-[54.55%] h-[45.45%] w-[53.83%] rounded-tl-large rounded-tr-control bg-accent-purple shadow-hero-inset" />

      {/* Фотографии из папки «Фотки на замену»; прозрачный фон сохраняет выступ за овал. */}
      <img
        alt=""
        aria-hidden="true"
        className="absolute left-[28.69%] top-[-25.76%] w-[25.68%] max-w-none"
        src="/assets/service-house.png"
      />
      <img
        alt=""
        aria-hidden="true"
        className="absolute left-[43.72%] top-[33.33%] w-[25.68%] max-w-none"
        src="/assets/service-key.png"
      />
    </div>
  );
}
