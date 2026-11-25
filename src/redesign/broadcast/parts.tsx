import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useCopy, usePageVisible, useReducedMotion } from "../shared/hooks";

export type Tally = "pgm" | "pvw" | "off" | "ok";

export function Lamp({ state, className }: { state: Tally; className?: string }) {
  return (
    <span
      className={`br-lamp${className ? ` ${className}` : ""}`}
      data-state={state}
      aria-hidden="true"
    />
  );
}

export function ColorBars({ className }: { className?: string }) {
  return (
    <span
      className={`br-bars${className ? ` ${className}` : ""}`}
      aria-hidden="true"
    />
  );
}

const meterTracks = ["a", "b", "c", "d"] as const;

/** Decorative program audio. The level is a cover that shrinks from the top. */
export function Meter({
  channels = 2,
  className,
  seed = 0,
}: {
  channels?: number;
  className?: string;
  seed?: number;
}) {
  return (
    <span
      className={`br-meter${className ? ` ${className}` : ""}`}
      aria-hidden="true"
    >
      {Array.from({ length: channels }, (_, index) => {
        const track = meterTracks[(index + seed) % meterTracks.length];
        return (
          <span key={index} className="br-meter-ch">
            <span
              className={`br-meter-cover br-meter-cover--${track}`}
              style={
                {
                  animationDelay: `${-((index * 0.37 + seed * 0.61) % 1.7)}s`,
                } as CSSProperties
              }
            />
          </span>
        );
      })}
    </span>
  );
}

export function CopyButton({
  value,
  label = "Copy",
  className,
  describedBy,
}: {
  value: string;
  label?: string;
  className?: string;
  describedBy?: string;
}) {
  const { copied, copy } = useCopy();
  const done = copied === value;
  return (
    <button
      type="button"
      className={`br-copy${className ? ` ${className}` : ""}`}
      data-done={done ? "true" : "false"}
      onClick={(event) => {
        event.stopPropagation();
        void copy(value).catch(() => undefined);
      }}
      aria-label={`${label}: ${value}`}
      aria-describedby={describedBy}
    >
      <span aria-hidden="true">{done ? "Copied" : "Copy"}</span>
      <span className="sr-only" aria-live="polite">
        {done ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function smpte(totalFrames: number, fps = 30) {
  const frames = totalFrames % fps;
  const seconds = Math.floor(totalFrames / fps);
  return `${pad(Math.floor(seconds / 3600))}:${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}:${pad(frames)}`;
}

/** Running SMPTE timecode at 30 fps, written straight to the DOM once per frame. */
export function Timecode({ className }: { className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const start = performance.now();
    let last = -1;
    let raf = 0;
    let interval = 0;
    const write = () => {
      const frames = Math.floor(((performance.now() - start) / 1000) * 30);
      if (frames !== last && ref.current) {
        last = frames;
        ref.current.textContent = smpte(frames);
      }
    };
    if (reduced) {
      write();
      interval = window.setInterval(write, 1000);
    } else {
      const loop = () => {
        write();
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(interval);
    };
  }, [reduced]);
  return (
    <span ref={ref} className={className} aria-hidden="true">
      00:00:00:00
    </span>
  );
}

export function Clock({ className }: { className?: string }) {
  const [now, setNow] = useState(() => new Date());
  const visible = usePageVisible();
  useEffect(() => {
    if (!visible) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [visible]);
  const text = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  return (
    <time className={className} dateTime={now.toISOString()} aria-hidden="true">
      {text}
    </time>
  );
}

export function useMediaQuery(query: string) {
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

export const channelNumber = {
  components: 1,
  primitives: 2,
  shaders: 3,
  icons: 4,
} as const;

export const categoryCode = {
  components: "Comp",
  primitives: "Prim",
  shaders: "Shdr",
  icons: "Icon",
} as const;
