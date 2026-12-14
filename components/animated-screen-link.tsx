"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, type MouseEvent, type ReactNode } from "react";

type Direction = "forward" | "back";

export function AnimatedScreenLink({
  href,
  direction,
  className,
  children,
  ...props
}: {
  href: string;
  direction: Direction;
  className: string;
  children: ReactNode;
  "aria-label"?: string;
}) {
  const router = useRouter();
  const navigating = useRef(false);

  function navigate(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) return;

    event.preventDefault();
    if (navigating.current) return;
    navigating.current = true;

    const screen = document.querySelector<HTMLElement>("[data-screen-transition]");
    const leaveClass = direction === "forward" ? "screen-leave-forward" : "screen-leave-back";
    screen?.classList.add(leaveClass);

    window.setTimeout(() => router.push(href), screen ? 150 : 0);
  }

  return <Link className={className} href={href} onClick={navigate} {...props}>{children}</Link>;
}
