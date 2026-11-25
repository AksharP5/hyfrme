import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import parity from "../../../parity/extrude-pop.json";
import { Preview } from "../shared/Preview";
import {
  blockBySlug,
  categories,
  githubUrl,
  installAllCommand,
  noticesUrl,
  pick,
  showcases,
  sources,
  timecode,
  totalBlocks,
  type Category,
} from "../shared/data";
import { useInView, usePageVisible, useReducedMotion } from "../shared/hooks";
import { ColorBars, CopyButton, Lamp, channelNumber, smpte } from "./parts";
import { Scopes } from "./Scopes";

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function useScrollTravel<T extends HTMLElement>(
  ref: RefObject<T | null>,
  onRect: (rect: DOMRect, element: T) => void,
  enabled: boolean,
) {
  const callback = useRef(onRect);
  callback.current = onRect;
  useEffect(() => {
    if (!enabled) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const element = ref.current;
      if (element) callback.current(element.getBoundingClientRect(), element);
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
  }, [ref, enabled]);
}

function SectionHead({
  num,
  label,
  id,
  title,
  accent,
  note,
}: {
  num: string;
  label: string;
  id: string;
  title: string;
  accent: string;
  note: string;
}) {
  return (
    <header className="br-sechead">
      <p className="br-eyebrow">
        <span className="br-eyebrow-num">{num}</span> {label}
      </p>
      <h2 id={id} className="br-h2">
        {title} <span>{accent}</span>
      </h2>
      <p className="br-secnote">{note}</p>
    </header>
  );
}

/* Channels ---------------------------------------------------------------- */

function ChannelTile({ category }: { category: (typeof categories)[number] }) {
  const [active, setActive] = useState(false);
  const cover = blockBySlug.get(category.cover);
  const isIcon = category.id === "icons";
  return (
    <li>
      <a
        className="br-chtile"
        href={category.href}
        data-active={active ? "true" : "false"}
        onPointerEnter={() => setActive(true)}
        onPointerLeave={() => setActive(false)}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
      >
        <span className="br-chtile-top">
          <span className="br-chtile-num">CH{channelNumber[category.id]}</span>
          <span className="br-chtile-state">
            <Lamp state={active ? "pvw" : "off"} />
            {active ? "Preview" : "Standby"}
          </span>
        </span>
        <span className="br-mon br-chtile-mon" data-tally={active ? "pvw" : "off"}>
          <span className="br-screen">
            {cover ? (
              <Preview
                src={cover.video}
                poster={cover.poster}
                mode="active"
                active={active}
                fit={isIcon ? "contain" : "cover"}
                style={{
                  position: "absolute",
                  inset: 0,
                  background: isIcon ? "#fff" : "#000",
                }}
              />
            ) : null}
          </span>
        </span>
        <span className="br-chtile-count">{category.count}</span>
        <span className="br-chtile-name">{category.label}</span>
        <span className="br-chtile-blurb">{category.blurb}</span>
        <span className="br-chtile-go">
          Open channel<span aria-hidden="true"> →</span>
        </span>
      </a>
    </li>
  );
}

export function Channels() {
  return (
    <section className="br-section br-chsec" aria-labelledby="br-ch-title">
      <SectionHead
        num="01"
        label="Channels"
        id="br-ch-title"
        title="Four channels."
        accent={`${totalBlocks} sources.`}
        note="Every block sits on one channel. Hover a monitor to preview it, or open the channel to browse everything on it."
      />
      <ul className="br-chgrid">
        {categories.map((category) => (
          <ChannelTile key={category.id} category={category} />
        ))}
      </ul>
    </section>
  );
}

/* How it works ------------------------------------------------------------ */

const browseWall = pick([
  "kinetic-warp",
  "shader-liquid-metal",
  "snapcn-orbit-gallery",
  "ember-burn",
  "hologram",
  "extrude-pop",
]);

const warpVariables: {
  id: string;
  value: string;
  position?: number;
  swatch?: string;
}[] = [
  { id: "text", value: "REM↵OCN" },
  { id: "textColor", value: "#FFFFFF", swatch: "#FFFFFF" },
  { id: "fontWeight", value: "700", position: 1 },
  { id: "fontSize", value: "107.1", position: (107.1 - 40) / 160 },
  { id: "layerScale", value: "480", position: (480 - 100) / 700 },
  { id: "keyframeStride", value: "20", position: (20 - 5) / 35 },
];

const warpFiles = [
  "compositions/kinetic-warp.html",
  "compositions/kinetic-warp.runtime.js",
  "assets/fonts/Geist-Latin.woff2",
  "THIRD_PARTY_LICENSES/remocn/Remocn-MIT.txt",
];
const WARP_FILE_COUNT = 16;

function BrowseVisual() {
  return (
    <div className="br-vis br-vis-browse" aria-hidden="true">
      {browseWall.map((block) => (
        <span key={block.slug} className="br-vis-tile">
          <img src={block.poster} alt="" loading="lazy" decoding="async" />
        </span>
      ))}
      <span className="br-vis-cue" />
    </div>
  );
}

function CustomizeVisual() {
  return (
    <div className="br-vis br-vis-vars">
      <p className="br-vis-head">
        <span>kinetic-warp</span>
        <span>8 variables</span>
      </p>
      <ul>
        {warpVariables.map((variable, index) => (
          <li key={variable.id} style={{ "--k": index } as CSSProperties}>
            <span className="br-var-id">{variable.id}</span>
            {variable.position !== undefined ? (
              <span
                className="br-var-fader"
                style={{ "--at": variable.position } as CSSProperties}
                aria-hidden="true"
              >
                <span className="br-var-knob" />
              </span>
            ) : variable.swatch ? (
              <span
                className="br-var-swatch"
                style={{ background: variable.swatch }}
                aria-hidden="true"
              />
            ) : (
              <span className="br-var-text" aria-hidden="true" />
            )}
            <span className="br-var-val">{variable.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function InstallVisual() {
  return (
    <div className="br-vis br-vis-files">
      <p className="br-vis-cmdline">
        <span aria-hidden="true">$ </span>npx hyfrme@latest add kinetic-warp
      </p>
      <ul>
        {warpFiles.map((file, index) => (
          <li key={file} style={{ "--k": index } as CSSProperties}>
            {file}
          </li>
        ))}
        <li className="br-vis-more" style={{ "--k": warpFiles.length } as CSSProperties}>
          + {WARP_FILE_COUNT - warpFiles.length} more files, all in your repo
        </li>
      </ul>
    </div>
  );
}

const segments = [
  {
    num: "01",
    phase: "Pre-production",
    title: "Browse",
    body: "Every block has a live preview. Search by name, tag, or channel and watch it loop before you commit to anything.",
    Visual: BrowseVisual,
  },
  {
    num: "02",
    phase: "Production",
    title: "Customize",
    body: "Change the variables a block exposes, like its text, colors, sizes, and timing, and check the result in your browser.",
    Visual: CustomizeVisual,
  },
  {
    num: "03",
    phase: "Post",
    title: "Install and own",
    body: "One command writes the HTML source and its assets into your HyperFrames project. No runtime package. Edit it like code you wrote.",
    Visual: InstallVisual,
  },
];

export function Segments() {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  useScrollTravel(
    ref,
    (_rect, element) => {
      const vh = window.innerHeight;
      const list = element.querySelector(".br-seglist");
      const listTop = list ? list.getBoundingClientRect().top : vh;
      const travel = clamp((vh * 0.95 - listTop) / (vh * 0.65));
      element.style.setProperty("--br-travel", travel.toFixed(4));
      const cards = element.querySelectorAll<HTMLElement>(".br-seg");
      const tops = Array.from(cards, (card) => card.getBoundingClientRect().top);
      const stacked = tops.length > 1 && tops[tops.length - 1] - tops[0] > 40;
      const lit = stacked
        ? tops.filter((top) => top < vh * 0.6).length
        : travel > 0.72 ? 3 : travel > 0.4 ? 2 : travel > 0.06 ? 1 : 0;
      if (element.dataset.lit !== String(lit)) element.dataset.lit = String(lit);
    },
    !reduced,
  );
  return (
    <section
      className="br-section br-segs"
      ref={ref}
      aria-labelledby="br-segs-title"
      data-lit={reduced ? "3" : "0"}
      style={{ "--br-travel": reduced ? 1 : 0 } as CSSProperties}
    >
      <SectionHead
        num="03"
        label="How it works"
        id="br-segs-title"
        title="Three segments."
        accent="One command at the end."
        note="Hyfrme is a catalog, not a dependency. You pick a block, tune it, and the source lands in your project."
      />
      <div className="br-ruler" aria-hidden="true">
        <span className="br-ruler-ticks" />
        <span className="br-ruler-head">
          <span className="br-ruler-flag">Play</span>
        </span>
      </div>
      <ol className="br-seglist">
        {segments.map(({ num, phase, title, body, Visual }, index) => (
          <li
            key={num}
            className="br-seg"
            style={{ "--s": index } as CSSProperties}
          >
            <p className="br-seg-top">
              <span className="br-seg-num">Seg {num}</span>
              <span className="br-seg-phase">{phase}</span>
              <span className="br-seg-state">
                <span className="br-seg-lamp" aria-hidden="true" />
                <span className="br-seg-state-on">On air</span>
                <span className="br-seg-state-done">Done</span>
                <span className="br-seg-state-off">Standby</span>
              </span>
            </p>
            <h3 className="br-seg-title">{title}</h3>
            <p className="br-seg-body">{body}</p>
            <Visual />
          </li>
        ))}
      </ol>
    </section>
  );
}

/* Signal check ------------------------------------------------------------ */

const compareBlock = blockBySlug.get("extrude-pop");
const referenceSrc = "/previews/extrude-pop/reference.mp4";

function ABCompare() {
  const wrap = useRef<HTMLDivElement>(null);
  const a = useRef<HTMLVideoElement>(null);
  const b = useRef<HTMLVideoElement>(null);
  const range = useRef<HTMLInputElement>(null);
  const touched = useRef(false);
  const inView = useInView(wrap, { threshold: 0.15, rootMargin: "160px" });
  const visible = usePageVisible();
  const reduced = useReducedMotion();
  const play = inView && visible && !reduced;

  useEffect(() => {
    const ref = a.current;
    const port = b.current;
    if (!ref || !port || !compareBlock) return;
    if (!inView) {
      ref.pause();
      port.pause();
      return;
    }
    if (!ref.getAttribute("src")) ref.src = referenceSrc;
    if (!port.getAttribute("src")) port.src = compareBlock.video;
    if (!play) {
      ref.pause();
      port.pause();
      return;
    }
    const sync = () => {
      if (Math.abs(ref.currentTime - port.currentTime) > 0.05)
        port.currentTime = ref.currentTime;
    };
    ref.addEventListener("timeupdate", sync);
    void ref.play().catch(() => undefined);
    void port.play().catch(() => undefined);
    return () => ref.removeEventListener("timeupdate", sync);
  }, [inView, play]);

  useEffect(() => {
    if (!play) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      if (touched.current) return;
      const split = 50 + Math.sin((now - start) / 1400) * 28;
      wrap.current?.style.setProperty("--split", `${split.toFixed(2)}%`);
      if (range.current) range.current.value = split.toFixed(0);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play]);

  if (!compareBlock) return null;
  return (
    <div className="br-ab" ref={wrap} style={{ "--split": "50%" } as CSSProperties}>
      <div className="br-mon br-ab-mon" data-tally="ok">
        <div className="br-screen">
          <video
            ref={a}
            className="br-ab-video"
            muted
            loop
            playsInline
            preload="auto"
            aria-hidden="true"
          />
          <div className="br-ab-port">
            <img src={compareBlock.poster} alt="" className="br-ab-poster" />
            <video
              ref={b}
              className="br-ab-video"
              muted
              loop
              playsInline
              preload="auto"
              aria-hidden="true"
            />
          </div>
          <span className="br-ab-seam" aria-hidden="true" />
          <span className="br-ab-tag br-ab-tag--a">A · Upstream render</span>
          <span className="br-ab-tag br-ab-tag--b">B · Hyfrme port</span>
        </div>
        <span className="br-mon-tag">
          <Lamp state="ok" />
          A/B · {compareBlock.title}
        </span>
      </div>
      <label className="br-ab-control">
        <span>Drag to compare upstream and port</span>
        <input
          ref={range}
          type="range"
          min={0}
          max={100}
          defaultValue={50}
          onInput={(event) => {
            touched.current = true;
            wrap.current?.style.setProperty(
              "--split",
              `${event.currentTarget.value}%`,
            );
          }}
        />
      </label>
    </div>
  );
}

const checks = [
  {
    title: "Deterministic renders",
    body: "The upstream fixture and the Hyfrme block render with the same dimensions, frame rate, duration, and inputs.",
  },
  {
    title: "Frame-by-frame SSIM",
    body: "Every frame of the port is scored against the matching reference frame. A port passes on mean and minimum thresholds.",
  },
  {
    title: "Pinned upstream commit",
    body: "References come from an exact upstream commit, recorded with the results in each block's parity manifest.",
  },
];

export function SignalCheck() {
  const ports = sources
    .filter((source) => source.id !== "hyfrme")
    .reduce((total, source) => total + source.count, 0);
  const commit = parity.origin.commit;
  return (
    <section className="br-section br-signal" aria-labelledby="br-signal-title">
      <SectionHead
        num="04"
        label="Signal check"
        id="br-signal-title"
        title="Ports pass on numbers,"
        accent="not on looks."
        note={`All ${ports} ports are rendered next to their upstream original and compared frame by frame. Nobody signs one off by eye.`}
      />
      <div className="br-rack">
        <div className="br-rack-main">
          <ABCompare />
        </div>
        <div className="br-rack-side">
          <Scopes />
          <ul className="br-checks">
            {checks.map((check) => (
              <li key={check.title}>
                <Lamp state="ok" />
                <div>
                  <p className="br-check-title">{check.title}</p>
                  <p className="br-check-body">{check.body}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="br-readout">
            <p className="br-readout-head">
              <span>Parity manifest</span>
              <span>{compareBlock?.title ?? parity.slug}</span>
            </p>
            <dl>
              <div>
                <dt>Upstream</dt>
                <dd>
                  <a
                    href={`${parity.origin.repository}/commit/${commit}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Remocn @ {commit.slice(0, 7)}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Frames</dt>
                <dd>
                  {parity.result.frameCount} at {parity.fixture.fps} fps,{" "}
                  {parity.fixture.width}×{parity.fixture.height}
                </dd>
              </div>
              <div>
                <dt>Mean SSIM</dt>
                <dd>
                  {parity.result.meanSsim.toFixed(4)}
                  <span> needs {parity.thresholds.meanSsim}</span>
                </dd>
              </div>
              <div>
                <dt>Min SSIM</dt>
                <dd>
                  {parity.result.minSsim.toFixed(4)}
                  <span> needs {parity.thresholds.minSsim}</span>
                </dd>
              </div>
              <div>
                <dt>Result</dt>
                <dd className="br-readout-pass">
                  {parity.result.pass ? "Pass" : "Fail"} · {parity.checks.hyperframes}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

/* Program guide ----------------------------------------------------------- */

export function ProgramGuide() {
  const [active, setActive] = useState(0);
  const slots = useMemo(() => {
    let start = 0;
    return showcases.map((showcase) => {
      const slot = { showcase, start };
      start += showcase.duration;
      return slot;
    });
  }, []);
  const current = showcases[active];
  const totalRuntime = slots.reduce((total, slot) => total + slot.showcase.duration, 0);
  if (!current) return null;
  return (
    <section className="br-section br-guide" aria-labelledby="br-guide-title">
      <SectionHead
        num="05"
        label="Tonight"
        id="br-guide-title"
        title="Tonight on Hyfrme."
        accent={`${showcases.length} films.`}
        note={`Showcase films composed from catalog blocks, ${smpte(Math.round(totalRuntime * 30))} back to back. Hover a slot to put it on the guide monitor.`}
      />
      <div className="br-guide-body">
        <div className="br-guide-left">
          <div className="br-mon br-guide-mon" data-tally="pgm">
            <div className="br-screen">
              <Preview
                key={current.slug}
                src={current.previewUrl}
                poster={current.posterUrl}
                style={{ position: "absolute", inset: 0, background: "#000" }}
              />
              <span className="br-safe" aria-hidden="true" />
            </div>
            <span className="br-mon-tag">
              <Lamp state="pgm" />
              Now showing
            </span>
            <span className="br-mon-src" aria-hidden="true">
              Slot {String(active + 1).padStart(2, "0")}
            </span>
          </div>
          <div className="br-guide-now">
            <p className="br-guide-now-title">{current.title}</p>
            <p className="br-guide-now-desc">{current.description}</p>
          </div>
        </div>
        <ol className="br-guide-list">
          {slots.map(({ showcase, start }, index) => (
            <li key={showcase.slug}>
              <a
                href={`/showcases/${showcase.slug}`}
                className="br-slot"
                data-active={index === active ? "true" : "false"}
                onPointerEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
              >
                <span className="br-slot-in">
                  <span className="br-slot-key">In</span>
                  {smpte(Math.round(start * showcase.fps), showcase.fps)}
                </span>
                <span className="br-slot-title">{showcase.title}</span>
                <span className="br-slot-meta">
                  <span className="br-slot-by">by {showcase.author.name}</span>
                  <span>
                    <span className="br-slot-key">Dur</span>
                    {timecode(showcase.duration, showcase.fps)}
                  </span>
                  <span>
                    <span className="br-slot-key">Blocks</span>
                    {showcase.components.length}
                  </span>
                  {showcase.meanSsim !== null ? (
                    <span className="br-slot-ssim">
                      <span className="br-slot-key">SSIM</span>
                      {showcase.meanSsim.toFixed(3)}
                    </span>
                  ) : null}
                </span>
                <span className="br-slot-go" aria-hidden="true">
                  Watch →
                </span>
              </a>
            </li>
          ))}
        </ol>
      </div>
      <p className="br-guide-foot">
        <a className="br-btn" href="/showcases">
          All showcases<span aria-hidden="true"> →</span>
        </a>
      </p>
    </section>
  );
}

/* Credits ----------------------------------------------------------------- */

export function Credits() {
  const section = useRef<HTMLElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [length, setLength] = useState<number | null>(null);
  const geometry = useRef({ start: 0, distance: 1 });

  useLayoutEffect(() => {
    if (reduced) {
      setLength(null);
      return;
    }
    const measure = () => {
      const content = roll.current;
      if (!content) return;
      const vh = window.innerHeight;
      const start = vh * 0.7;
      const end = vh * 0.82 - content.offsetHeight;
      const distance = Math.max(1, start - end);
      geometry.current = { start, distance };
      setLength(vh + distance);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (roll.current) observer.observe(roll.current);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [reduced]);

  useScrollTravel(
    section,
    (rect) => {
      const content = roll.current;
      if (!content) return;
      const { start, distance } = geometry.current;
      const p = clamp(-rect.top / distance);
      content.style.transform = `translate3d(0, ${(start - p * distance).toFixed(1)}px, 0)`;
    },
    !reduced && length !== null,
  );

  const authors = Array.from(
    new Map(showcases.map((showcase) => [showcase.author.name, showcase.author])).values(),
  );
  const ported = sources.filter((source) => source.id !== "hyfrme");
  const original = sources.find((source) => source.id === "hyfrme");

  return (
    <section
      className="br-credits"
      ref={section}
      aria-labelledby="br-credits-title"
      data-roll={length !== null ? "true" : "false"}
      style={length !== null ? { height: `${length}px` } : undefined}
    >
      <div className="br-credits-stage">
        <p className="br-credits-corner" aria-hidden="true">
          <span className="br-eyebrow-num">06</span> Credits
        </p>
        <div className="br-credits-roll" ref={roll}>
          <h2 id="br-credits-title" className="br-credits-title">
            hyfrme
          </h2>
          <p className="br-credits-sub">A copy-paste motion catalog for HyperFrames</p>
          <dl className="br-credits-list">
            <div>
              <dt>Ported from</dt>
              <dd>
                {ported.map((source) => (
                  <a key={source.id} href={source.repository} target="_blank" rel="noreferrer">
                    <span className="br-cr-name">{source.label}</span>
                    <span className="br-cr-count">{source.count} blocks</span>
                  </a>
                ))}
              </dd>
            </div>
            {original ? (
              <div>
                <dt>Original</dt>
                <dd>
                  <a href={original.repository} target="_blank" rel="noreferrer">
                    <span className="br-cr-name">{original.label}</span>
                    <span className="br-cr-count">
                      {original.count} {original.count === 1 ? "block" : "blocks"}
                    </span>
                  </a>
                </dd>
              </div>
            ) : null}
            <div>
              <dt>Showcase films</dt>
              <dd>
                {authors.map((author) => (
                  <a key={author.name} href={author.url} target="_blank" rel="noreferrer">
                    <span className="br-cr-name br-cr-name--small">{author.name}</span>
                  </a>
                ))}
              </dd>
            </div>
            <div>
              <dt>Verified with</dt>
              <dd>
                <span className="br-cr-plain">Deterministic renders</span>
                <span className="br-cr-plain">Frame-by-frame SSIM</span>
              </dd>
            </div>
            <div>
              <dt>Built for</dt>
              <dd>
                <span className="br-cr-plain">HyperFrames</span>
              </dd>
            </div>
          </dl>
          <p className="br-credits-license">
            Every port keeps its upstream attribution and license files. The
            third-party notices list each source, its license, and the pinned
            upstream commits.
          </p>
          <a className="br-btn br-btn--light" href={noticesUrl} target="_blank" rel="noreferrer">
            Read the third-party notices<span aria-hidden="true"> ↗</span>
          </a>
        </div>
      </div>
    </section>
  );
}

/* Footer ------------------------------------------------------------------ */

export function Footer() {
  const channelLinks = categories.map((category) => ({
    href: category.href,
    label: category.label,
    count: category.count,
    id: category.id as Category,
  }));
  return (
    <footer className="br-foot">
      <ColorBars className="br-foot-bars" />
      <div className="br-foot-main">
        <p className="br-foot-eot">
          <span>End of</span> <span>transmission</span>
        </p>
        <div className="br-foot-grid">
          <div className="br-foot-brand">
            <p className="br-foot-word">hyfrme</p>
            <p className="br-foot-tag">
              Motion blocks for HyperFrames. Preview, customize, install the
              source, own it.
            </p>
            <div className="br-cmd br-cmd--small">
              <span className="br-cmd-prompt" aria-hidden="true">
                $
              </span>
              <code>{installAllCommand}</code>
              <CopyButton value={installAllCommand} label="Copy install command" />
            </div>
          </div>
          <nav className="br-foot-nav" aria-label="Catalog">
            <p className="br-foot-head">Channels</p>
            <ul>
              {channelLinks.map((link) => (
                <li key={link.id}>
                  <a href={link.href}>
                    <span>CH{channelNumber[link.id]}</span> {link.label}
                    <span className="br-foot-count">{link.count}</span>
                  </a>
                </li>
              ))}
              <li>
                <a href="/showcases">
                  <span>PGM</span> Showcases
                  <span className="br-foot-count">{showcases.length}</span>
                </a>
              </li>
            </ul>
          </nav>
          <nav className="br-foot-nav" aria-label="Project">
            <p className="br-foot-head">Project</p>
            <ul>
              <li>
                <a href="/components">All {totalBlocks} blocks</a>
              </li>
              <li>
                <a href={githubUrl} target="_blank" rel="noreferrer">
                  GitHub<span aria-hidden="true"> ↗</span>
                </a>
              </li>
              <li>
                <a href={noticesUrl} target="_blank" rel="noreferrer">
                  Third-party notices<span aria-hidden="true"> ↗</span>
                </a>
              </li>
              <li>
                <a href="#top">Back to the top</a>
              </li>
            </ul>
          </nav>
        </div>
      </div>
    </footer>
  );
}
