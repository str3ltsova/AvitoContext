"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { RoleSwitcher } from "@/components/role-switcher";
import type { ChatRole } from "@/lib/chat";
import type { ScreenState } from "@/lib/screen-state";

const PHONE_WIDTH = 402;
const PHONE_HEIGHT = 874;

/** Preserves the 402 × 874 Figma frame, scaling it uniformly to fit narrower or shorter viewports. */
export function ScreenPreview({
  children,
  pathname,
  role,
  state,
}: {
  children: ReactNode;
  pathname: string;
  role: ChatRole;
  state: ScreenState;
}) {
  const switcherRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const fitPhone = () => {
      const switcherHeight = switcherRef.current?.getBoundingClientRect().height ?? 72;
      const availableHeight = Math.max(0, window.innerHeight - switcherHeight - 16);
      const availableWidth = Math.max(0, window.innerWidth - 16);
      setScale(Math.min(1, availableHeight / PHONE_HEIGHT, availableWidth / PHONE_WIDTH));
    };

    fitPhone();
    window.addEventListener("resize", fitPhone);
    return () => window.removeEventListener("resize", fitPhone);
  }, []);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-surface">
      <div className="z-30 flex-none" data-preview-control="role-switcher" ref={switcherRef}>
        <RoleSwitcher pathname={pathname} role={role} state={state} />
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden px-2">
        <div
          className="relative flex-none"
          style={{ height: PHONE_HEIGHT * scale, width: PHONE_WIDTH * scale }}
        >
          <div
            className="absolute left-0 top-0 origin-top-left"
            style={{
              height: PHONE_HEIGHT,
              transform: `scale(${scale})`,
              width: PHONE_WIDTH,
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
