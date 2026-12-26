"use client";

import type { ReactNode } from "react";
import { useReveal } from "@/app/useReveal";

/** Client boundary for the scroll-reveal observer, so the page around it can stay a server component. */
export function RevealRoot({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useReveal<HTMLElement>();
  return (
    <main className={className} ref={ref}>
      {children}
    </main>
  );
}
