import { useEffect, useRef } from "react";
import { useInView, usePageVisible, useReducedMotion } from "../shared/hooks";

const BAR_LUMA = [0.75, 0.67, 0.53, 0.44, 0.31, 0.23, 0.08];
const LOW_LUMA = [0.12, 1, 0.1, 0.02, 0, 0.02, 0.04, 0.02];
const LOW_SPAN = [5, 5, 5, 5, 4 / 3, 4 / 3, 4 / 3, 4];

/** Hue angle (degrees) and relative radius of each 75% bar on a vectorscope. */
const TARGETS: { name: string; angle: number; radius: number }[] = [
  { name: "Yl", angle: 167.1, radius: 0.45 },
  { name: "Cy", angle: 283.4, radius: 0.63 },
  { name: "G", angle: 240.7, radius: 0.59 },
  { name: "Mg", angle: 60.7, radius: 0.59 },
  { name: "R", angle: 103.4, radius: 0.63 },
  { name: "B", angle: 347.1, radius: 0.45 },
];

function noise(x: number, t: number) {
  return (
    Math.sin(x * 12.9898 + t * 3.1) * 0.5 +
    Math.sin(x * 78.233 - t * 1.7) * 0.3 +
    Math.sin(x * 3.7 + t * 0.6) * 0.2
  );
}

function drawWaveform(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  dpr: number,
) {
  ctx.clearRect(0, 0, width, height);
  const top = 10 * dpr;
  const bottom = height - 14 * dpr;
  const span = bottom - top;
  const y = (level: number) => bottom - level * span;

  ctx.strokeStyle = "rgba(232, 230, 223, 0.14)";
  ctx.lineWidth = dpr;
  ctx.fillStyle = "rgba(232, 230, 223, 0.38)";
  ctx.font = `${9 * dpr}px "Hf JetBrains Mono", monospace`;
  for (const level of [0, 0.25, 0.5, 0.75, 1]) {
    ctx.beginPath();
    ctx.moveTo(24 * dpr, y(level));
    ctx.lineTo(width, y(level));
    ctx.stroke();
    ctx.fillText(String(Math.round(level * 100)), 2 * dpr, y(level) + 3 * dpr);
  }

  const left = 26 * dpr;
  const plot = width - left - 4 * dpr;
  const step = 2 * dpr;
  const sweep = (t * 0.18) % 1;
  ctx.globalCompositeOperation = "lighter";
  for (let x = 0; x < plot; x += step) {
    const u = x / plot;
    const bar = BAR_LUMA[Math.min(6, Math.floor(u * 7))];
    let acc = 0;
    let low = LOW_LUMA[0];
    for (let index = 0; index < LOW_SPAN.length; index += 1) {
      acc += LOW_SPAN[index] / 28;
      if (u < acc) {
        low = LOW_LUMA[index];
        break;
      }
    }
    const near = Math.max(0, 1 - Math.abs(u - sweep) * 9);
    for (const [level, weight] of [
      [bar, 1],
      [low, 0.45],
    ] as const) {
      const jitter = noise(u * 40 + level, t) * 0.012;
      const alpha = (0.32 + near * 0.35) * weight;
      ctx.fillStyle = `rgba(109, 255, 168, ${alpha})`;
      ctx.fillRect(left + x, y(level + jitter) - dpr, step * 0.9, 2.4 * dpr);
      ctx.fillStyle = `rgba(255, 176, 0, ${alpha * 0.55})`;
      ctx.fillRect(left + x, y(level - jitter * 0.6) - dpr * 0.5, step * 0.9, 1.4 * dpr);
    }
  }
  ctx.globalCompositeOperation = "source-over";
}

function drawVector(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  t: number,
  dpr: number,
) {
  ctx.clearRect(0, 0, width, height);
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) / 2 - 8 * dpr;

  ctx.strokeStyle = "rgba(232, 230, 223, 0.16)";
  ctx.lineWidth = dpr;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.75, 0, Math.PI * 2);
  ctx.setLineDash([2 * dpr, 4 * dpr]);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.lineTo(cx + r, cy);
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx, cy + r);
  ctx.stroke();

  const points = TARGETS.map((target) => {
    const angle = (target.angle * Math.PI) / 180;
    const radius = (target.radius / 0.63) * r * 0.82;
    return { ...target, x: cx + Math.cos(angle) * radius, y: cy - Math.sin(angle) * radius };
  });

  ctx.font = `${9 * dpr}px "Hf JetBrains Mono", monospace`;
  for (const point of points) {
    const box = 9 * dpr;
    ctx.strokeStyle = "rgba(232, 230, 223, 0.32)";
    ctx.strokeRect(point.x - box / 2, point.y - box / 2, box, box);
    ctx.fillStyle = "rgba(232, 230, 223, 0.42)";
    const dx = point.x > cx ? 9 : -9 - point.name.length * 5.5;
    ctx.fillText(point.name, point.x + dx * dpr, point.y + 3 * dpr);
  }

  const trace = (color: string, wobble: number, width: number) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8 * dpr;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    points.forEach((point, index) => {
      const jx = noise(index + t * 0.7, t) * wobble * dpr;
      const jy = noise(index * 1.7 - t * 0.5, t) * wobble * dpr;
      ctx.lineTo(point.x + jx, point.y + jy);
    });
    ctx.lineTo(cx, cy);
    ctx.stroke();
    ctx.shadowBlur = 0;
  };
  ctx.globalCompositeOperation = "lighter";
  trace("rgba(109, 255, 168, 0.75)", 1.6, 1.6 * dpr);
  trace("rgba(255, 176, 0, 0.5)", 1.2, 1 * dpr);
  ctx.globalCompositeOperation = "source-over";

  const spin = t * 0.9;
  ctx.fillStyle = "rgba(109, 255, 168, 0.9)";
  ctx.beginPath();
  ctx.arc(cx + Math.cos(spin) * 2 * dpr, cy + Math.sin(spin) * 2 * dpr, 2.2 * dpr, 0, Math.PI * 2);
  ctx.fill();
}

/** Decorative waveform and vectorscope showing two nearly identical traces. */
export function Scopes() {
  const wrap = useRef<HTMLDivElement>(null);
  const waveform = useRef<HTMLCanvasElement>(null);
  const vector = useRef<HTMLCanvasElement>(null);
  const inView = useInView(wrap, { threshold: 0.05 });
  const visible = usePageVisible();
  const reduced = useReducedMotion();

  useEffect(() => {
    const wf = waveform.current;
    const vec = vector.current;
    const wfCtx = wf?.getContext("2d");
    const vecCtx = vec?.getContext("2d");
    if (!wf || !vec || !wfCtx || !vecCtx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let time = 1.2;
    const size = () => {
      for (const canvas of [wf, vec]) {
        const rect = canvas.getBoundingClientRect();
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
      }
    };
    const draw = () => {
      drawWaveform(wfCtx, wf.width, wf.height, time, dpr);
      drawVector(vecCtx, vec.width, vec.height, time, dpr);
    };
    size();
    draw();
    const observer = new ResizeObserver(() => {
      size();
      draw();
    });
    observer.observe(wf);
    observer.observe(vec);
    let raf = 0;
    let last = 0;
    const start = performance.now();
    const loop = (now: number) => {
      if (now - last > 33) {
        last = now;
        time = 1.2 + (now - start) / 1000;
        draw();
      }
      raf = requestAnimationFrame(loop);
    };
    if (inView && visible && !reduced) raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [inView, visible, reduced]);

  return (
    <div className="br-scopes" ref={wrap} aria-hidden="true">
      <div className="br-scope br-scope--wfm">
        <span className="br-scope-label">WFM · Luma</span>
        <canvas ref={waveform} />
      </div>
      <div className="br-scope br-scope--vec">
        <span className="br-scope-label">Vector</span>
        <canvas ref={vector} />
      </div>
      <span className="br-scope-legend">
        <span className="br-scope-a">A upstream</span>
        <span className="br-scope-b">B Hyfrme</span>
      </span>
    </div>
  );
}
