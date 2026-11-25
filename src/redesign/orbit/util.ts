import { useEffect, useState, type RefObject } from "react";

export const clamp = (value: number, min = 0, max = 1) =>
  Math.min(max, Math.max(min, value));

export const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

/** Maps `value` from [start, end] to [0, 1], clamped. */
export const range = (value: number, start: number, end: number) =>
  clamp((value - start) / (end - start));

export const smooth = (t: number) => t * t * (3 - 2 * t);

export const easeIn = (t: number) => t * t * t;

export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** Signed shortest rotation (degrees) that takes `from` to `to`. */
export function shortestTurn(from: number, to: number) {
  return ((((to - from) % 360) + 540) % 360) - 180;
}

export function useMedia(query: string) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/**
 * Written by the launch sequence and read by the sky loops, so the stars can
 * streak during the fly-through without re-rendering React.
 */
export const sky = { warp: 0 };

/**
 * Writes how far an element has travelled through the viewport (0 when its
 * top enters from below, 1 when its bottom leaves above) to a CSS variable.
 */
export function useTravelVar<T extends HTMLElement>(
  ref: RefObject<T | null>,
  name = "--ob-travel",
  enabled = true,
) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const value = clamp(
        (window.innerHeight - rect.top) / (window.innerHeight + rect.height),
      );
      element.style.setProperty(name, value.toFixed(4));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [ref, name, enabled]);
}

export function scrollToId(id: string, reduced: boolean) {
  const element = document.getElementById(id);
  if (!element) return;
  const top = element.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: Math.max(0, top - 8), behavior: reduced ? "auto" : "smooth" });
}
