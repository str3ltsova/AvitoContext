import { HomeIndicator, StatusBar } from "@/components/phone-frame";

export function ConnectScreenSkeleton() {
  return (
    <div aria-busy="true" className="flex h-full w-full flex-col bg-canvas" role="status">
      <span className="sr-only">Загружаем экран подключения</span>
      <StatusBar />
      <div aria-hidden="true" className="flex h-11 flex-none items-center px-gutter">
        <div className="size-6 rounded-control deal-skeleton" />
      </div>
      <div aria-hidden="true" className="no-scrollbar min-h-0 flex-1 overflow-y-auto px-gutter pb-4 pt-3">
        <div className="mx-auto grid max-w-md gap-6">
          <div className="mx-auto h-[255px] w-full max-w-[340px] rounded-sheet deal-skeleton" />
          <div className="grid justify-items-center gap-3">
            <div className="h-8 w-3/5 rounded-control deal-skeleton" />
            <div className="h-4 w-4/5 rounded-control deal-skeleton" />
          </div>
          <div className="grid gap-3 rounded-sheet p-4 shadow-card">
            {[0, 1, 2].map((row) => (
              <div className="flex items-center gap-4" key={row}>
                <div className="size-10 flex-none rounded-control deal-skeleton" />
                <div className="grid flex-1 gap-2">
                  <div className="h-4 w-2/5 rounded-control deal-skeleton" />
                  <div className="h-3 w-4/5 rounded-control deal-skeleton" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <footer aria-hidden="true" className="flex-none bg-canvas">
        <div className="mx-auto w-full max-w-xl px-gutter pb-8 pt-1">
          <div className="h-[52px] rounded-button deal-skeleton" />
        </div>
        <HomeIndicator />
      </footer>
    </div>
  );
}
