/** Телефон занимает до 92% высоты окна и сохраняет пропорции макета 402 × 874. */
export function ScreenPreview({
  children,
  responsive = false,
}: {
  children: React.ReactNode;
  responsive?: boolean;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className={`flex min-h-0 flex-1 items-center justify-center overflow-hidden ${responsive ? "p-0 md:p-4 lg:p-6" : "p-2 md:p-4"}`}>
        <div
          className={
            responsive
              ? "@container h-full min-h-0 w-full max-w-[1440px] overflow-hidden bg-canvas md:rounded-large md:shadow-card"
              : "@container aspect-[402/874] w-[min(100%,402px,calc(92dvh*402/874))] flex-none overflow-hidden rounded-large bg-canvas shadow-card"
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}
