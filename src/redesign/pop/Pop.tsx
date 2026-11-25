import "./pop.css";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import parity from "../../../parity/kinetic-warp.json";
import { Preview } from "../shared/Preview";
import {
  blockBySlug,
  categories,
  githubUrl,
  noticesUrl,
  showcases,
  sources,
  timecode,
  totalBlocks,
  type Showcase,
} from "../shared/data";
import { useInView, useReducedMotion } from "../shared/hooks";
import { reveal, springs, springVars, useDrawProgress, useHoverless } from "./motion";
import { categoryTone, Shelf } from "./Shelf";
import { StickerPile } from "./StickerPile";
import { InstallTicket } from "./Ticket";

const tones = ["#ff5ca8", "#3d7bff", "#3ee6a8", "#ff7a1a", "#ffffff"];

const nav = [
  ...categories.map((category) => ({ label: category.label, href: category.href })),
  { label: "Showcases", href: "/showcases" },
];

function pop(delay = 0, rotate = -3): { ref: typeof reveal; "data-pp-pop": ""; style: CSSProperties } {
  return {
    ref: reveal,
    "data-pp-pop": "",
    style: { "--pp-delay": `${delay}ms`, "--pp-pop-rot": `${rotate}deg` } as CSSProperties,
  };
}

export default function Pop() {
  return (
    <div className="pp-root" id="top" style={springVars as CSSProperties}>
      <a className="pp-skip" href="#shelf">
        Skip to the catalog
      </a>
      <Header />
      <main>
        <Hero />
        <Tapes />
        <Aisles />
        <section className="pp-shelf" id="shelf" aria-labelledby="pp-shelf-title">
          <div className="pp-wrap">
            <div className="pp-section-head pp-section-head--dark">
              <h2 id="pp-shelf-title" className="pp-h2" {...pop()}>
                The shelf.
              </h2>
              <p className="pp-hand pp-hand--yellow" {...pop(120, 4)}>
                all {totalBlocks} of them. dig in.
              </p>
            </div>
            <Shelf />
          </div>
        </section>
        <HowItWorks />
        <Parity />
        <Friends />
        <Films />
      </main>
      <Footer />
    </div>
  );
}

function Wordmark({ className = "" }: { className?: string }) {
  return (
    <a className={`pp-wordmark ${className}`} href="/" aria-label="hyfrme home">
      hyfrme
    </a>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 24);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  return (
    <header className="pp-header" data-scrolled={scrolled ? "true" : "false"}>
      <div className="pp-header-bar">
        <Wordmark />
        <nav className="pp-nav" aria-label="Main">
          {nav.map((item) => (
            <a key={item.href} href={item.href} className="pp-nav-link">
              {item.label}
            </a>
          ))}
          <a className="pp-nav-link pp-nav-github" href={githubUrl}>
            <GithubMark />
            GitHub
          </a>
        </nav>
        <button
          type="button"
          className="pp-menu-button"
          aria-expanded={open}
          aria-controls="pp-mobile-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>
      <nav
        id="pp-mobile-nav"
        className="pp-mobile-nav"
        aria-label="Main"
        data-open={open ? "true" : "false"}
        hidden={!open}
      >
        {nav.map((item, index) => (
          <a
            key={item.href}
            href={item.href}
            style={{ "--tone": tones[index % 4] } as CSSProperties}
            onClick={() => setOpen(false)}
          >
            {item.label}
          </a>
        ))}
        <a href={githubUrl} className="pp-mobile-github" onClick={() => setOpen(false)}>
          <GithubMark />
          GitHub
        </a>
      </nav>
    </header>
  );
}

function GithubMark() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className="pp-gh">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

const headline: { text: string; pop?: boolean }[][] = [
  [{ text: "Peel" }, { text: "&" }],
  [{ text: "stick" }],
  [{ text: "motion.", pop: true }],
];

const popColors = ["#ff5ca8", "#3d7bff", "#3ee6a8", "#ff7a1a", "#ffffff", "#ff5ca8", "#3d7bff"];

function Headline() {
  const ref = useRef<HTMLHeadingElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = ref.current;
    if (!element || reduced) return;
    const letters = element.querySelectorAll<HTMLElement>(".pp-letter");
    const animations = [...letters].map((letter, index) => {
      const tilt = (index % 2 ? 1 : -1) * (8 + (index % 3) * 5);
      return letter.animate(
        [
          { transform: `translateY(-1.1em) scale(0.6, 1.45) rotate(${tilt}deg)`, opacity: 0 },
          { transform: "translateY(0) scale(1, 1) rotate(0deg)", opacity: 1 },
        ],
        {
          duration: springs.drop.duration,
          easing: springs.drop.easing,
          delay: 80 + index * 42,
          fill: "backwards",
        },
      );
    });
    const badge = element.querySelector<HTMLElement>(".pp-title-badge");
    const badgeAnimation = badge?.animate(
      [
        { transform: "scale(0) rotate(-40deg)", opacity: 0 },
        { transform: "scale(1) rotate(-7deg)", opacity: 1 },
      ],
      {
        duration: springs.pop.duration,
        easing: springs.pop.easing,
        delay: 80 + letters.length * 42 + 60,
        fill: "backwards",
      },
    );
    return () => {
      animations.forEach((animation) => animation.cancel());
      badgeAnimation?.cancel();
    };
  }, [reduced]);

  return (
    <h1 className="pp-title" id="pp-hero-title" ref={ref}>
      <span className="sr-only">Peel and stick motion for HyperFrames</span>
      <span className="pp-title-art" aria-hidden="true">
        {headline.map((line, lineIndex) => (
          <span className="pp-title-line" key={lineIndex}>
            {line.map((word) => (
              <span key={word.text} className={`pp-word${word.pop ? " pp-word--pop" : ""}`}>
                {[...word.text].map((character, index) => {
                  const style = word.pop
                    ? ({ "--fill": popColors[index % popColors.length] } as CSSProperties)
                    : undefined;
                  return (
                    <span className="pp-letter" key={`${character}-${index}`} style={style}>
                      <span className="pp-letter-in">{character}</span>
                    </span>
                  );
                })}
              </span>
            ))}
            {lineIndex === 1 ? <span className="pp-title-badge">for HyperFrames</span> : null}
          </span>
        ))}
      </span>
    </h1>
  );
}

function Hero() {
  const hero = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = hero.current;
    if (!element || reduced) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = element.getBoundingClientRect();
      x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          element.style.setProperty("--pp-mx", x.toFixed(3));
          element.style.setProperty("--pp-my", y.toFixed(3));
        });
    };
    const leave = () => {
      element.style.setProperty("--pp-mx", "0");
      element.style.setProperty("--pp-my", "0");
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerleave", leave);
    return () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, [reduced]);

  return (
    <section className="pp-hero" ref={hero} aria-labelledby="pp-hero-title">
      <div className="pp-hero-grid pp-wrap">
        <div className="pp-hero-copy">
          <Headline />
          <p className="pp-lede">
            {totalBlocks} motion blocks for HyperFrames. Preview them live, tweak them in
            your browser, and install the source. After that it's your code, not a
            dependency.
          </p>
          <div className="pp-hero-actions">
            <a className="pp-btn pp-btn--pink pp-btn--big" href="/components">
              Browse all {totalBlocks}
              <Arrow />
            </a>
            <a className="pp-btn pp-btn--white pp-btn--big" href="#shelf">
              Search the shelf
            </a>
          </div>
          <div className="pp-hero-ticket">
            <InstallTicket />
          </div>
        </div>
        <div className="pp-hero-stage">
          <span className="pp-deco pp-deco--burst" style={{ "--depth": "-26" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 120 120">
              <path d="M60 4l10 18 20-8 2 21 21 3-9 19 16 14-19 9 5 20-21-2-6 20-17-12-17 12-6-20-21 2 5-20-19-9 16-14-9-19 21-3 2-21 20 8z" />
            </svg>
            <span>
              {totalBlocks}
              <small>blocks</small>
            </span>
          </span>
          <span className="pp-deco pp-deco--squiggle" style={{ "--depth": "34" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 140 40">
              <path d="M4 22c10-16 20-16 30 0s20 16 30 0 20-16 30 0 20 16 30 0" />
            </svg>
          </span>
          <span className="pp-deco pp-deco--star" style={{ "--depth": "-40" } as CSSProperties} aria-hidden="true">
            <svg viewBox="0 0 60 60">
              <path d="M30 3l7 19 20 1-16 12 6 20-17-12-17 12 6-20L3 23l20-1z" />
            </svg>
          </span>
          <span className="pp-deco pp-deco--dot" style={{ "--depth": "22" } as CSSProperties} aria-hidden="true" />
          <StickerPile />
        </div>
      </div>
    </section>
  );
}

function Arrow() {
  return (
    <svg className="pp-arrow-icon" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M11 5l5 5-5 5" />
    </svg>
  );
}

function Tape({ items, className }: { items: string[]; className: string }) {
  const tape = useRef<HTMLDivElement>(null);
  const inView = useInView(tape, { threshold: 0 });
  const row = [...items, ...items];
  return (
    <div
      className={`pp-tape ${className}`}
      ref={tape}
      data-running={inView ? "true" : "false"}
      aria-hidden="true"
    >
      <div className="pp-tape-track">
        {[0, 1].map((copy) => (
          <span className="pp-tape-row" key={copy}>
            {row.map((item, index) => (
              <span className="pp-tape-item" key={`${item}-${index}`}>
                {item}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" />
                </svg>
              </span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

function Tapes() {
  const tapes = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const element = tapes.current;
    if (!element || reduced) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = element.getBoundingClientRect();
      const viewport = window.innerHeight;
      if (rect.bottom < -100 || rect.top > viewport + 100) return;
      const progress = Math.min(1, Math.max(0, (viewport - rect.top) / (viewport + rect.height)));
      element.style.setProperty("--pp-shift", ((progress - 0.5) * 0.24 * window.innerWidth).toFixed(1));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [reduced]);

  const catalogTape = categories.map((category) => `${category.label} ${category.count}`);
  const sourceTape = [
    `${totalBlocks} blocks`,
    ...sources
      .filter((source) => source.count > 0)
      .map((source) =>
        source.id === "hyfrme"
          ? `${source.count} Hyfrme original`
          : `${source.count} from ${source.label}`,
      ),
    `${showcases.length} showcase films`,
    "SSIM verified",
    "You own the source",
  ];
  return (
    <div className="pp-tapes" ref={tapes}>
      <p className="sr-only">
        {catalogTape.join(", ")}. {sourceTape.join(", ")}.
      </p>
      <Tape items={catalogTape} className="pp-tape--a" />
      <Tape items={sourceTape} className="pp-tape--b" />
    </div>
  );
}

function Aisles() {
  return (
    <section className="pp-aisles" aria-labelledby="pp-aisles-title">
      <div className="pp-wrap">
        <div className="pp-section-head">
          <h2 id="pp-aisles-title" className="pp-h2" {...pop()}>
            Pick an aisle.
          </h2>
          <p className="pp-hand" {...pop(120, 5)}>
            <span className="pp-only-hover">hover one. something's hiding inside</span>
            <span className="pp-only-touch">each one has a peek inside</span>
          </p>
        </div>
        <ul className="pp-aisle-grid">
          {categories.map((category, index) => (
            <AisleTile key={category.id} category={category} index={index} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function AisleTile({
  category,
  index,
}: {
  category: (typeof categories)[number];
  index: number;
}) {
  const [active, setActive] = useState(false);
  const hoverless = useHoverless();
  const cover = blockBySlug.get(category.cover);
  const tilt = [-2, 1.5, -1, 2][index % 4];
  return (
    <li {...pop(index * 90, tilt * 3)}>
      <a
        className={`pp-aisle pp-aisle--${category.id}`}
        href={category.href}
        style={
          {
            "--tone": categoryTone[category.id],
            "--ink": "#111111",
            "--tilt": `${tilt}deg`,
          } as CSSProperties
        }
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
      >
        {cover ? (
          <span className={`pp-aisle-peek${category.id === "icons" ? " pp-aisle-peek--square" : ""}`}>
            <Preview
              className="pp-aisle-media"
              src={cover.video}
              poster={cover.poster}
              mode={hoverless ? "visible" : "active"}
              active={active}
            />
            <span className="pp-aisle-peek-label">{cover.title}</span>
          </span>
        ) : null}
        <span className="pp-aisle-face">
          <span className="pp-aisle-count">{category.count}</span>
          <span className="pp-aisle-label">{category.label}</span>
          <span className="pp-aisle-blurb">{category.blurb}</span>
          <span className="pp-aisle-go">
            <span className="pp-go-full">Browse {category.label.toLowerCase()}</span>
            <span className="pp-go-short">Browse</span>
            <Arrow />
          </span>
        </span>
      </a>
    </li>
  );
}

function HandArrow({ className }: { className: string }) {
  return (
    <svg className={`pp-hand-arrow ${className}`} viewBox="0 0 160 110" aria-hidden="true">
      <path
        className="pp-hand-arrow-line"
        pathLength={1}
        d="M8 70c18-34 52-56 84-44c22 8 20 36 0 38c-18 2-14-26 8-34c16-6 34 2 48 18"
      />
      <path className="pp-hand-arrow-head" pathLength={1} d="M132 34l16 14l-20 6" />
    </svg>
  );
}

function HowItWorks() {
  const section = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  useDrawProgress(section, { start: 0.9, span: 0.55, disabled: reduced });
  const minis = ["extrude-pop", "shader-light-tunnel", "icon-sparkles"]
    .map((slug) => blockBySlug.get(slug))
    .filter((block) => Boolean(block));

  return (
    <section className="pp-how" id="how" ref={section} aria-labelledby="pp-how-title">
      <div className="pp-wrap">
        <div className="pp-section-head">
          <h2 id="pp-how-title" className="pp-h2" {...pop()}>
            Three steps. No glue.
          </h2>
          <p className="pp-hand" {...pop(120, 4)}>
            how it works
          </p>
        </div>
        <ol className="pp-steps">
          <li className="pp-step pp-step--1" {...pop(0, -6)}>
            <span className="pp-step-num">1</span>
            <h3>Browse</h3>
            <p>Every block plays on the site. Filter by aisle or search by name.</p>
            <div className="pp-step-art pp-step-art--browse" aria-hidden="true">
              {minis.map((block) =>
                block ? <img key={block.slug} src={block.poster} alt="" loading="lazy" /> : null,
              )}
            </div>
            <HandArrow className="pp-hand-arrow--1" />
          </li>
          <li className="pp-step pp-step--2" {...pop(140, 5)}>
            <span className="pp-step-num">2</span>
            <h3>Tweak</h3>
            <p>
              Change supported variables like text and color in the browser. Hyfrme writes
              the install command with your settings.
            </p>
            <div className="pp-step-art pp-step-art--tweak" aria-hidden="true">
              <span className="pp-tweak-field">
                <small>text</small>
                <span>
                  HYFRME<i />
                </span>
              </span>
              <span className="pp-tweak-swatches">
                {tones.slice(0, 4).map((tone) => (
                  <b key={tone} style={{ background: tone }} />
                ))}
              </span>
              <code>--set 'text=HYFRME'</code>
            </div>
            <HandArrow className="pp-hand-arrow--2" />
          </li>
          <li className="pp-step pp-step--3" {...pop(280, -4)}>
            <span className="pp-step-num">3</span>
            <h3>Own it</h3>
            <p>
              One command copies the HTML source into your HyperFrames project. Edit it
              however you like. There's no package to keep updated.
            </p>
            <div className="pp-step-art pp-step-art--own" aria-hidden="true">
              <code>
                <span>$ npx hyfrme@latest add kinetic-warp</span>
                <span className="pp-own-ok">Added Kinetic Warp</span>
              </code>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}

function StampRing() {
  return (
    <svg className="pp-stamp-ring" viewBox="0 0 300 300" aria-hidden="true">
      <defs>
        <path
          id="pp-ring-path"
          d="M150,150 m-114,0 a114,114 0 1,1 228,0 a114,114 0 1,1 -228,0"
        />
      </defs>
      <g filter="url(#pp-ink)">
        <circle cx="150" cy="150" r="142" fill="none" strokeWidth="7" />
        <circle cx="150" cy="150" r="90" fill="none" strokeWidth="4" />
        <text className="pp-stamp-ring-text">
          <textPath href="#pp-ring-path" textLength="712">
            SSIM VERIFIED ✶ DETERMINISTIC RENDERS ✶ PINNED UPSTREAM ✶
          </textPath>
        </text>
      </g>
    </svg>
  );
}

function StampCenter() {
  return (
    <svg className="pp-stamp-center" viewBox="0 0 300 300" aria-hidden="true">
      <defs>
        <filter id="pp-ink" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="4" result="warp" />
          <feDisplacementMap in="SourceGraphic" in2="warp" scale="5" result="rough" />
          <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="1" seed="9" result="grain" />
          <feColorMatrix
            in="grain"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -5 0 0 0 3.9"
            result="holes"
          />
          <feComposite in="rough" in2="holes" operator="in" />
        </filter>
      </defs>
      <g filter="url(#pp-ink)">
        <text x="150" y="138" className="pp-stamp-big">
          PARITY
        </text>
        <rect x="76" y="150" width="148" height="44" rx="6" />
        <text x="150" y="184" className="pp-stamp-small">
          PASSED
        </text>
      </g>
    </svg>
  );
}

function Parity() {
  const block = blockBySlug.get(parity.slug);
  const commit = parity.origin.commit.slice(0, 7);
  const result = parity.result;
  return (
    <section className="pp-parity" id="parity" aria-labelledby="pp-parity-title">
      <div className="pp-wrap pp-parity-grid">
        <div className="pp-stamp-slot" ref={reveal}>
          <div className="pp-stamp-art">
            <StampCenter />
            <StampRing />
          </div>
          <p className="pp-hand pp-hand--white pp-stamp-note">no eyeballing allowed</p>
        </div>
        <div className="pp-parity-copy">
          <p className="pp-eyebrow" {...pop()}>
            Parity
          </p>
          <h2 id="pp-parity-title" className="pp-h2 pp-h2--white" {...pop(60)}>
            Checked frame by frame.
          </h2>
          <p className="pp-parity-text" {...pop(120, 0)}>
            A port ships only when it matches its source. We render the pinned upstream
            commit and the HyperFrames port at the same size, frame rate, duration, and
            inputs. Then SSIM scores every frame. Deterministic renders mean the result is
            the same on every run.
          </p>
          {block ? (
            <figure className="pp-lab" {...pop(200, 2)}>
              <div className="pp-lab-pair">
                <div className="pp-lab-shot">
                  <Preview
                    className="pp-lab-media"
                    src={parity.artifacts.referenceVideo.replace(/^public/, "")}
                    poster={block.poster}
                  />
                  <span className="pp-lab-tag">Remocn @ {commit}</span>
                </div>
                <span className="pp-lab-equals" aria-hidden="true">
                  =
                </span>
                <div className="pp-lab-shot">
                  <Preview className="pp-lab-media" src={block.video} poster={block.poster} />
                  <span className="pp-lab-tag pp-lab-tag--port">Hyfrme port</span>
                </div>
              </div>
              <dl className="pp-lab-stats">
                <div>
                  <dt>Frames</dt>
                  <dd>{result.frameCount}</dd>
                </div>
                <div>
                  <dt>Mean SSIM</dt>
                  <dd>{result.meanSsim.toFixed(3)}</dd>
                </div>
                <div>
                  <dt>Worst frame</dt>
                  <dd>{result.minSsim.toFixed(3)}</dd>
                </div>
                <div>
                  <dt>Pass mark</dt>
                  <dd>{parity.thresholds.meanSsim.toFixed(2)}</dd>
                </div>
              </dl>
              <figcaption>
                {block.title}, {parity.fixture.width}×{parity.fixture.height} at{" "}
                {parity.fixture.fps} fps. Every port keeps a parity manifest like this one.
              </figcaption>
            </figure>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function scallopPath(radius: number, bumps: number) {
  const center = radius + 8;
  const point = (index: number) => {
    const angle = (index / bumps) * Math.PI * 2 - Math.PI / 2;
    return [center + Math.cos(angle) * radius, center + Math.sin(angle) * radius];
  };
  const chord = 2 * radius * Math.sin(Math.PI / bumps);
  const bump = (chord / 2) * 1.08;
  const [sx, sy] = point(0);
  let d = `M${sx.toFixed(2)} ${sy.toFixed(2)}`;
  for (let index = 1; index <= bumps; index += 1) {
    const [x, y] = point(index);
    d += ` A${bump.toFixed(2)} ${bump.toFixed(2)} 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`;
  }
  return `${d}Z`;
}

const badgePath = scallopPath(100, 20);

function Friends() {
  const badgeTone: Record<string, string> = {
    remocn: "#ff5ca8",
    snapcn: "#3ee6a8",
    hyfrme: "#3d7bff",
  };
  const listed = [...sources]
    .filter((source) => source.count > 0)
    .sort((a, b) => b.count - a.count);
  return (
    <section className="pp-friends" id="sources" aria-labelledby="pp-friends-title">
      <div className="pp-wrap pp-friends-grid">
        <div className="pp-friends-copy">
          <h2 id="pp-friends-title" className="pp-h2" {...pop()}>
            Made with friends.
          </h2>
          <p className="pp-friends-text" {...pop(100, 0)}>
            Most of the shelf is ported from two open-source libraries. Every port names its
            exact upstream commit, keeps the original MIT notice, and installs with its
            license files.
          </p>
          <a className="pp-btn pp-btn--white" href={noticesUrl} {...pop(180, 0)}>
            Read the third-party notices
            <Arrow />
          </a>
        </div>
        <ul className="pp-badges">
          {listed.map((source, index) => (
            <li key={source.id} {...pop(index * 120, index % 2 ? 14 : -14)}>
              <a
                className={`pp-badge pp-badge--${source.id}`}
                href={source.repository}
                style={{ "--tone": badgeTone[source.id] ?? "#fff" } as CSSProperties}
              >
                <svg viewBox="0 0 216 216" aria-hidden="true">
                  <path d={badgePath} />
                </svg>
                <span className="pp-badge-inner">
                  <span className="pp-badge-count">{source.count}</span>
                  <span className="pp-badge-label">
                    {source.id === "hyfrme" ? "Hyfrme original" : `from ${source.label}`}
                  </span>
                  <span className="pp-badge-license">MIT</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Films() {
  return (
    <section className="pp-films" id="films" aria-labelledby="pp-films-title">
      <div className="pp-wrap">
        <div className="pp-section-head pp-section-head--split">
          <div>
            <h2 id="pp-films-title" className="pp-h2 pp-h2--white" {...pop()}>
              Now playing.
            </h2>
            <p className="pp-films-text" {...pop(80, 0)}>
              {showcases.length} short films composed from Hyfrme blocks and translated from
              Remocn's collection. <span className="pp-only-hover">Hover a set to tune in.</span>
              <span className="pp-only-touch">Swipe to change the channel.</span>
            </p>
          </div>
          <a className="pp-btn pp-btn--yellow" href="/showcases" {...pop(140, 3)}>
            All showcases
            <Arrow />
          </a>
        </div>
        <ul className="pp-tvs">
          {showcases.map((showcase, index) => (
            <Television key={showcase.slug} showcase={showcase} index={index} />
          ))}
        </ul>
      </div>
    </section>
  );
}

function Television({ showcase, index }: { showcase: Showcase; index: number }) {
  const [active, setActive] = useState(false);
  const hoverless = useHoverless();
  const body = ["#ffe14d", "#3d7bff", "#3ee6a8", "#ff7a1a", "#ffffff", "#ffe14d"][index % 6];
  const tilt = [-2.5, 1.5, -1, 2, -1.8, 1.2][index % 6];
  return (
    <li {...pop(index * 80, tilt * 2)}>
      <a
        className="pp-tv"
        href={`/showcases/${showcase.slug}`}
        data-on={active ? "true" : "false"}
        style={{ "--body": body, "--tilt": `${tilt}deg` } as CSSProperties}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
      >
        <span className="pp-tv-antenna" aria-hidden="true" />
        <span className="pp-tv-body">
          <span className="pp-tv-screen">
            <Preview
              className="pp-tv-media"
              src={showcase.previewUrl}
              poster={showcase.posterUrl}
              mode={hoverless ? "visible" : "active"}
              active={active}
            />
            <span className="pp-tv-glass" aria-hidden="true" />
            <span className="pp-tv-channel" aria-hidden="true">
              CH {String(index + 1).padStart(2, "0")}
            </span>
          </span>
          <span className="pp-tv-panel">
            <span className="pp-tv-title">{showcase.title}</span>
            <span className="pp-tv-meta">
              {timecode(showcase.duration, showcase.fps)} · {showcase.components.length} blocks
            </span>
            <span className="pp-tv-knobs" aria-hidden="true">
              <i />
              <i />
              <b />
            </span>
          </span>
        </span>
        <span className="pp-tv-legs" aria-hidden="true" />
      </a>
    </li>
  );
}

function FooterColumn({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="pp-footer-col">
      <h3>{title}</h3>
      <ul>{children}</ul>
    </div>
  );
}

function Footer() {
  return (
    <footer className="pp-footer">
      <div className="pp-wrap">
        <div className="pp-footer-top">
          <p className="pp-footer-pitch">
            Copy-paste motion for HyperFrames. Previews are the real renders. The source
            is yours once it's installed.
          </p>
          <FooterColumn title="Catalog">
            {categories.map((category) => (
              <li key={category.id}>
                <a href={category.href}>
                  {category.label} <span>{category.count}</span>
                </a>
              </li>
            ))}
          </FooterColumn>
          <FooterColumn title="Watch">
            <li>
              <a href="/showcases">Showcases</a>
            </li>
            <li>
              <a href="#shelf">The shelf</a>
            </li>
            <li>
              <a href="#parity">How parity works</a>
            </li>
          </FooterColumn>
          <FooterColumn title="Project">
            <li>
              <a href={githubUrl}>GitHub</a>
            </li>
            <li>
              <a href={noticesUrl}>Third-party notices</a>
            </li>
            {sources
              .filter((source) => source.id !== "hyfrme")
              .map((source) => (
                <li key={source.id}>
                  <a href={source.repository}>{source.label}</a>
                </li>
              ))}
          </FooterColumn>
        </div>
        <a className="pp-mega" href="#top" aria-label="hyfrme, back to top">
          {[..."hyfrme"].map((character, index) => (
            <span key={index} style={{ "--i": String(index) } as CSSProperties} aria-hidden="true">
              {character}
            </span>
          ))}
        </a>
        <p className="pp-footer-fine">
          Hyfrme is MIT licensed. Remocn and Snapcn ports keep their own MIT notices.
        </p>
      </div>
    </footer>
  );
}
