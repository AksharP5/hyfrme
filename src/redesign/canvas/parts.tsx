import { memo, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import { Preview } from "../shared/Preview";
import { installAllCommand, pick, timecode, totalBlocks } from "../shared/data";
import { useCopy } from "../shared/hooks";
import {
  LABEL_HEIGHT,
  type BoardFrame,
  type BoardItem,
  type Connector,
  type Rect,
  type Sprite,
  type Sticky,
} from "./world";

export type Lod = "far" | "near";

export const lodFor = (z: number): Lod => (z < 0.3 ? "far" : "near");

/** Discrete zoom buckets let CSS resize labels without per-frame style work. */
export const zoomBucket = (z: number) =>
  z < 0.3 ? 0 : z < 0.5 ? 1 : z < 0.75 ? 2 : z < 1.1 ? 3 : z < 1.7 ? 4 : 5;

export function spriteStyle(sprite: Sprite): CSSProperties {
  const cols = sprite.sheetWidth / sprite.cellWidth;
  const rows = sprite.sheetHeight / sprite.cellHeight;
  return {
    backgroundImage: `url(${sprite.url})`,
    backgroundSize: `${cols * 100}% ${rows * 100}%`,
    backgroundPosition: `${cols > 1 ? (sprite.col / (cols - 1)) * 100 : 0}% ${
      rows > 1 ? (sprite.row / (rows - 1)) * 100 : 0
    }%`,
  };
}

export function itemMeta(item: BoardItem) {
  if (item.kind === "block") {
    return {
      title: item.block.title,
      href: item.block.href,
      poster: item.block.poster,
      video: item.block.video,
      label: `${item.block.title}, ${item.block.categoryLabel}`,
    };
  }
  return {
    title: item.showcase.title,
    href: `/showcases/${item.showcase.slug}`,
    poster: item.showcase.posterUrl,
    video: item.showcase.previewUrl,
    label: `${item.showcase.title}, showcase film`,
  };
}

type TileProps = {
  item: BoardItem;
  lod: Lod;
  live: boolean;
  dim: boolean;
  match: boolean;
  selected: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
  onZoom: (id: string) => void;
  onFocusItem: (id: string) => void;
};

export const Tile = memo(function Tile({
  item,
  lod,
  live,
  dim,
  match,
  selected,
  onHover,
  onSelect,
  onZoom,
  onFocusItem,
}: TileProps) {
  const meta = itemMeta(item);
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSelect(item.id);
  };
  return (
    <a
      className="cv-tile"
      data-item={item.id}
      data-kind={item.kind === "block" ? item.block.category : "showcase"}
      data-dim={dim || undefined}
      data-match={match || undefined}
      data-selected={selected || undefined}
      href={meta.href}
      draggable={false}
      aria-label={meta.label}
      style={{
        left: item.x,
        top: item.y - LABEL_HEIGHT,
        width: item.w,
        height: item.h + LABEL_HEIGHT,
      }}
      onClick={onClick}
      onDoubleClick={(event) => {
        event.preventDefault();
        onZoom(item.id);
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") onHover(item.id);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") onHover(null);
      }}
      onFocus={() => onFocusItem(item.id)}
    >
      <span className="cv-tile-name">{meta.title}</span>
      <span className="cv-tile-media">
        {item.sprite ? <span className="cv-tile-sprite" style={spriteStyle(item.sprite)} /> : null}
        {lod === "near" ? (
          <img src={meta.poster} alt="" loading="lazy" decoding="async" draggable={false} />
        ) : null}
        {live && lod === "near" ? (
          <Preview className="cv-tile-video" src={meta.video} poster={meta.poster} mode="visible" />
        ) : null}
      </span>
    </a>
  );
});

export const FrameView = memo(function FrameView({ frame }: { frame: BoardFrame }) {
  return (
    <section
      className="cv-frame"
      data-frame={frame.id}
      aria-labelledby={`cv-frame-${frame.id}`}
      style={
        {
          left: frame.x,
          top: frame.y,
          width: frame.w,
          height: frame.h,
          "--cv-tint": frame.tint,
        } as CSSProperties
      }
    >
      <header className="cv-frame-head">
        <p className="cv-frame-eyebrow">
          <span className="cv-frame-key">{frame.key}</span>
          Frame · {frame.count} {frame.unit}
        </p>
        <h2 className="cv-frame-title" id={`cv-frame-${frame.id}`}>
          {frame.title}
          <sup>{frame.count}</sup>
        </h2>
        <p className="cv-frame-blurb">
          {frame.blurb}{" "}
          <a href={frame.href} draggable={false}>
            Open in the catalog ↗
          </a>
        </p>
      </header>
      {frame.sections.map((section) => (
        <div
          className="cv-section-head"
          key={section.label}
          style={{ left: section.x - frame.x, top: section.y - frame.y, width: section.w }}
        >
          <span>{section.label}</span>
          <span>{section.count}</span>
        </div>
      ))}
    </section>
  );
});

export const StickyView = memo(function StickyView({ sticky, index }: { sticky: Sticky; index: number }) {
  return (
    <aside
      className="cv-sticky"
      data-tone={sticky.tone}
      data-sticky={sticky.id}
      style={
        {
          left: sticky.x,
          top: sticky.y,
          width: sticky.w,
          minHeight: sticky.h,
          "--cv-rot": `${sticky.rotate}deg`,
          "--cv-delay": `${index * 90}ms`,
        } as CSSProperties
      }
    >
      {sticky.eyebrow ? <span className="cv-sticky-eyebrow">{sticky.eyebrow}</span> : null}
      <p>{sticky.text}</p>
    </aside>
  );
});

export const ConnectorView = memo(function ConnectorView({
  connector,
  index,
}: {
  connector: Connector;
  index: number;
}) {
  const [x1, y1] = connector.from;
  const [x2, y2] = connector.to;
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const cx = mx - dy * connector.bend;
  const cy = my + dx * connector.bend;
  const pad = 40;
  const minX = Math.min(x1, x2, cx) - pad;
  const minY = Math.min(y1, y2, cy) - pad;
  const maxX = Math.max(x1, x2, cx) + pad;
  const maxY = Math.max(y1, y2, cy) + pad;
  const local = (x: number, y: number) => `${(x - minX).toFixed(1)} ${(y - minY).toFixed(1)}`;
  const angle = Math.atan2(y2 - cy, x2 - cx);
  const head = 16;
  const spread = 0.46;
  const left = [x2 - head * Math.cos(angle - spread), y2 - head * Math.sin(angle - spread)];
  const right = [x2 - head * Math.cos(angle + spread), y2 - head * Math.sin(angle + spread)];
  return (
    <svg
      className="cv-connector"
      aria-hidden="true"
      style={
        {
          left: minX,
          top: minY,
          width: maxX - minX,
          height: maxY - minY,
          "--cv-delay": `${320 + index * 140}ms`,
        } as CSSProperties
      }
      viewBox={`0 0 ${maxX - minX} ${maxY - minY}`}
    >
      <path
        className="cv-connector-line"
        pathLength={1}
        d={`M ${local(x1, y1)} Q ${local(cx, cy)} ${local(x2, y2)}`}
      />
      <path
        className="cv-connector-head"
        d={`M ${local(left[0], left[1])} L ${local(x2, y2)} L ${local(right[0], right[1])}`}
      />
      <circle className="cv-connector-dot" cx={x1 - minX} cy={y1 - minY} r={5} />
    </svg>
  );
});

const heroReel = pick([
  "kinetic-warp",
  "shader-liquid-metal",
  "extrude-pop",
  "chat-to-preview-layout",
  "ember-burn",
  "glass-code-block",
  "matrix-decode",
  "halftone-print",
]);

type HeroProps = {
  rect: Rect;
  portrait: boolean;
  touring: boolean;
  onTour: () => void;
  onGoTo: (slug: string) => void;
};

export function HeroFrame({ rect, portrait, touring, onTour, onGoTo }: HeroProps) {
  const [index, setIndex] = useState(0);
  const current = heroReel[index];
  const { copied, copy } = useCopy();
  const bar = useRef<HTMLSpanElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const lastTime = useRef(0);

  const onTime = (seconds: number, duration: number) => {
    const total = duration || current.duration;
    if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, seconds / total)})`;
    if (clock.current) clock.current.textContent = `${timecode(seconds)} / ${timecode(total)}`;
    if (seconds + 0.25 < lastTime.current) {
      lastTime.current = 0;
      setIndex((value) => (value + 1) % heroReel.length);
      return;
    }
    lastTime.current = seconds;
  };

  const choose = (next: number) => {
    lastTime.current = 0;
    setIndex(next);
  };

  return (
    <div
      className="cv-hero"
      data-portrait={portrait || undefined}
      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
    >
      <div className="cv-hero-copy">
        <p className="cv-hero-eyebrow">
          <span className="cv-live-dot" aria-hidden="true" />
          The Hyfrme library · {totalBlocks} blocks
        </p>
        <h1 className="cv-hero-title">
          Motion blocks for HyperFrames, as{" "}
          <span className="cv-hero-select">
            source you own
            <span className="cv-handle" data-corner="tl" aria-hidden="true" />
            <span className="cv-handle" data-corner="tr" aria-hidden="true" />
            <span className="cv-handle" data-corner="bl" aria-hidden="true" />
            <span className="cv-handle" data-corner="br" aria-hidden="true" />
          </span>
          .
        </h1>
        <p className="cv-hero-sub">
          Every block is on this board. Preview any of them, customize supported variables in
          the browser, then install the source into your project. There is no runtime
          dependency.
        </p>
        <div className="cv-install">
          <span className="cv-install-label">Install all</span>
          <code>
            <span aria-hidden="true">$ </span>
            {installAllCommand}
          </code>
          <button
            type="button"
            className="cv-install-copy"
            onClick={() => void copy(installAllCommand)}
            aria-label="Copy the install-all command"
          >
            {copied === installAllCommand ? "Copied" : "Copy"}
          </button>
        </div>
        <div className="cv-hero-actions">
          <a className="cv-button" data-variant="ink" href="/components?category=components" draggable={false}>
            Browse components
          </a>
          <button type="button" className="cv-button" onClick={onTour}>
            {touring ? "Stop the tour" : "Tour the board"}
          </button>
        </div>
      </div>

      <figure className="cv-player">
        <div className="cv-player-top">
          <span className="cv-player-file">{current.slug}.html</span>
          <span className="cv-player-clock" ref={clock}>
            {timecode(0)} / {timecode(current.duration)}
          </span>
        </div>
        <div className="cv-player-screen">
          <Preview
            key={current.slug}
            src={current.video}
            poster={current.poster}
            mode="visible"
            onTime={onTime}
            alt={`${current.title} preview`}
          />
        </div>
        <div className="cv-player-track" aria-hidden="true">
          <span ref={bar} />
        </div>
        <figcaption className="cv-player-meta">
          <a href={`/components/${current.slug}`} draggable={false}>
            <strong>{current.title}</strong>
            <span>
              {current.descriptor} · {current.source.label}
            </span>
          </a>
          <button type="button" className="cv-button" data-size="sm" onClick={() => onGoTo(current.slug)}>
            Go to block
          </button>
        </figcaption>
        <div className="cv-player-reel" role="group" aria-label="Featured blocks">
          {heroReel.map((block, position) => (
            <button
              type="button"
              key={block.slug}
              aria-label={`Play ${block.title}`}
              aria-pressed={position === index}
              onClick={() => choose(position)}
            >
              <img src={block.poster} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      </figure>
    </div>
  );
}
