import type { Rect } from "./world";

export type Insets = { top: number; right: number; bottom: number; left: number };

/** A view is the world point at the centre of the usable area plus the usable width in world units. */
export type View = [ux: number, uy: number, w: number];

type Flight = {
  start: number;
  duration: number;
  at: (t: number) => View;
  ease: (t: number) => number;
  done?: () => void;
};

type FitOptions = { padding?: number; maxZoom?: number; minZoom?: number };

const RHO = 1.25;
const EPSILON = 1e-6;
const FRICTION_PER_MS = 0.9955;

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Van Wijk and Nuij smooth zoom. Long jumps pull back, travel, and push in,
 * which keeps the eye oriented on a large board.
 */
function smoothZoom(from: View, to: View) {
  const [ux0, uy0, w0] = from;
  const [ux1, uy1, w1] = to;
  const dx = ux1 - ux0;
  const dy = uy1 - uy0;
  const d2 = dx * dx + dy * dy;
  const rho2 = RHO * RHO;
  const rho4 = rho2 * rho2;

  if (d2 < EPSILON) {
    const S = Math.log(w1 / w0) / RHO;
    return {
      S: Math.abs(S),
      at: (t: number): View => [ux0 + t * dx, uy0 + t * dy, w0 * Math.exp(RHO * t * S)],
    };
  }

  const d1 = Math.sqrt(d2);
  const b0 = (w1 * w1 - w0 * w0 + rho4 * d2) / (2 * w0 * rho2 * d1);
  const b1 = (w1 * w1 - w0 * w0 - rho4 * d2) / (2 * w1 * rho2 * d1);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const S = (r1 - r0) / RHO;
  const coshR0 = Math.cosh(r0);
  const sinhR0 = Math.sinh(r0);
  return {
    S,
    at: (t: number): View => {
      const s = t * S;
      const u = (w0 / (rho2 * d1)) * (coshR0 * Math.tanh(RHO * s + r0) - sinhR0);
      return [ux0 + u * dx, uy0 + u * dy, (w0 * coshR0) / Math.cosh(RHO * s + r0)];
    },
  };
}

export class Camera {
  tx = 0;
  ty = 0;
  z = 1;
  width = 1;
  height = 1;
  minZoom = 0.04;
  maxZoom = 3;
  insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
  dirty = true;
  reducedMotion = false;

  private vx = 0;
  private vy = 0;
  private flight: Flight | null = null;
  private zoomTarget: { z: number; sx: number; sy: number } | null = null;

  get moving() {
    return Boolean(this.flight || this.zoomTarget || Math.abs(this.vx) > 0.004 || Math.abs(this.vy) > 0.004);
  }

  get flying() {
    return Boolean(this.flight);
  }

  get usable() {
    const { top, right, bottom, left } = this.insets;
    const w = Math.max(80, this.width - left - right);
    const h = Math.max(80, this.height - top - bottom);
    return { w, h, cx: left + w / 2, cy: top + h / 2 };
  }

  setViewport(width: number, height: number) {
    if (width === this.width && height === this.height) return;
    const [ux, uy] = this.view();
    this.width = width;
    this.height = height;
    const { cx, cy } = this.usable;
    this.tx = cx - ux * this.z;
    this.ty = cy - uy * this.z;
    this.dirty = true;
  }

  setInsets(insets: Insets) {
    this.insets = insets;
  }

  toWorld(sx: number, sy: number): [number, number] {
    return [(sx - this.tx) / this.z, (sy - this.ty) / this.z];
  }

  toScreen(x: number, y: number): [number, number] {
    return [x * this.z + this.tx, y * this.z + this.ty];
  }

  /** The visible world rectangle, including areas under floating panels. */
  visibleWorld(margin = 0): Rect {
    const [x, y] = this.toWorld(-margin, -margin);
    return {
      x,
      y,
      w: (this.width + margin * 2) / this.z,
      h: (this.height + margin * 2) / this.z,
    };
  }

  view(): View {
    const { w, cx, cy } = this.usable;
    return [(cx - this.tx) / this.z, (cy - this.ty) / this.z, w / this.z];
  }

  private apply([ux, uy, w]: View) {
    const usable = this.usable;
    this.z = usable.w / w;
    this.tx = usable.cx - ux * this.z;
    this.ty = usable.cy - uy * this.z;
    this.dirty = true;
  }

  stop() {
    this.flight = null;
    this.zoomTarget = null;
    this.vx = 0;
    this.vy = 0;
  }

  panBy(dx: number, dy: number) {
    this.flight = null;
    this.tx += dx;
    this.ty += dy;
    this.dirty = true;
  }

  fling(vx: number, vy: number) {
    if (this.reducedMotion) return;
    const max = 4;
    this.vx = Math.max(-max, Math.min(max, vx));
    this.vy = Math.max(-max, Math.min(max, vy));
  }

  private clampZoom(z: number) {
    return Math.min(this.maxZoom, Math.max(this.minZoom, z));
  }

  zoomAt(sx: number, sy: number, factor: number) {
    this.flight = null;
    this.zoomTarget = null;
    const next = this.clampZoom(this.z * factor);
    const ratio = next / this.z;
    this.tx = sx - (sx - this.tx) * ratio;
    this.ty = sy - (sy - this.ty) * ratio;
    this.z = next;
    this.dirty = true;
  }

  /** Eased zoom for discrete wheel notches; trackpad pinches stay one-to-one. */
  zoomToward(sx: number, sy: number, factor: number) {
    this.flight = null;
    const base = this.zoomTarget?.z ?? this.z;
    this.zoomTarget = { z: this.clampZoom(base * factor), sx, sy };
    if (this.reducedMotion) {
      const target = this.zoomTarget;
      this.zoomTarget = null;
      this.zoomAt(target.sx, target.sy, target.z / this.z);
    }
  }

  fit(rect: Rect, { padding = 48, maxZoom = 1, minZoom = this.minZoom }: FitOptions = {}): View {
    const usable = this.usable;
    const z = Math.max(
      minZoom,
      Math.min(
        maxZoom,
        (usable.w - padding * 2) / Math.max(1, rect.w),
        (usable.h - padding * 2) / Math.max(1, rect.h),
      ),
    );
    return [rect.x + rect.w / 2, rect.y + rect.h / 2, usable.w / z];
  }

  jumpTo(rect: Rect, options?: FitOptions) {
    this.stop();
    this.apply(this.fit(rect, options));
  }

  jumpToView(view: View) {
    this.stop();
    this.apply(view);
  }

  flyTo(
    rect: Rect,
    options: FitOptions & { duration?: number; speed?: number; done?: () => void } = {},
  ) {
    this.flyToView(this.fit(rect, options), options);
  }

  flyToView(target: View, { duration, speed = 1, done }: { duration?: number; speed?: number; done?: () => void } = {}) {
    this.stop();
    if (this.reducedMotion) {
      this.apply(target);
      done?.();
      return;
    }
    const path = smoothZoom(this.view(), target);
    const natural = (Math.abs(path.S) * 1000 * RHO) / Math.SQRT2;
    const length = duration ?? Math.min(2200, Math.max(420, natural * 0.72 * speed));
    this.flight = {
      start: performance.now(),
      duration: length,
      at: path.at,
      ease: length > 500 ? easeInOut : easeOut,
      done,
    };
  }

  zoomBy(factor: number, duration = 260) {
    const [ux, uy, w] = this.view();
    const next = this.clampZoom(this.z * factor);
    this.flyToView([ux, uy, (w * this.z) / next], { duration });
  }

  panSmooth(dx: number, dy: number, duration = 240) {
    const [ux, uy, w] = this.view();
    this.flyToView([ux - dx / this.z, uy - dy / this.z, w], { duration });
  }

  tick(dt: number, now: number) {
    if (this.flight) {
      const flight = this.flight;
      const t = Math.min(1, (now - flight.start) / flight.duration);
      this.apply(flight.at(flight.ease(t)));
      if (t >= 1) {
        this.flight = null;
        flight.done?.();
      }
      return;
    }

    if (this.zoomTarget) {
      const target = this.zoomTarget;
      const k = 1 - Math.exp(-dt / 70);
      const next = this.z + (target.z - this.z) * k;
      const done = Math.abs(target.z - next) / target.z < 0.002;
      const z = done ? target.z : next;
      const ratio = z / this.z;
      this.tx = target.sx - (target.sx - this.tx) * ratio;
      this.ty = target.sy - (target.sy - this.ty) * ratio;
      this.z = z;
      this.dirty = true;
      if (done) this.zoomTarget = null;
    }

    if (Math.abs(this.vx) > 0.004 || Math.abs(this.vy) > 0.004) {
      this.tx += this.vx * dt;
      this.ty += this.vy * dt;
      const decay = FRICTION_PER_MS ** dt;
      this.vx *= decay;
      this.vy *= decay;
      this.dirty = true;
    } else {
      this.vx = 0;
      this.vy = 0;
    }
  }
}
