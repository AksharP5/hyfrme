import { memo, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { Preview } from "../shared/Preview";
import { showcases, timecode, totalBlocks, type Showcase } from "../shared/data";
import { useScrollProgress } from "../shared/hooks";
import { Arrow, Resolve, useEntered } from "./ui";
import { clamp } from "./util";

const FilmFrame = memo(function FilmFrame({
  showcase,
  index,
}: {
  showcase: Showcase;
  index: number;
}) {
  const [active, setActive] = useState(false);
  return (
    <li className="ob-film" data-ob-film>
      <a
        className="ob-film-link"
        href={`/showcases/${showcase.slug}`}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        data-active={active ? "true" : "false"}
      >
        <span className="ob-film-screen">
          <Preview
            className="ob-film-media"
            src={showcase.previewUrl}
            poster={showcase.posterUrl}
            mode="active"
            active={active}
          />
          <span className="ob-film-num" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="ob-film-play" aria-hidden="true">
            <svg viewBox="0 0 16 16">
              <path d="M5 3.5v9l7.5-4.5Z" fill="currentColor" />
            </svg>
            Hover to play
          </span>
        </span>
        <span className="ob-film-caption">
          <b>{showcase.title}</b>
          <span>{showcase.description}</span>
        </span>
        <span className="ob-film-meta">
          <span>{timecode(showcase.duration, showcase.fps)}</span>
          <span>{showcase.components.length} blocks</span>
          <span>by {showcase.author.name}</span>
        </span>
      </a>
    </li>
  );
});

export function Films({ pinned }: { pinned: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progress = useScrollProgress(sectionRef);
  const [distance, setDistance] = useState(0);
  const [headRef, entered] = useEntered<HTMLDivElement>(0.3);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || !pinned) {
      setDistance(0);
      return;
    }
    const measure = () => setDistance(Math.max(0, track.scrollWidth - window.innerWidth));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [pinned]);

  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    if (!pinned) {
      track.style.transform = "";
      return;
    }
    const x = -progress * distance;
    track.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
    const center = window.innerWidth / 2;
    for (const frame of track.querySelectorAll<HTMLElement>("[data-ob-film]")) {
      const mid = frame.offsetLeft + frame.offsetWidth / 2 + x;
      const offset = clamp((mid - center) / window.innerWidth, -1, 1);
      frame.style.setProperty("--tilt", `${(-offset * 24).toFixed(2)}deg`);
      frame.style.setProperty("--near", (1 - Math.abs(offset)).toFixed(3));
    }
  }, [progress, distance, pinned]);

  const blockTotal = new Set(showcases.flatMap((showcase) => showcase.components)).size;

  return (
    <section
      ref={sectionRef}
      id="ob-films"
      className="ob-films"
      data-pinned={pinned ? "true" : "false"}
      style={pinned ? ({ height: `calc(100vh + ${distance}px)` } as CSSProperties) : undefined}
      aria-labelledby="ob-films-title"
    >
      <div className="ob-films-stage">
        <div className="ob-films-progress" aria-hidden="true">
          <span style={{ transform: `scaleX(${pinned ? progress : 1})` }} />
        </div>
        <div className="ob-films-track" ref={trackRef}>
          <div className="ob-films-lead ob-chead" ref={headRef} data-in={entered ? "true" : "false"}>
            <p className="ob-chead-mark">
              <span className="ob-chead-num">05</span>
              <span className="ob-chead-rule" aria-hidden="true" />
              <span className="ob-chead-label">Showcases</span>
            </p>
            <h2 className="ob-chead-title" id="ob-films-title">
              <Resolve text={`${showcases.length} films, *made of blocks.*`} />
            </h2>
            <p className="ob-films-copy">
              Full product films composed from {blockTotal} catalog blocks, rendered on
              the HyperFrames clock. Hover a frame to play it.
            </p>
            <a className="ob-btn" href="/showcases">
              All showcases <Arrow />
            </a>
          </div>
          <div className="ob-strip">
            <span className="ob-strip-edge is-top" aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <span key={index}>
                  HYFRME {totalBlocks} ▸ {String(index + 1).padStart(2, "0")}A
                </span>
              ))}
            </span>
            <ol className="ob-strip-frames">
              {showcases.map((showcase, index) => (
                <FilmFrame key={showcase.slug} showcase={showcase} index={index} />
              ))}
            </ol>
            <span className="ob-strip-edge is-bottom" aria-hidden="true">
              {Array.from({ length: 14 }, (_, index) => (
                <span key={index}>
                  {String(index + 1).padStart(2, "0")} ◂ SHOWCASE REEL
                </span>
              ))}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
