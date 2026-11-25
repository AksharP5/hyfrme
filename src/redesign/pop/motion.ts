import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

type SpringConfig = { stiffness: number; damping: number; mass?: number };

/**
 * Simulates a damped spring from 0 to 1 and samples it into a CSS `linear()`
 * easing, so CSS transitions and WAAPI animations get real overshoot.
 */
function springCurve({ stiffness, damping, mass = 1 }: SpringConfig, points = 60) {
  const dt = 1 / 600;
  let x = 0;
  let v = 0;
  let t = 0;
  let calm = 0;
  const samples = [0];
  while (t < 3) {
    const a = (-stiffness * (x - 1) - damping * v) / mass;
    v += a * dt;
    x += v * dt;
    t += dt;
    samples.push(x);
    if (Math.abs(1 - x) < 0.002 && Math.abs(v) < 0.03) {
      calm += 1;
      if (calm > 30) break;
    } else {
      calm = 0;
    }
  }
  const values = Array.from({ length: points }, (_, index) => {
    if (index === points - 1) return "1";
    const sample =
      samples[Math.round((index / (points - 1)) * (samples.length - 1))];
    return String(Math.round(sample * 10000) / 10000);
  });
  return { easing: `linear(${values.join(", ")})`, duration: Math.round(t * 1000) };
}

const supportsLinear =
  typeof CSS !== "undefined" && CSS.supports("transition-timing-function", "linear(0, 1)");

function spring(config: SpringConfig, fallback: string, fallbackDuration: number) {
  if (!supportsLinear) return { easing: fallback, duration: fallbackDuration };
  return springCurve(config);
}

export const springs = {
  pop: spring({ stiffness: 230, damping: 13 }, "cubic-bezier(.34,1.56,.64,1)", 700),
  soft: spring({ stiffness: 190, damping: 19 }, "cubic-bezier(.3,1.3,.6,1)", 600),
  drop: spring({ stiffness: 320, damping: 14 }, "cubic-bezier(.34,1.7,.6,1)", 800),
};

export const springVars = {
  "--pp-spring": springs.pop.easing,
  "--pp-spring-dur": `${springs.pop.duration}ms`,
  "--pp-spring-soft": springs.soft.easing,
  "--pp-spring-soft-dur": `${springs.soft.duration}ms`,
} as Record<string, string>;

/** True on devices without hover, where hover-to-play previews never start. */
const hoverlessQuery = "(hover: none), (pointer: coarse)";

export function useHoverless() {
  const [hoverless, setHoverless] = useState(
    () => window.matchMedia(hoverlessQuery).matches,
  );
  useEffect(() => {
    const query = window.matchMedia(hoverlessQuery);
    const update = () => setHoverless(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return hoverless;
}

let revealObserver: IntersectionObserver | null = null;

/** Ref callback: marks the element with `data-pp-in` the first time it scrolls into view. */
export function reveal(element: HTMLElement | null) {
  if (!element) return;
  revealObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        (entry.target as HTMLElement).dataset.ppIn = "";
        revealObserver?.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -6% 0px", threshold: 0.1 },
  );
  revealObserver.observe(element);
}

/**
 * Writes `--pp-draw` (0–1) onto the element as it travels up the viewport.
 * The value only grows, so a drawn line stays drawn. No React state, so
 * scrolling never re-renders.
 */
export function useDrawProgress<T extends HTMLElement>(
  ref: RefObject<T | null>,
  { start = 0.85, span = 0.6, disabled = false } = {},
) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (disabled) {
      element.style.setProperty("--pp-draw", "1");
      return;
    }
    let frame = 0;
    let drawn = 0;
    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      const value = (viewport * start - rect.top) / (rect.height * span + viewport * 0.2);
      const next = Math.min(1, Math.max(drawn, value));
      if (next === drawn) return;
      drawn = next;
      element.style.setProperty("--pp-draw", next.toFixed(4));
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
  }, [ref, start, span, disabled]);
}

async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    field.remove();
    return ok;
  }
}

/** Clipboard copy with a legacy fallback and a counter that restarts stamp animations. */
export function useClipboard(timeout = 1800) {
  const [copied, setCopied] = useState<string | null>(null);
  const [count, setCount] = useState(0);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );
  const copy = useCallback(
    async (text: string) => {
      const ok = await writeClipboard(text);
      if (!ok) return false;
      setCopied(text);
      setCount((value) => value + 1);
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(null), timeout);
      return true;
    },
    [timeout],
  );
  return { copied, count, copy };
}

const confettiColors = ["#ff5ca8", "#3d7bff", "#3ee6a8", "#ff7a1a", "#111111", "#ffffff"];

/** A small DOM confetti burst from the centre of `origin`. */
export function burst(origin: HTMLElement, pieces = 26) {
  const host = origin.closest(".pp-root") ?? document.body;
  const rect = origin.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "pp-confetti";
  layer.style.left = `${rect.left + rect.width / 2}px`;
  layer.style.top = `${rect.top + rect.height / 2}px`;
  host.appendChild(layer);
  let longest = 0;
  for (let index = 0; index < pieces; index += 1) {
    const piece = document.createElement("i");
    const size = 6 + Math.random() * 8;
    piece.style.width = `${size}px`;
    piece.style.height = `${Math.random() > 0.5 ? size : size * 0.45}px`;
    piece.style.background = confettiColors[index % confettiColors.length];
    if (Math.random() > 0.6) piece.style.borderRadius = "50%";
    layer.appendChild(piece);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
    const distance = 70 + Math.random() * 120;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance;
    const spin = (Math.random() - 0.5) * 900;
    const duration = 900 + Math.random() * 500;
    longest = Math.max(longest, duration);
    piece.animate(
      [
        { transform: "translate(-50%, -50%) rotate(0deg) scale(0.4)", opacity: 1 },
        {
          transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${spin * 0.6}deg) scale(1)`,
          opacity: 1,
          offset: 0.45,
        },
        {
          transform: `translate(calc(-50% + ${dx * 1.15}px), calc(-50% + ${dy + 150}px)) rotate(${spin}deg) scale(0.8)`,
          opacity: 0,
        },
      ],
      { duration, easing: "cubic-bezier(.15,.7,.35,1)", fill: "forwards" },
    );
  }
  window.setTimeout(() => layer.remove(), longest + 100);
}
