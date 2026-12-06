import { RoleSwitcher } from "@/components/role-switcher";
import type { ChatRole } from "@/lib/chat";
import type { ScreenState } from "@/lib/screen-state";

/** Режим предпросмотра занимает окно целиком; сами экраны перестраиваются через CSS breakpoints. */
export function ScreenPreview({
  children,
  pathname,
  role,
  state,
}: {
  children: React.ReactNode;
  pathname: string;
  role: ChatRole;
  state: ScreenState;
}) {
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="z-30 flex-none" data-preview-control="role-switcher">
        <RoleSwitcher pathname={pathname} role={role} state={state} />
      </div>
      <div className="flex min-h-0 flex-1 justify-center overflow-hidden p-0 md:p-4 lg:p-6">
        <div className="h-full w-full max-w-[1440px] overflow-hidden bg-canvas md:rounded-large md:shadow-card">
          {children}
        </div>
      </div>
    </div>
  );
}
