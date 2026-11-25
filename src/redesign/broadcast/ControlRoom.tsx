import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Preview } from "../shared/Preview";
import {
  featured,
  installAllCommand,
  packageManagers,
  pick,
  timecode,
  totalBlocks,
  type Block,
} from "../shared/data";
import { useInView, usePageVisible, useReducedMotion } from "../shared/hooks";
import {
  ColorBars,
  CopyButton,
  Lamp,
  Meter,
  categoryCode,
  useMediaQuery,
  type Tally,
} from "./parts";

type Transition = "cut" | "mix" | "wipe";

export const feeds = pick([
  "screen-lift",
  "shader-liquid-metal",
  "kinetic-warp",
  "ember-burn",
  "snapcn-orbit-gallery",
  "extrude-pop",
  "shader-light-tunnel",
  "chat-flow",
  "icon-sparkles",
]);

const AUTO_MS = 4200;
const DURATION: Record<Exclude<Transition, "cut">, number> = {
  mix: 760,
  wipe: 920,
};
const transitions: { id: Transition; key: string }[] = [
  { id: "cut", key: "C" },
  { id: "mix", key: "M" },
  { id: "wipe", key: "W" },
];

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

function isLight(block: Block) {
  return block.category === "icons";
}

function feedStyle(block: Block): CSSProperties {
  return {
    position: "absolute",
    inset: 0,
    background: isLight(block) ? "#ffffff" : "#000000",
  };
}

function Feed({
  block,
  className,
  onTime,
}: {
  block: Block;
  className?: string;
  onTime?: (seconds: number, duration: number) => void;
}) {
  return (
    <Preview
      src={block.video}
      poster={block.poster}
      className={className}
      style={feedStyle(block)}
      fit={isLight(block) ? "contain" : "cover"}
      onTime={onTime}
    />
  );
}

function bootDelay(ms: number) {
  return { "--boot": `${ms}ms` } as CSSProperties;
}

export function ControlRoom({
  onProgram,
}: {
  onProgram: (slug: string) => void;
}) {
  const reduced = useReducedMotion();
  const pageVisible = usePageVisible();
  const horizontal = useMediaQuery("(max-width: 760px)");

  const heroRef = useRef<HTMLElement>(null);
  const heroActive = useInView(heroRef, { threshold: 0.25 });
  const sourcesRef = useRef<HTMLDivElement>(null);
  const sourcesVisible = useInView(sourcesRef, { threshold: 0.4 });
  const wallRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const takeRef = useRef<HTMLButtonElement>(null);
  const takeVisible = useInView(takeRef, { threshold: 0.6 });
  const pgmTimeRef = useRef<HTMLSpanElement>(null);

  const [program, setProgram] = useState(0);
  const [preview, setPreview] = useState(1);
  const [transition, setTransition] = useState<Transition>("wipe");
  const [live, setLive] = useState(false);
  const [dir, setDir] = useState<1 | -1>(1);
  const [auto, setAuto] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [takes, setTakes] = useState(0);
  const [lastCut, setLastCut] = useState(false);

  const latest = useRef({ program, preview, dir, transition, auto, reduced, live });
  latest.current = { program, preview, dir, transition, auto, reduced, live };
  const progress = useRef(0);
  const position = useRef(0);
  const frame = useRef(0);
  const drag = useRef<{
    id: number;
    origin: number;
    from: number;
    travel: number;
  } | null>(null);

  useEffect(() => onProgram(feeds[program].slug), [program, onProgram]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const paint = useCallback((p: number, pos: number) => {
    progress.current = p;
    position.current = pos;
    const wall = wallRef.current;
    if (wall) {
      wall.style.setProperty("--br-p", p.toFixed(4));
      wall.style.setProperty("--br-pos", pos.toFixed(4));
    }
    const handle = handleRef.current;
    if (handle) {
      const value = Math.round(p * 100);
      handle.setAttribute("aria-valuenow", String(value));
      handle.setAttribute("aria-valuetext", `Transition ${value}%`);
    }
  }, []);

  const finish = useCallback(
    (flip: boolean, cut: boolean) => {
      const state = latest.current;
      const incoming = state.preview;
      const nextPreview = state.auto
        ? (incoming + 1) % feeds.length
        : state.program;
      const nextDir: 1 | -1 = flip ? (state.dir === 1 ? -1 : 1) : state.dir;
      const end = flip ? (state.dir === 1 ? 1 : 0) : position.current;
      latest.current = {
        ...state,
        program: incoming,
        preview: nextPreview,
        dir: nextDir,
        live: false,
      };
      setProgram(incoming);
      setPreview(nextPreview);
      setDir(nextDir);
      setLive(false);
      setLastCut(cut);
      setTakes((count) => count + 1);
      paint(0, end);
    },
    [paint],
  );

  const take = useCallback(() => {
    if (frame.current) return;
    const state = latest.current;
    if (state.program === state.preview) return;
    const from = progress.current;
    if (state.reduced) {
      finish(from > 0, true);
      return;
    }
    if (state.transition === "cut" && from === 0) {
      finish(false, true);
      return;
    }
    const kind = state.transition === "cut" ? "mix" : state.transition;
    const direction = state.dir;
    const duration = DURATION[kind] * Math.max(0.3, 1 - from);
    const start = performance.now();
    setLive(true);
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const p = from + (1 - from) * ease(t);
      paint(p, direction === 1 ? p : 1 - p);
      if (t < 1) {
        frame.current = requestAnimationFrame(step);
      } else {
        frame.current = 0;
        finish(true, false);
      }
    };
    frame.current = requestAnimationFrame(step);
  }, [finish, paint]);

  const setBar = useCallback(
    (p: number) => {
      const state = latest.current;
      if (frame.current || state.program === state.preview) return;
      const value = clamp(p);
      const pos = state.dir === 1 ? value : 1 - value;
      if (value >= 0.995) {
        paint(1, pos);
        finish(true, false);
        return;
      }
      if (value <= 0.004) {
        paint(0, state.dir === 1 ? 0 : 1);
        if (state.live) setLive(false);
        return;
      }
      if (!state.live) {
        latest.current = { ...state, live: true };
        setLive(true);
      }
      paint(value, pos);
    },
    [finish, paint],
  );

  const manualTake = useCallback(() => {
    setAuto(false);
    take();
  }, [take]);

  const select = useCallback((index: number) => {
    setAuto(false);
    setPreview(index);
  }, []);

  const autoRunning = auto && heroActive && pageVisible && !reduced;
  useEffect(() => {
    if (!autoRunning) return;
    const id = window.setTimeout(take, AUTO_MS);
    return () => window.clearTimeout(id);
  }, [autoRunning, takes, take]);

  useEffect(() => {
    if (!heroActive) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented)
        return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']"))
        return;
      if (/^[1-9]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        if (index < feeds.length) {
          event.preventDefault();
          select(index);
        }
        return;
      }
      const interactive = target?.closest("a, button, [role='slider'], summary");
      if ((event.key === " " || event.key === "Enter") && !interactive) {
        event.preventDefault();
        manualTake();
        return;
      }
      const key = event.key.toLowerCase();
      const chosen = transitions.find((item) => item.key.toLowerCase() === key);
      if (chosen) setTransition(chosen.id);
      if (key === "a") setAuto((value) => !value);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [heroActive, manualTake, select]);

  const onPgmTime = useCallback((seconds: number, duration: number) => {
    const element = pgmTimeRef.current;
    if (element && duration)
      element.textContent = `${timecode(seconds)} / ${timecode(duration)}`;
  }, []);

  const onTrackDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const track = trackRef.current;
    if (!track || frame.current) return;
    const rect = track.getBoundingClientRect();
    const handle = handleRef.current?.getBoundingClientRect();
    const travel = horizontal
      ? rect.width - (handle?.width ?? 0)
      : rect.height - (handle?.height ?? 0);
    drag.current = {
      id: event.pointerId,
      origin: horizontal ? event.clientX : event.clientY,
      from: position.current,
      travel: Math.max(1, travel),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    handleRef.current?.focus({ preventScroll: true });
    setAuto(false);
    event.preventDefault();
  };

  const onTrackMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const delta =
      ((horizontal ? event.clientX : event.clientY) - state.origin) / state.travel;
    const pos = clamp(state.from + delta);
    setBar(latest.current.dir === 1 ? pos : 1 - pos);
  };

  const onTrackUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === event.pointerId) drag.current = null;
  };

  const onHandleKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 0.2 : 0.05;
    const current = progress.current;
    const next: Record<string, number> = {
      ArrowUp: current + step,
      ArrowRight: current + step,
      ArrowDown: current - step,
      ArrowLeft: current - step,
      PageUp: current + 0.25,
      PageDown: current - 0.25,
      Home: 0,
      End: 1,
    };
    if (event.key in next) {
      event.preventDefault();
      setAuto(false);
      setBar(next[event.key]);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      manualTake();
    }
  };

  const onAir = feeds[program];
  const next = feeds[preview];
  const pgmLayers: { block: Block; role: "base" | "in" }[] = [
    { block: onAir, role: "base" },
  ];
  if (live && preview !== program) pgmLayers.push({ block: next, role: "in" });
  const mixStyle = transition === "cut" ? "mix" : transition;

  const tallyFor = (index: number): Tally => {
    if (index === program || (live && index === preview)) return "pgm";
    if (index === preview) return "pvw";
    return "off";
  };

  return (
    <section
      className="br-hero"
      ref={heroRef}
      aria-labelledby="br-hero-title"
      data-active={heroActive ? "true" : "false"}
    >
      <div className="br-slate">
        <p className="br-kicker">
          <Lamp state="pgm" className="br-kicker-lamp" />
          <span>On air</span>
          <span className="br-kicker-sep" aria-hidden="true" />
          <span>{totalBlocks} sources</span>
          <span className="br-kicker-sep" aria-hidden="true" />
          <span>Built for HyperFrames</span>
        </p>
        <h1 id="br-hero-title" className="br-headline">
          <span className="br-line">
            <span>Motion blocks for</span>
          </span>{" "}
          <span className="br-line">
            <span>HyperFrames.</span>
          </span>{" "}
          <span className="br-line br-line--air">
            <span>Take any one to air.</span>
          </span>
        </h1>
        <div className="br-slate-side">
          <p className="br-lede">
            Preview {totalBlocks} blocks live, change their variables in the
            browser, then install the HTML source with one command. Nothing
            loads at runtime. The files are yours.
          </p>
          <InstallPanel />
        </div>
      </div>

      <div
        className="br-wall"
        ref={wallRef}
        data-style={mixStyle}
        data-dir={dir === 1 ? "down" : "up"}
        data-live={live ? "true" : "false"}
      >
        <div className="br-pvw-col">
          <div className="br-mon br-mon--pvw" data-tally="pvw">
            <div className="br-screen" style={bootDelay(320)}>
              <Feed key={next.slug} block={next} />
              <ColorBars className="br-boot-bars" />
              <span className="br-safe" aria-hidden="true" />
            </div>
            <span className="br-mon-tag">
              <Lamp state="pvw" />
              Preview
            </span>
            <span className="br-mon-src" aria-hidden="true">
              SRC {preview + 1}
            </span>
          </div>
          <div className="br-next" aria-live="polite">
            <p className="br-next-label">
              <span>Next</span>
              <span className="br-next-src">Src {preview + 1}</span>
              <span className="br-next-hint">Space to take</span>
            </p>
            <p className="br-next-title">
              <a href={next.href}>{next.title}</a>
            </p>
            <p className="br-next-meta">
              {next.categoryLabel} · {next.source.label} · {timecode(next.duration)}
            </p>
            <div className="br-next-cmd">
              <code>{next.installCommand}</code>
              <CopyButton value={next.installCommand} label="Copy install command" />
            </div>
          </div>
        </div>

        <div
          className="br-mon br-mon--pgm"
          data-tally="pgm"
          role="region"
          aria-label={`Program: ${onAir.title}`}
        >
          <div className="br-screen" style={bootDelay(140)}>
            {pgmLayers.map(({ block, role }) => (
              <Feed
                key={block.slug}
                block={block}
                className={`br-layer br-layer--${role}`}
                onTime={role === "base" ? onPgmTime : undefined}
              />
            ))}
            <span className="br-wipe-edge" aria-hidden="true" />
            {lastCut ? <span key={takes} className="br-cutflash" aria-hidden="true" /> : null}
            <ColorBars className="br-boot-bars" />
            <span className="br-safe" aria-hidden="true" />
            <span className="br-burn" ref={pgmTimeRef} aria-hidden="true">
              00:00:00 / {timecode(onAir.duration)}
            </span>
            <Meter className="br-pgm-meter" channels={2} seed={1} />
            <LowerThird
              key={`${takes}-${onAir.slug}`}
              block={onAir}
              source={program + 1}
              first={takes === 0}
            />
          </div>
          <span className="br-mon-tag">
            <Lamp state="pgm" />
            Program
          </span>
          <span className="br-onair" aria-hidden="true">
            <span className="br-onair-dot" />
            On air
          </span>
        </div>

        <div className="br-desk" role="group" aria-label="Transition controls">
          <p className="br-desk-head">
            <span>M/E 1</span>
            <span className="br-desk-style">{transition}</span>
          </p>
          <div className="br-trans" role="group" aria-label="Transition style">
            {transitions.map((item) => (
              <button
                key={item.id}
                type="button"
                className="br-key"
                aria-pressed={transition === item.id}
                onClick={() => setTransition(item.id)}
                aria-keyshortcuts={item.key}
              >
                <span>{item.id}</span>
                <kbd>{item.key}</kbd>
              </button>
            ))}
          </div>
          <div className="br-tbar-wrap">
            <span className="br-tbar-leds" aria-hidden="true">
              <span className="br-tbar-fill" />
            </span>
            <div
              className="br-tbar"
              ref={trackRef}
              onPointerDown={onTrackDown}
              onPointerMove={onTrackMove}
              onPointerUp={onTrackUp}
              onPointerCancel={onTrackUp}
            >
              <span className="br-tbar-slot" aria-hidden="true" />
              <div
                ref={handleRef}
                className="br-tbar-handle"
                role="slider"
                tabIndex={0}
                aria-label="T-bar, manual transition"
                aria-orientation={horizontal ? "horizontal" : "vertical"}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={0}
                aria-valuetext="Transition 0%"
                onKeyDown={onHandleKey}
              >
                <span className="br-tbar-grip" aria-hidden="true" />
              </div>
            </div>
            <span className="br-tbar-scale" aria-hidden="true">
              {[0, 25, 50, 75, 100].map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </span>
            <Meter className="br-desk-meter" channels={2} seed={2} />
          </div>
          <button
            ref={takeRef}
            type="button"
            className="br-take"
            onClick={manualTake}
            aria-keyshortcuts="Space Enter"
          >
            <span className="br-take-word">Take</span>
            <kbd>Space</kbd>
          </button>
          <button
            type="button"
            className="br-auto"
            aria-pressed={auto}
            onClick={() => setAuto((value) => !value)}
            aria-keyshortcuts="A"
          >
            <span className="br-auto-row">
              <Lamp state={auto ? "pvw" : "off"} />
              <span>Auto</span>
              <kbd>A</kbd>
            </span>
            <span
              key={takes}
              className="br-auto-bar"
              data-running={autoRunning ? "true" : "false"}
              style={{ animationDuration: `${AUTO_MS}ms` }}
              aria-hidden="true"
            />
          </button>
        </div>

        <div
          className="br-sources"
          ref={sourcesRef}
          role="group"
          aria-label="Sources. Press 1 to 9."
        >
          {feeds.map((block, index) => (
            <button
              key={block.slug}
              type="button"
              className="br-mon br-src"
              data-tally={tallyFor(index)}
              aria-pressed={preview === index}
              aria-keyshortcuts={String(index + 1)}
              aria-label={`Source ${index + 1}: ${block.title}, ${block.categoryLabel}. Put on preview.`}
              onClick={() => select(index)}
              style={{ "--i": index } as CSSProperties}
            >
              <span className="br-screen" style={bootDelay(460 + index * 85)}>
                <Feed block={block} />
                <ColorBars className="br-boot-bars" />
              </span>
              <span className="br-umd" aria-hidden="true">
                <span className="br-umd-num">{index + 1}</span>
                <span className="br-umd-name">{block.title}</span>
                <span className="br-umd-cat">{categoryCode[block.category]}</span>
              </span>
            </button>
          ))}
        </div>
      </div>

      <p className="br-keys" aria-hidden="true">
        <span>
          <kbd>1</kbd>-<kbd>9</kbd> source
        </span>
        <span>
          <kbd>Space</kbd> take
        </span>
        <span>
          <kbd>C</kbd> <kbd>M</kbd> <kbd>W</kbd> transition
        </span>
        <span>
          <kbd>A</kbd> auto
        </span>
        <span>Drag the T-bar to mix by hand</span>
      </p>

      <Crawl />

      <button
        type="button"
        className="br-fab"
        data-show={
          horizontal && heroActive && !takeVisible && !sourcesVisible ? "true" : "false"
        }
        onClick={manualTake}
        tabIndex={
          horizontal && heroActive && !takeVisible && !sourcesVisible ? 0 : -1
        }
        aria-hidden={
          horizontal && heroActive && !takeVisible && !sourcesVisible ? undefined : true
        }
      >
        Take
        <span className="br-fab-next">Src {preview + 1}</span>
      </button>
    </section>
  );
}

function LowerThird({
  block,
  source,
  first,
}: {
  block: Block;
  source: number;
  first: boolean;
}) {
  return (
    <div className={first ? "br-l3 br-l3--first" : "br-l3"}>
      <span className="br-l3-tag">
        <span>Src {source}</span>
        <span>{block.categoryLabel}</span>
      </span>
      <a className="br-l3-name" href={block.href}>
        {block.title}
      </a>
      <span className="br-l3-cmd">
        <code>{block.installCommand}</code>
        <CopyButton value={block.installCommand} label="Copy install command" />
      </span>
    </div>
  );
}

function InstallPanel() {
  const [manager, setManager] =
    useState<(typeof packageManagers)[number]["id"]>("npm");
  const command =
    packageManagers.find((item) => item.id === manager)?.command("add --all") ??
    installAllCommand;
  return (
    <div className="br-install">
      <div className="br-install-head">
        <span className="br-install-label" id="br-install-label">
          Install all {totalBlocks}
        </span>
        <div className="br-pm" role="group" aria-label="Package manager">
          {packageManagers.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={manager === item.id}
              onClick={() => setManager(item.id)}
            >
              {item.id}
            </button>
          ))}
        </div>
      </div>
      <div className="br-cmd">
        <span className="br-cmd-prompt" aria-hidden="true">
          $
        </span>
        <code>{command}</code>
        <CopyButton value={command} label="Copy install command" />
      </div>
      <p className="br-install-links">
        <a href="#rundown">Search the rundown</a>
        <a href="/components">Open the full catalog</a>
      </p>
    </div>
  );
}

function Crawl() {
  const items = [...feeds, ...featured.filter((block) => !feeds.includes(block))];
  const run = items.map((block) => (
    <span key={block.slug} className="br-crawl-item">
      <span className="br-crawl-cat">{block.categoryLabel}</span>
      {block.title}
    </span>
  ));
  return (
    <div className="br-crawl" aria-hidden="true">
      <span className="br-crawl-label">Catalog feed</span>
      <div className="br-crawl-window">
        <div className="br-crawl-track">
          <span className="br-crawl-run">{run}</span>
          <span className="br-crawl-run">{run}</span>
        </div>
      </div>
    </div>
  );
}
