import { useId, useRef, useState, type CSSProperties } from "react";
import { Preview } from "../shared/Preview";
import { blockBySlug, categories, totalBlocks } from "../shared/data";
import { Arrow, ChapterHead } from "./ui";
import { useTravelVar } from "./util";

const preferredCovers: Record<string, string> = {
  components: "ember-burn",
  primitives: "chat-flow",
  shaders: "shader-light-tunnel",
  icons: "icon-sparkles",
};

const largest = Math.max(...categories.map((category) => category.count));

const planets = categories.map((category, index) => {
  const preferred = blockBySlug.get(preferredCovers[category.id] ?? "");
  const cover =
    preferred && preferred.category === category.id
      ? preferred
      : blockBySlug.get(category.cover);
  return {
    ...category,
    cover,
    size: Math.round(150 + 190 * Math.sqrt(category.count / largest)),
    lift: [30, -60, 50, -30][index] ?? 0,
    drift: [0.6, -0.9, 0.4, -0.7][index] ?? 0,
    tone: ["#ff8a5c", "#f1ecff", "#8b5cff", "#c9b8ff"][index] ?? "#8b5cff",
  };
});

function PlanetRing({ id, front }: { id: string; front: boolean }) {
  const uid = `${id}-${front ? "f" : "b"}`;
  return (
    <svg
      className={`ob-planet-orbit ${front ? "is-front" : "is-back"}`}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
    >
      <defs>
        <clipPath id={`${uid}-clip`}>
          <rect x="-110" y={front ? 0 : -110} width="220" height="110" />
        </clipPath>
        <linearGradient id={`${uid}-comet`} x1="0" x2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0" />
          <stop offset="1" stopColor="currentColor" stopOpacity="1" />
        </linearGradient>
      </defs>
      <g transform="rotate(-16)" clipPath={`url(#${uid}-clip)`}>
        <ellipse className="ob-planet-path" rx="94" ry="24" fill="none" />
        <ellipse
          className="ob-planet-comet"
          rx="94"
          ry="24"
          pathLength="100"
          fill="none"
          stroke={`url(#${uid}-comet)`}
        />
      </g>
    </svg>
  );
}

function Planet({ planet }: { planet: (typeof planets)[number] }) {
  const [active, setActive] = useState(false);
  const id = useId().replace(/:/g, "");
  return (
    <a
      className="ob-planet"
      href={planet.href}
      style={
        {
          "--size": `${planet.size}px`,
          "--lift": `${planet.lift}px`,
          "--drift": planet.drift,
          "--tone": planet.tone,
        } as CSSProperties
      }
      onPointerEnter={() => setActive(true)}
      onPointerLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
      data-active={active ? "true" : "false"}
    >
      <span className="ob-planet-body">
        <PlanetRing id={id} front={false} />
        <span className="ob-planet-sphere">
          {planet.cover ? (
            <Preview
              className="ob-planet-media"
              src={planet.cover.video}
              poster={planet.cover.poster}
              mode="active"
              active={active}
            />
          ) : null}
          <span className="ob-planet-shade" aria-hidden="true" />
        </span>
        <PlanetRing id={id} front />
      </span>
      <span className="ob-planet-info">
        <span className="ob-planet-count">{planet.count}</span>
        <span className="ob-planet-label">{planet.label}</span>
        <span className="ob-planet-blurb">{planet.blurb}</span>
        <span className="ob-planet-go">
          Explore <Arrow />
        </span>
      </span>
    </a>
  );
}

export function Browse({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLElement>(null);
  useTravelVar(ref, "--ob-travel", !reduced);
  return (
    <section ref={ref} id="ob-browse" className="ob-chapter ob-browse" aria-labelledby="ob-browse-title">
      <ChapterHead
        id="ob-browse-title"
        number="01"
        label="Browse"
        title={`Four orbits, *${totalBlocks} blocks.*`}
      >
        <p>
          Every block has a live preview, a real name, and its own page with the
          variables you can change and the source you install.
        </p>
      </ChapterHead>
      <ul className="ob-planets">
        {planets.map((planet) => (
          <li key={planet.id}>
            <Planet planet={planet} />
          </li>
        ))}
      </ul>
    </section>
  );
}
