import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import type { World } from "./world";

export type MinimapGeometry = { scale: number; ox: number; oy: number };

type MinimapProps = {
  world: World;
  highlight: Set<string> | null;
  viewRef: RefObject<HTMLDivElement | null>;
  geometryRef: MutableRefObject<MinimapGeometry>;
  onJump: (x: number, y: number, animate: boolean) => void;
};

const WIDTH = 224;

export function Minimap({ world, highlight, viewRef, geometryRef, onJump }: MinimapProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState(0);
  const { bounds } = world;
  const height = Math.round(Math.min(150, Math.max(96, (WIDTH * bounds.h) / bounds.w)));
  const scale = Math.min((WIDTH - 12) / bounds.w, (height - 12) / bounds.h);
  const ox = (WIDTH - bounds.w * scale) / 2 - bounds.x * scale;
  const oy = (height - bounds.h * scale) / 2 - bounds.y * scale;

  useLayoutEffect(() => {
    geometryRef.current = { scale, ox, oy };
  }, [geometryRef, scale, ox, oy]);

  const sheets = useMemo(() => {
    const urls = new Set<string>();
    for (const item of world.items) if (item.sprite) urls.add(item.sprite.url);
    const map = new Map<string, HTMLImageElement>();
    for (const url of urls) {
      const image = new Image();
      image.decoding = "async";
      image.src = url;
      map.set(url, image);
    }
    return map;
  }, [world]);

  useEffect(() => {
    let alive = true;
    for (const image of sheets.values()) {
      if (image.complete) continue;
      image.addEventListener("load", () => alive && setLoaded((value) => value + 1), { once: true });
    }
    return () => {
      alive = false;
    };
  }, [sheets]);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    element.width = WIDTH * dpr;
    element.height = height * dpr;
    const ctx = element.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, WIDTH, height);
    const map = (x: number, y: number) => [x * scale + ox, y * scale + oy] as const;

    for (const frame of world.frames) {
      const [x, y] = map(frame.x, frame.y);
      ctx.fillStyle = frame.id === "home" ? "#ffffff" : frame.tint;
      ctx.fillRect(x, y, frame.w * scale, frame.h * scale);
      ctx.strokeStyle = frame.id === "home" ? "#3b5bff" : "rgba(27,27,31,0.18)";
      ctx.lineWidth = frame.id === "home" ? 1.25 : 0.75;
      ctx.strokeRect(x, y, frame.w * scale, frame.h * scale);
    }

    for (const item of world.items) {
      const [x, y] = map(item.x, item.y);
      const w = Math.max(1, item.w * scale);
      const h = Math.max(1, item.h * scale);
      const sprite = item.sprite;
      const image = sprite ? sheets.get(sprite.url) : undefined;
      const dimmed = highlight && !highlight.has(item.id);
      ctx.globalAlpha = dimmed ? 0.18 : 1;
      if (sprite && image?.complete && image.naturalWidth) {
        ctx.drawImage(
          image,
          sprite.col * sprite.cellWidth,
          sprite.row * sprite.cellHeight,
          sprite.cellWidth,
          sprite.cellHeight,
          x,
          y,
          w,
          h,
        );
      } else {
        ctx.fillStyle = "#d9d7d0";
        ctx.fillRect(x, y, w, h);
      }
      ctx.globalAlpha = 1;
      if (highlight?.has(item.id)) {
        ctx.strokeStyle = "#ff6b3d";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x - 0.75, y - 0.75, w + 1.5, h + 1.5);
      }
    }
  }, [world, highlight, loaded, sheets, height, scale, ox, oy]);

  const toWorld = (event: ReactPointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return [
      (event.clientX - rect.left - ox) / scale,
      (event.clientY - rect.top - oy) / scale,
    ] as const;
  };

  return (
    <div
      className="cv-minimap"
      style={{ width: WIDTH, height }}
      role="img"
      aria-label="Minimap of the board. Click to jump."
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const [x, y] = toWorld(event);
        onJump(x, y, true);
      }}
      onPointerMove={(event) => {
        if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
        const [x, y] = toWorld(event);
        onJump(x, y, false);
      }}
    >
      <canvas ref={canvas} style={{ width: WIDTH, height }} aria-hidden="true" />
      <div className="cv-minimap-view" ref={viewRef} aria-hidden="true" />
    </div>
  );
}
