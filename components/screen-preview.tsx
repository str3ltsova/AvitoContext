/** Режим предпросмотра занимает окно целиком; сами экраны перестраиваются через CSS breakpoints. */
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
              : "@container h-[874px] w-[402px] flex-none overflow-hidden rounded-large bg-canvas shadow-card"
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
}
