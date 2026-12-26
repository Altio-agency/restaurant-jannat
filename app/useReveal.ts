"use client";

import { useEffect, useRef } from "react";

/**
 * Scroll-reveal: fades/slides in any descendant marked `data-reveal` the
 * first time it enters the viewport. One shared observer per page instead of
 * one per element. `prefers-reduced-motion` is handled purely in CSS
 * (transitions collapse to ~0ms globally), so this hook doesn't special-case
 * it — and a <noscript> rule in layout.tsx keeps content visible with no JS.
 */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const targets = root.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!targets.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.reveal = "shown";
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );

    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return ref;
}
