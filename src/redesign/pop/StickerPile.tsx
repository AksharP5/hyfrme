import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Preview } from "../shared/Preview";
import { blockBySlug } from "../shared/data";
import { useReducedMotion } from "../shared/hooks";

type Spot = [x: number, y: number, rotation: number];

type StickerSpec = {
  slug: string;
  shape: "rect" | "round";
  width: number;
  tone: string;
  ink: string;
  depth: number;
  home: Spot;
  compact: Spot;
};

// Listed bottom of the pile first, so every label tab stays visible.
const specs: StickerSpec[] = [
  { slug: "icon-heart", shape: "round", width: 128, tone: "#ff5ca8", ink: "#111", depth: 20, home: [0.86, 0.08, 12], compact: [0.9, 0.02, 11] },
  { slug: "kinetic-warp", shape: "rect", width: 320, tone: "#ff5ca8", ink: "#111", depth: 6, home: [0.34, 0.18, -7], compact: [0.34, 0.22, -6] },
  { slug: "shader-liquid-metal", shape: "rect", width: 280, tone: "#3ee6a8", ink: "#111", depth: 12, home: [0.76, 0.34, 7], compact: [0.72, 0.3, 7] },
  { slug: "extrude-pop", shape: "rect", width: 300, tone: "#ff7a1a", ink: "#111", depth: 8, home: [0.34, 0.54, 4], compact: [0.3, 0.42, 4] },
  { slug: "snapcn-orbit-gallery", shape: "rect", width: 290, tone: "#3d7bff", ink: "#fff", depth: 16, home: [0.72, 0.73, -5], compact: [0.66, 0.48, -5] },
  { slug: "icon-rocket", shape: "round", width: 146, tone: "#ffe14d", ink: "#111", depth: 22, home: [0.12, 0.8, -10], compact: [0.14, 0.46, -10] },
];

type Body = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  rest: number;
  homeX: number;
  homeY: number;
  homeRot: number;
  w: number;
  h: number;
  mode: "rest" | "drag" | "fly" | "home";
  grabX: number;
  grabY: number;
  pointerId: number;
  trail: { t: number; x: number; y: number }[];
  originX: number;
  originY: number;
  moved: boolean;
  touched: boolean;
  delay: number;
};

type Bounds = { left: number; top: number; right: number; bottom: number };

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

function makeBody(): Body {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rot: 0,
    vr: 0,
    rest: 0,
    homeX: 0,
    homeY: 0,
    homeRot: 0,
    w: 0,
    h: 0,
    mode: "rest",
    grabX: 0,
    grabY: 0,
    pointerId: -1,
    trail: [],
    originX: 0,
    originY: 0,
    moved: false,
    touched: false,
    delay: 0,
  };
}

export function StickerPile() {
  const pile = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const bodies = useRef<Body[]>(specs.map(makeBody));
  const order = useRef<number[]>(specs.map((_, index) => index));
  const bounds = useRef<Bounds>({ left: 0, top: 0, right: 0, bottom: 0 });
  const frame = useRef(0);
  const last = useRef(0);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  const [messy, setMessy] = useState(false);

  const apply = useCallback((index: number) => {
    const body = bodies.current[index];
    const element = cards.current[index];
    if (!element) return;
    element.style.transform = `translate3d(${body.x.toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${body.rot.toFixed(2)}deg)`;
  }, []);

  const applyOrder = useCallback(() => {
    order.current.forEach((index, depth) => {
      const element = cards.current[index];
      if (element) element.style.zIndex = String(depth + 1);
    });
  }, []);

  const raise = useCallback(
    (index: number) => {
      order.current = [...order.current.filter((value) => value !== index), index];
      applyOrder();
    },
    [applyOrder],
  );

  const measureBounds = useCallback(() => {
    const element = pile.current;
    const hero = element?.closest<HTMLElement>(".pp-hero");
    if (!element || !hero) return;
    const p = element.getBoundingClientRect();
    const h = hero.getBoundingClientRect();
    bounds.current = {
      left: h.left - p.left + 8,
      top: h.top - p.top + 10,
      right: h.right - p.left - 8,
      bottom: h.bottom - p.top - 8,
    };
  }, []);

  const step = useCallback(
    (now: number) => {
      const dt = Math.min(0.034, Math.max(0.001, (now - last.current) / 1000));
      last.current = now;
      let active = false;
      const b = bounds.current;
      bodies.current.forEach((body, index) => {
        if (body.delay > 0) {
          body.delay -= dt * 1000;
          active = true;
          if (body.delay <= 0) {
            const element = cards.current[index];
            if (element) element.style.opacity = "1";
          }
          return;
        }
        if (body.mode === "drag") {
          const target = body.rest * 0.3 + clamp(body.vx * 0.02, -24, 24);
          const accel = (target - body.rot) * 320 - body.vr * 22;
          body.vr += accel * dt;
          body.rot += body.vr * dt;
          active = true;
        } else if (body.mode === "fly") {
          body.x += body.vx * dt;
          body.y += body.vy * dt;
          const decay = Math.pow(0.03, dt);
          body.vx *= decay;
          body.vy *= decay;
          const minX = b.left;
          const maxX = b.right - body.w;
          const minY = b.top;
          const maxY = b.bottom - body.h;
          if (body.x < minX) {
            body.x = minX;
            body.vx = Math.abs(body.vx) * 0.55;
            body.vr += body.vy * 0.04;
          } else if (body.x > maxX) {
            body.x = maxX;
            body.vx = -Math.abs(body.vx) * 0.55;
            body.vr -= body.vy * 0.04;
          }
          if (body.y < minY) {
            body.y = minY;
            body.vy = Math.abs(body.vy) * 0.55;
            body.vr -= body.vx * 0.04;
          } else if (body.y > maxY) {
            body.y = maxY;
            body.vy = -Math.abs(body.vy) * 0.55;
            body.vr += body.vx * 0.04;
          }
          const target = body.rest + clamp(body.vx * 0.012, -16, 16);
          const accel = (target - body.rot) * 110 - body.vr * 9;
          body.vr += accel * dt;
          body.rot += body.vr * dt;
          const settled =
            Math.hypot(body.vx, body.vy) < 5 &&
            Math.abs(body.vr) < 0.5 &&
            Math.abs(body.rot - body.rest) < 0.15;
          if (settled) {
            body.vx = 0;
            body.vy = 0;
            body.vr = 0;
            body.rot = body.rest;
            body.mode = "rest";
          } else {
            active = true;
          }
        } else if (body.mode === "home") {
          const ax = (body.homeX - body.x) * 170 - body.vx * 15;
          const ay = (body.homeY - body.y) * 170 - body.vy * 15;
          body.vx += ax * dt;
          body.vy += ay * dt;
          body.x += body.vx * dt;
          body.y += body.vy * dt;
          const ar = (body.homeRot - body.rot) * 170 - body.vr * 13;
          body.vr += ar * dt;
          body.rot += body.vr * dt;
          const settled =
            Math.hypot(body.homeX - body.x, body.homeY - body.y) < 0.4 &&
            Math.hypot(body.vx, body.vy) < 4 &&
            Math.abs(body.homeRot - body.rot) < 0.1 &&
            Math.abs(body.vr) < 0.5;
          if (settled) {
            body.x = body.homeX;
            body.y = body.homeY;
            body.rot = body.homeRot;
            body.rest = body.homeRot;
            body.vx = body.vy = body.vr = 0;
            body.mode = "rest";
          } else {
            active = true;
          }
        }
        apply(index);
      });
      frame.current = active ? requestAnimationFrame(step) : 0;
    },
    [apply],
  );

  const wake = useCallback(() => {
    if (frame.current) return;
    last.current = performance.now();
    frame.current = requestAnimationFrame(step);
  }, [step]);

  const layout = useCallback(
    (entrance = false) => {
      const element = pile.current;
      if (!element) return;
      const width = element.clientWidth;
      const height = element.clientHeight;
      const compact = width < 560;
      measureBounds();
      specs.forEach((spec, index) => {
        const card = cards.current[index];
        const body = bodies.current[index];
        if (!card) return;
        body.w = card.offsetWidth;
        body.h = card.offsetHeight;
        const [fx, fy, rotation] = compact ? spec.compact : spec.home;
        body.homeX = fx * width - body.w / 2;
        body.homeY = fy * height - body.h / 2;
        body.homeRot = rotation;
        if (entrance) {
          body.x = body.homeX + (index % 2 ? 90 : -90);
          body.y = body.homeY - 320 - index * 20;
          body.rot = rotation + (index % 2 ? 38 : -38);
          body.rest = rotation;
          body.mode = "home";
          body.delay = 180 + index * 110;
          card.style.opacity = "0";
        } else if (!body.touched) {
          body.x = body.homeX;
          body.y = body.homeY;
          body.rot = body.homeRot;
          body.rest = body.homeRot;
          body.mode = "rest";
        } else {
          const b = bounds.current;
          body.x = clamp(body.x, b.left, Math.max(b.left, b.right - body.w));
          body.y = clamp(body.y, b.top, Math.max(b.top, b.bottom - body.h));
        }
        apply(index);
      });
      if (entrance) wake();
    },
    [apply, measureBounds, wake],
  );

  useEffect(() => {
    applyOrder();
    layout(!reducedRef.current);
    const element = pile.current;
    if (!element) return;
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) {
        first = false;
        return;
      }
      layout(false);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
      frame.current = 0;
    };
  }, [applyOrder, layout]);

  const localPoint = (event: ReactPointerEvent) => {
    const rect = pile.current!.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>, index: number) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    const body = bodies.current[index];
    const point = localPoint(event);
    measureBounds();
    event.currentTarget.setPointerCapture(event.pointerId);
    body.mode = "drag";
    body.delay = 0;
    event.currentTarget.style.opacity = "1";
    body.pointerId = event.pointerId;
    body.grabX = point.x - body.x;
    body.grabY = point.y - body.y;
    body.vx = 0;
    body.vy = 0;
    body.moved = false;
    body.originX = body.x;
    body.originY = body.y;
    body.trail = [{ t: event.timeStamp, x: body.x, y: body.y }];
    event.currentTarget.dataset.dragging = "true";
    raise(index);
    wake();
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>, index: number) => {
    const body = bodies.current[index];
    if (body.mode !== "drag" || body.pointerId !== event.pointerId) return;
    const point = localPoint(event);
    const b = bounds.current;
    const nextX = clamp(point.x - body.grabX, b.left - body.w * 0.3, b.right - body.w * 0.7);
    const nextY = clamp(point.y - body.grabY, b.top - 40, b.bottom - body.h * 0.5);
    const previous = body.trail[body.trail.length - 1];
    const elapsed = Math.max(1, event.timeStamp - previous.t) / 1000;
    body.vx = body.vx * 0.6 + ((nextX - previous.x) / elapsed) * 0.4;
    body.vy = body.vy * 0.6 + ((nextY - previous.y) / elapsed) * 0.4;
    body.x = nextX;
    body.y = nextY;
    body.trail.push({ t: event.timeStamp, x: nextX, y: nextY });
    if (body.trail.length > 8) body.trail.shift();
    if (!body.moved && Math.hypot(nextX - body.originX, nextY - body.originY) > 4) {
      body.moved = true;
      if (!body.touched) {
        body.touched = true;
        setMessy(true);
      }
    }
    apply(index);
  };

  const release = (event: ReactPointerEvent<HTMLDivElement>, index: number) => {
    const body = bodies.current[index];
    if (body.mode !== "drag" || body.pointerId !== event.pointerId) return;
    delete event.currentTarget.dataset.dragging;
    const recent = body.trail.filter((sample) => event.timeStamp - sample.t < 90);
    const first = recent[0];
    const latest = body.trail[body.trail.length - 1];
    let vx = 0;
    let vy = 0;
    if (first && latest && latest.t > first.t) {
      const seconds = (latest.t - first.t) / 1000;
      vx = (latest.x - first.x) / seconds;
      vy = (latest.y - first.y) / seconds;
    }
    const speed = Math.hypot(vx, vy);
    const max = 2600;
    if (speed > max) {
      vx *= max / speed;
      vy *= max / speed;
    }
    if (reducedRef.current) {
      vx = 0;
      vy = 0;
    }
    body.vx = vx;
    body.vy = vy;
    body.vr += vx * 0.05;
    body.rest = clamp(body.rot * 0.5 + (Math.random() - 0.5) * 10, -14, 14);
    body.mode = "fly";
    body.pointerId = -1;
    wake();
  };

  const onClickCapture = (event: ReactMouseEvent<HTMLDivElement>, index: number) => {
    const body = bodies.current[index];
    if (body.moved) {
      event.preventDefault();
      event.stopPropagation();
      body.moved = false;
      return;
    }
    if ((event.target as HTMLElement).closest("a")) return;
    raise(index);
    const wobble = cards.current[index]?.querySelector<HTMLElement>(".pp-sticker-wobble");
    if (wobble && !reducedRef.current) {
      wobble.animate(
        [
          { transform: "scale(1) rotate(0deg)" },
          { transform: "scale(1.08) rotate(-4deg)", offset: 0.3 },
          { transform: "scale(0.97) rotate(3deg)", offset: 0.6 },
          { transform: "scale(1) rotate(0deg)" },
        ],
        { duration: 520, easing: "ease-out" },
      );
    }
  };

  const tidy = () => {
    measureBounds();
    bodies.current.forEach((body) => {
      body.touched = false;
      body.mode = "home";
    });
    order.current = specs.map((_, index) => index);
    applyOrder();
    setMessy(false);
    wake();
  };

  const shuffle = () => {
    const [bottom, ...others] = order.current;
    order.current = [...others, bottom];
    applyOrder();
    const element = cards.current[order.current[order.current.length - 1]];
    const wobble = element?.querySelector<HTMLElement>(".pp-sticker-wobble");
    if (wobble && !reducedRef.current) {
      wobble.animate(
        [
          { transform: "translateY(0) scale(1)" },
          { transform: "translateY(-18px) scale(1.06)", offset: 0.35 },
          { transform: "translateY(0) scale(1)" },
        ],
        { duration: 460, easing: "cubic-bezier(.3,1.6,.5,1)" },
      );
    }
  };

  return (
    <div className="pp-pile" ref={pile}>
      {specs.map((spec, index) => {
        const block = blockBySlug.get(spec.slug);
        if (!block) return null;
        const style = {
          "--w": String(spec.width),
          "--tone": spec.tone,
          "--tone-ink": spec.ink,
          "--depth": String(spec.depth),
        } as CSSProperties;
        return (
          <div
            key={spec.slug}
            ref={(element) => {
              cards.current[index] = element;
            }}
            className={`pp-sticker pp-sticker--${spec.shape}`}
            style={style}
            onPointerDown={(event) => onPointerDown(event, index)}
            onPointerMove={(event) => onPointerMove(event, index)}
            onPointerUp={(event) => release(event, index)}
            onPointerCancel={(event) => release(event, index)}
            onClickCapture={(event) => onClickCapture(event, index)}
            onDragStart={(event) => event.preventDefault()}
          >
            <div className="pp-sticker-parallax">
              <div className="pp-sticker-wobble">
                <div className="pp-sticker-face">
                  <Preview
                    className="pp-sticker-media"
                    src={block.video}
                    poster={block.poster}
                    alt=""
                    fit="cover"
                  />
                  <a className="pp-sticker-tab" href={block.href} draggable={false}>
                    <span>{block.title}</span>
                    <svg viewBox="0 0 16 16" aria-hidden="true">
                      <path d="M4 12 12 4M6 4h6v6" />
                    </svg>
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })}
      <p className="pp-pile-note" aria-hidden="true">
        <span className="pp-pile-note-fine">
          psst. they're draggable.
          <br />
          go on, throw one!
        </span>
        <span className="pp-pile-note-touch">tap a sticker to peel it</span>
        <svg viewBox="0 0 120 70">
          <path d="M8 10c30 -6 62 4 78 24c6 8 8 16 6 26" />
          <path d="M80 50l12 12l10-16" />
        </svg>
      </p>
      <div className="pp-pile-actions">
        {messy ? (
          <button type="button" className="pp-pile-button" onClick={tidy}>
            Tidy the pile
          </button>
        ) : null}
        <button type="button" className="pp-pile-button pp-pile-shuffle" onClick={shuffle}>
          Shuffle
        </button>
      </div>
    </div>
  );
}
