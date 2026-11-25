import {
  memo,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { Preview } from "../shared/Preview";
import {
  blockBySlug,
  installAllCommand,
  installCommandFor,
  pick,
  timecode,
  totalBlocks,
  type Block,
} from "../shared/data";
import { Arrow, CopyCommand, Resolve } from "./ui";
import {
  clamp,
  easeIn,
  lerp,
  range,
  shortestTurn,
  sky,
  smooth,
  useTravelVar,
} from "./util";

const FEATURE_SLUG = "snapcn-orbit-gallery";

const RING_SLUGS = [
  FEATURE_SLUG,
  "shader-light-tunnel",
  "extrude-pop",
  "snapcn-hero-launch",
  "kinetic-warp",
  "ember-burn",
  "shader-liquid-metal",
  "snapcn-announce-title",
  "hologram",
  "rush-type",
  "snapcn-moodboard-reveal",
  "shader-spiral-pass",
  "perspective-squeeze",
  "launch-anything",
  "centered-word-build",
  "chromatic-wave",
];

const COMPACT_SLUGS = [
  FEATURE_SLUG,
  "shader-light-tunnel",
  "extrude-pop",
  "snapcn-hero-launch",
  "ember-burn",
  "kinetic-warp",
  "shader-liquid-metal",
  "snapcn-announce-title",
  "hologram",
  "snapcn-moodboard-reveal",
];

const FEATURE_INDEX = 0;
/** Degrees per second of idle orbit. */
const ORBIT_SPEED = 5.2;
const DRAG_DEGREES_PER_PX = 0.16;

export const feature: Block = blockBySlug.get(FEATURE_SLUG) ?? pick(RING_SLUGS)[0];

type Geometry = {
  count: number;
  cardW: number;
  cardH: number;
  radius: number;
  perspective: number;
  restZ: number;
  flyZ: number;
  restTilt: number;
  restY: number;
  maxPlaying: number;
};

function geometryFor(width: number, height: number, compact: boolean): Geometry {
  const count = compact ? COMPACT_SLUGS.length : RING_SLUGS.length;
  const cardW = compact
    ? Math.round(clamp(width * 0.38, 128, 176))
    : Math.round(clamp(width * 0.165, 190, 300));
  const cardH = Math.round((cardW * 9) / 16);
  const radius = Math.round((count * cardW * 1.13) / (2 * Math.PI));
  const perspective = compact ? 900 : Math.round(clamp(width * 1.35, 1500, 2500));
  const restZ = -radius * (compact ? 0.55 : 0.62);
  const cover = Math.max(width, (height * 16) / 9) * 1.04;
  const flyZ = perspective * (1 - cardW / cover) - radius;
  return {
    count,
    cardW,
    cardH,
    radius,
    perspective,
    restZ,
    flyZ,
    restTilt: compact ? -12 : -13,
    restY: height * (compact ? 0.07 : 0.06),
    maxPlaying: compact ? 2 : 5,
  };
}

function progressOf(element: HTMLElement | null) {
  if (!element) return 0;
  const rect = element.getBoundingClientRect();
  const total = rect.height - window.innerHeight;
  return total > 0 ? clamp(-rect.top / total) : 0;
}

type RingCardProps = {
  block: Block;
  index: number;
  angle: number;
  geometry: Geometry;
  playing: boolean;
  onHover: (hovering: boolean) => void;
  onFocusCard: (index: number | null) => void;
};

const RingCard = memo(function RingCard({
  block,
  index,
  angle,
  geometry,
  playing,
  onHover,
  onFocusCard,
}: RingCardProps) {
  const size: CSSProperties = {
    width: geometry.cardW,
    height: geometry.cardH,
    marginLeft: -geometry.cardW / 2,
    marginTop: -geometry.cardH / 2,
  };
  return (
    <>
      <a
        href={block.href}
        className="ob-card"
        data-ob-card={index}
        style={{
          ...size,
          transform: `rotateY(${angle}deg) translateZ(${geometry.radius}px)`,
        }}
        onPointerEnter={() => onHover(true)}
        onPointerLeave={() => onHover(false)}
        onFocus={() => onFocusCard(index)}
        onBlur={() => onFocusCard(null)}
        aria-label={`${block.title}, ${block.categoryLabel}`}
        draggable={false}
      >
        <Preview
          className="ob-card-media"
          src={block.video}
          poster={block.poster}
          mode="active"
          active={playing}
        />
        <span className="ob-card-glow" aria-hidden="true" />
        <span className="ob-card-dim" aria-hidden="true" />
        <span className="ob-card-label" aria-hidden="true">
          <b>{block.title}</b>
          <i>{block.source.label}</i>
        </span>
      </a>
      <span
        className="ob-card-back"
        data-ob-back={index}
        aria-hidden="true"
        style={{
          ...size,
          transform: `rotateY(${angle + 180}deg) translateZ(${-geometry.radius}px)`,
        }}
      >
        <img src={block.poster} alt="" loading="lazy" decoding="async" draggable={false} />
      </span>
    </>
  );
});

type LaunchProps = { pinned: boolean; compact: boolean; reduced: boolean };

export function Launch({ pinned, compact, reduced }: LaunchProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const footRef = useRef<HTMLDivElement>(null);
  const cueRef = useRef<HTMLDivElement>(null);
  const featureRef = useRef<HTMLDivElement>(null);
  const barsRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const timecodeRef = useRef<HTMLSpanElement>(null);

  const blocks = pick(compact ? COMPACT_SLUGS : RING_SLUGS);
  const [geometry, setGeometry] = useState(() =>
    geometryFor(window.innerWidth, window.innerHeight, compact),
  );
  const [playing, setPlaying] = useState<ReadonlySet<number>>(() => new Set());
  const [featureOn, setFeatureOn] = useState(false);
  const [entered, setEntered] = useState(reduced);

  const motion = useRef({
    rot: 0,
    velocity: 0,
    speed: 1,
    hover: false,
    focus: null as number | null,
    alignFrom: null as number | null,
    px: 0,
    py: 0,
    sx: 0,
    sy: 0,
    pressed: false,
    dragged: false,
    startX: 0,
    lastX: 0,
    lastT: 0,
    playKey: "",
    featureOn: false,
    videoTime: 0,
    videoAt: 0,
    progress: 0,
  });

  useEffect(() => {
    const onResize = () =>
      setGeometry(geometryFor(window.innerWidth, window.innerHeight, compact));
    onResize();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [compact]);

  useEffect(() => {
    if (reduced) return;
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [reduced]);

  const onHover = useCallback((hovering: boolean) => {
    motion.current.hover = hovering;
  }, []);
  const onFocusCard = useCallback((index: number | null) => {
    motion.current.focus = index;
  }, []);
  const onFeatureTime = useCallback((seconds: number) => {
    motion.current.videoTime = seconds;
    motion.current.videoAt = performance.now();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const camera = cameraRef.current;
    const ring = ringRef.current;
    if (!section || !stage || !viewport || !camera || !ring) return;
    const faces = Array.from(ring.querySelectorAll<HTMLElement>("[data-ob-card]"));
    const backs = Array.from(ring.querySelectorAll<HTMLElement>("[data-ob-back]"));
    const g = geometry;
    const step = 360 / g.count;
    const m = motion.current;
    let raf = 0;
    let last = performance.now();
    let inView = true;

    const apply = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const p = pinned ? progressOf(section) : 0;
      m.progress = p;
      const copyOut = range(p, 0.012, 0.13);
      const align = smooth(range(p, 0.03, 0.27));
      const fly = easeIn(range(p, 0.2, 0.56));
      const reveal = smooth(range(p, 0.53, 0.6));
      const bars = smooth(range(p, 0.58, 0.68));
      const caption = smooth(range(p, 0.64, 0.76));
      const out = smooth(range(p, 0.92, 1));

      if (!reduced) {
        m.speed = lerp(m.speed, m.hover ? 0.12 : 1, 1 - Math.exp(-dt * 5));
        if (!m.pressed) {
          m.rot += (ORBIT_SPEED * m.speed + m.velocity) * dt * (1 - align);
          m.velocity *= Math.exp(-dt * 2.2);
        }
        if (m.focus !== null && align === 0) {
          m.rot += shortestTurn(m.rot, -m.focus * step) * (1 - Math.exp(-dt * 7));
        }
        m.sx = lerp(m.sx, m.px, 1 - Math.exp(-dt * 3));
        m.sy = lerp(m.sy, m.py, 1 - Math.exp(-dt * 3));
      }
      if (align > 0) {
        if (m.alignFrom === null) m.alignFrom = shortestTurn(m.rot, -FEATURE_INDEX * step);
      } else {
        m.alignFrom = null;
      }
      const rot = m.rot + (m.alignFrom ?? 0) * align;
      const free = 1 - align;
      const tilt = lerp(g.restTilt, 0, align) + m.sy * 6 * free;
      const bank = -m.sx * 3.5 * free;
      const z = lerp(g.restZ, g.flyZ, fly);
      const y = g.restY * free;

      camera.style.transform = `translate3d(0, ${y.toFixed(2)}px, ${z.toFixed(2)}px) rotateX(${tilt.toFixed(3)}deg) rotateZ(${bank.toFixed(3)}deg)`;
      ring.style.transform = `rotateY(${rot.toFixed(3)}deg)`;
      viewport.style.opacity = String(1 - reveal);

      const fade = 1 - range(fly, 0.45, 0.85);
      const candidates: [number, number][] = [];
      for (let i = 0; i < faces.length; i++) {
        const angle = (((i * step + rot) % 360) + 360) % 360;
        const facing = Math.cos((angle * Math.PI) / 180);
        let lit = clamp((facing - 0.1) / 0.85);
        if (i === FEATURE_INDEX) lit = Math.max(lit, align);
        else lit *= 1 - align * 0.6;
        faces[i].style.setProperty("--lit", lit.toFixed(3));
        const back = backs[i];
        if (i !== FEATURE_INDEX) {
          faces[i].style.opacity = fade.toFixed(3);
          if (back) back.style.opacity = fade.toFixed(3);
        }
        const wasPlaying = m.playKey.split(",").includes(String(i));
        if (facing > (wasPlaying ? 0.45 : 0.66)) candidates.push([i, facing]);
      }
      let chosen = candidates
        .sort((a, b) => b[1] - a[1])
        .slice(0, g.maxPlaying)
        .map(([i]) => i);
      if (fly > 0.02) chosen = reveal > 0.5 ? [] : [FEATURE_INDEX];
      const key = chosen.sort((a, b) => a - b).join(",");
      if (key !== m.playKey) {
        m.playKey = key;
        setPlaying(new Set(chosen));
      }

      const hero = heroRef.current;
      if (hero) {
        hero.style.opacity = String(1 - copyOut);
        hero.style.transform = `translate3d(0, ${(-copyOut * 70).toFixed(2)}px, 0) scale(${(1 + copyOut * 0.06).toFixed(4)})`;
        hero.style.filter = copyOut > 0.001 ? `blur(${(copyOut * 12).toFixed(2)}px)` : "";
      }
      const fadeOut = String(clamp(1 - copyOut * 1.6));
      if (footRef.current) footRef.current.style.opacity = fadeOut;
      if (cueRef.current) cueRef.current.style.opacity = fadeOut;
      stage.dataset.phase = p > 0.02 ? "flight" : "rest";

      const featureLayer = featureRef.current;
      if (featureLayer) {
        featureLayer.style.opacity = String(reveal);
        featureLayer.style.transform = `scale(${(1.04 - reveal * 0.04 - out * 0.1).toFixed(4)})`;
        featureLayer.style.borderRadius = `${(out * 28).toFixed(1)}px`;
        const on = reveal > 0.5;
        if (on !== m.featureOn) {
          m.featureOn = on;
          setFeatureOn(on);
        }
      }
      if (barsRef.current) barsRef.current.style.setProperty("--bars", bars.toFixed(3));
      if (captionRef.current) {
        captionRef.current.style.opacity = String(caption);
        captionRef.current.style.transform = `translate3d(0, ${((1 - caption) * 28).toFixed(2)}px, 0)`;
      }
      if (timecodeRef.current && m.featureOn) {
        const elapsed = m.videoAt ? (now - m.videoAt) / 1000 : 0;
        const seconds = (m.videoTime + elapsed) % Math.max(0.1, feature.duration);
        timecodeRef.current.textContent = timecode(seconds);
      }
      sky.warp = fly * (1 - reveal);
    };

    const loop = (now: number) => {
      apply(now);
      raf = requestAnimationFrame(loop);
    };
    const start = () => {
      cancelAnimationFrame(raf);
      if (reduced) {
        apply(performance.now());
        return;
      }
      if (!inView || document.hidden) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (!inView) sky.warp = 0;
      start();
    });
    observer.observe(section);

    const onPointer = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      m.px = (event.clientX / window.innerWidth - 0.5) * 2;
      m.py = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => {
      if (reduced) apply(performance.now());
    };
    apply(performance.now());
    start();
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", start);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", start);
      sky.warp = 0;
    };
  }, [geometry, pinned, reduced]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (reduced || event.button !== 0 || m.progress > 0.02) return;
    if ((event.target as Element).closest("button, input, .ob-hero-foot, .ob-feature")) return;
    m.pressed = true;
    m.dragged = false;
    m.startX = event.clientX;
    m.lastX = event.clientX;
    m.lastT = performance.now();
    m.velocity = 0;
  };
  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    if (!m.pressed) return;
    if (!m.dragged && Math.abs(event.clientX - m.startX) > 6) {
      m.dragged = true;
      event.currentTarget.setPointerCapture(event.pointerId);
      event.currentTarget.dataset.dragging = "true";
    }
    if (m.dragged) {
      const now = performance.now();
      const turn = (event.clientX - m.lastX) * DRAG_DEGREES_PER_PX;
      m.rot += turn;
      const rate = turn / Math.max(0.008, (now - m.lastT) / 1000);
      m.velocity = clamp(lerp(m.velocity, rate, 0.5), -260, 260);
      m.lastT = now;
    }
    m.lastX = event.clientX;
  };
  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const m = motion.current;
    m.pressed = false;
    delete event.currentTarget.dataset.dragging;
    if (performance.now() - m.lastT > 90) m.velocity = 0;
  };
  const onClickCapture = (event: ReactMouseEvent) => {
    const m = motion.current;
    if (m.dragged) {
      event.preventDefault();
      event.stopPropagation();
      m.dragged = false;
    }
  };

  const step = 360 / geometry.count;

  return (
    <>
      <section
        ref={sectionRef}
        id="ob-orbit"
        className="ob-launch"
        data-pinned={pinned ? "true" : "false"}
        aria-labelledby="ob-hero-title"
      >
        <div
          ref={stageRef}
          className="ob-stage"
          data-phase="rest"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={onClickCapture}
        >
          <div className="ob-hero" ref={heroRef} data-in={entered ? "true" : "false"}>
            <p className="ob-hero-kicker">
              <span className="ob-pulse" aria-hidden="true" />
              For HyperFrames · {totalBlocks} blocks
            </p>
            <h1 className="ob-hero-title" id="ob-hero-title">
              <span className="ob-hero-line">
                <Resolve text="Motion blocks" />
              </span>
              <span className="ob-hero-line">
                <Resolve text="for *HyperFrames.*" start={2} />
              </span>
            </h1>
          </div>

          <div className="ob-hero-foot" ref={footRef} data-in={entered ? "true" : "false"}>
            <p>
              Preview every block live, customize its variables in the browser, then
              install the source into your project. You own every line.
            </p>
            <div className="ob-hero-actions">
              <CopyCommand command={installAllCommand} label="Copy the install-all command" />
              <a className="ob-btn" href="/components">
                Browse the catalog <Arrow />
              </a>
            </div>
          </div>

          <div
            ref={viewportRef}
            className="ob-viewport"
            style={{ perspective: `${geometry.perspective}px` }}
          >
            <div ref={cameraRef} className="ob-camera">
              <div
                ref={ringRef}
                className="ob-ring"
                role="group"
                aria-label="Blocks in orbit"
              >
                {blocks.map((block, index) => (
                  <RingCard
                    key={block.slug}
                    block={block}
                    index={index}
                    angle={index * step}
                    geometry={geometry}
                    playing={playing.has(index)}
                    onHover={onHover}
                    onFocusCard={onFocusCard}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="ob-hero-cue" ref={cueRef} aria-hidden="true">
            <span className="ob-hero-cue-line" />
            {pinned ? "Scroll to fly in" : "Drag the ring"}
          </div>

          {pinned ? (
            <div
              ref={featureRef}
              className="ob-feature"
              inert={!featureOn}
              aria-label={`Featured block: ${feature.title}`}
            >
              <Preview
                className="ob-feature-media"
                src={feature.video}
                poster={feature.poster}
                mode="active"
                active={featureOn}
                onTime={onFeatureTime}
              />
              <div className="ob-feature-bars" ref={barsRef} aria-hidden="true">
                <span />
                <span />
              </div>
              <div className="ob-feature-caption" ref={captionRef}>
                <FeatureCaption timecodeRef={timecodeRef} />
              </div>
            </div>
          ) : null}
        </div>
      </section>
      {pinned ? null : <FeatureSection reduced={reduced} />}
    </>
  );
}

function FeatureCaption({
  timecodeRef,
}: {
  timecodeRef?: RefObject<HTMLSpanElement | null>;
}) {
  return (
    <>
      <p className="ob-feature-kicker">
        <span className="ob-rec" aria-hidden="true" />
        Now showing
        <span className="ob-feature-tc" ref={timecodeRef}>
          {timecode(0)}
        </span>
        <span className="ob-feature-dur">/ {timecode(feature.duration)}</span>
      </p>
      <h2 className="ob-feature-title">
        {feature.title}
        <em> in orbit.</em>
      </h2>
      <p className="ob-feature-copy">{feature.description.replaceAll("—", ", ").replaceAll("–", "-")}</p>
      <div className="ob-feature-row">
        <span className="ob-feature-meta">
          {feature.source.label} port · {feature.categoryLabel} · {feature.width}×
          {feature.height}
        </span>
        <a className="ob-btn ob-btn-solid" href={feature.href}>
          Open {feature.title} <Arrow />
        </a>
        <CopyCommand command={installCommandFor(feature.slug)} />
      </div>
    </>
  );
}

function FeatureSection({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useTravelVar(ref, "--ob-travel", !reduced);
  return (
    <section ref={ref} className="ob-feature-static" aria-label={`Featured block: ${feature.title}`}>
      <div className="ob-feature-frame">
        <Preview
          className="ob-feature-media"
          src={feature.video}
          poster={feature.poster}
          mode="visible"
        />
        <div className="ob-feature-bars" aria-hidden="true" style={{ "--bars": 1 } as CSSProperties}>
          <span />
          <span />
        </div>
      </div>
      <div className="ob-feature-caption">
        <FeatureCaption />
      </div>
    </section>
  );
}
