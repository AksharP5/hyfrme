import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { Preview } from "../shared/Preview";
import {
  blockBySlug,
  categories,
  githubUrl,
  installAllCommand,
  noticesUrl,
  packageManagers,
  pick,
  showcases,
  sources,
  timecode,
  totalBlocks,
} from "../shared/data";
import { useCopy, useInView, useReducedMotion } from "../shared/hooks";
import type { BoardApi } from "./Board";
import { Wordmark } from "./Chrome";
import { useBlockDetails } from "./Inspector";
import type { FrameId } from "./world";

const layers = [
  { id: "cv-how", label: "How it works", meta: "3 steps" },
  { id: "cv-library", label: "Library", meta: `${totalBlocks} blocks` },
  { id: "cv-parity", label: "Parity", meta: "SSIM" },
  { id: "cv-sources", label: "Sources", meta: `${sources.filter((source) => source.count).length} repos` },
  { id: "cv-showcases", label: "Showcases", meta: `${showcases.length} films` },
];

function SpecSection({
  id,
  index,
  title,
  meta,
  lede,
  children,
}: {
  id: string;
  index: number;
  title: string;
  meta: string;
  lede: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const seen = useInView(ref, { threshold: 0.12, once: true });
  return (
    <section className="cv-spec-section" id={id} ref={ref} data-seen={seen || undefined} aria-labelledby={`${id}-title`}>
      <header className="cv-spec-label">
        <span className="cv-spec-index">{String(index).padStart(2, "0")}</span>
        <h2 id={`${id}-title`}>{title}</h2>
        <span className="cv-spec-meta">{meta}</span>
      </header>
      <p className="cv-spec-lede">{lede}</p>
      {children}
    </section>
  );
}

function Steps() {
  const details = useBlockDetails("kinetic-warp");
  const sample = blockBySlug.get("kinetic-warp");
  const browse = pick(["extrude-pop", "shader-liquid-metal", "chat-to-preview-layout", "icon-rocket", "matrix-decode", "ember-burn"]);
  const [hover, setHover] = useState<string | null>(null);
  const [manager, setManager] = useState<(typeof packageManagers)[number]["id"]>("npm");
  const { copied, copy } = useCopy();
  const command = packageManagers.find((entry) => entry.id === manager)!.command("add kinetic-warp");
  const files = details?.files.length
    ? details.files
    : ["compositions/kinetic-warp.html", "compositions/kinetic-warp.runtime.js"];

  return (
    <ol className="cv-steps">
      <li className="cv-step">
        <p className="cv-step-num">01</p>
        <h3>Browse</h3>
        <p>Pan the board or search it. Every tile is a real render of the block, and it plays when you zoom in.</p>
        <div className="cv-step-art cv-step-grid">
          {browse.map((block) => (
            <a
              key={block.slug}
              href={block.href}
              onPointerEnter={() => setHover(block.slug)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(block.slug)}
              onBlur={() => setHover(null)}
              aria-label={block.title}
            >
              <Preview
                src={block.video}
                poster={block.poster}
                mode="active"
                active={hover === block.slug}
                fit={block.category === "icons" ? "contain" : "cover"}
              />
            </a>
          ))}
        </div>
      </li>
      <li className="cv-step">
        <p className="cv-step-num">02</p>
        <h3>Customize</h3>
        <p>Open a block and change its supported variables in the browser. The preview follows every edit.</p>
        <div className="cv-step-art cv-step-props">
          <p className="cv-step-art-title">
            {sample?.title ?? "Kinetic Warp"} <span>Variables</span>
          </p>
          <dl>
            {(details?.variables ?? []).slice(0, 5).map((variable) => (
              <div className="cv-prop" key={variable.id}>
                <dt>{variable.label}</dt>
                <dd>
                  {variable.type === "color" ? (
                    <span className="cv-var-color">
                      <span style={{ background: String(variable.default) }} aria-hidden="true" />
                      {String(variable.default)}
                    </span>
                  ) : (
                    <span className="cv-var-value">{String(variable.default).replace(/\s+/g, " ").slice(0, 18)}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          {sample ? (
            <a className="cv-inline-link" href={sample.href}>
              Try it on {sample.title} →
            </a>
          ) : null}
        </div>
      </li>
      <li className="cv-step">
        <p className="cv-step-num">03</p>
        <h3>Install and own</h3>
        <p>One command copies the source into your project. It is plain HTML you can read and edit, with no runtime dependency on Hyfrme.</p>
        <div className="cv-step-art cv-step-install">
          <div className="cv-seg" role="group" aria-label="Package manager">
            {packageManagers.map((entry) => (
              <button type="button" key={entry.id} aria-pressed={entry.id === manager} onClick={() => setManager(entry.id)}>
                {entry.id}
              </button>
            ))}
          </div>
          <div className="cv-command">
            <code>{command}</code>
            <button type="button" onClick={() => void copy(command)} aria-label="Copy install command">
              {copied === command ? "Copied" : "Copy"}
            </button>
          </div>
          <ul className="cv-tree" aria-label="Files written to your project">
            {files.slice(0, 5).map((file) => (
              <li key={file}>{file}</li>
            ))}
            {files.length > 5 ? <li className="cv-tree-more">+ {files.length - 5} more files</li> : null}
          </ul>
        </div>
      </li>
    </ol>
  );
}

function Library({ api }: { api: RefObject<BoardApi | null> }) {
  const [hover, setHover] = useState<string | null>(null);
  const { copied, copy } = useCopy();
  const toBoard = (id: FrameId) => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => api.current?.flyToFrame(id), 250);
  };
  const max = Math.max(...categories.map((category) => category.count));
  return (
    <div className="cv-library">
      <div className="cv-table" role="table" aria-label="Categories">
        <div className="cv-table-row cv-table-head" role="row">
          <span role="columnheader">Frame</span>
          <span role="columnheader">Blocks</span>
          <span role="columnheader">What is inside</span>
          <span role="columnheader">
            <span className="sr-only">Links</span>
          </span>
        </div>
        {categories.map((category) => {
          const cover = blockBySlug.get(category.cover);
          return (
            <div
              className="cv-table-row"
              role="row"
              key={category.id}
              onPointerEnter={() => setHover(category.id)}
              onPointerLeave={() => setHover(null)}
            >
              <span role="cell" className="cv-table-name">
                {cover ? (
                  <Preview
                    className="cv-table-cover"
                    src={cover.video}
                    poster={cover.poster}
                    mode="active"
                    active={hover === category.id}
                    fit={category.id === "icons" ? "contain" : "cover"}
                  />
                ) : null}
                <a href={category.href}>{category.label}</a>
              </span>
              <span role="cell" className="cv-table-count">
                <span className="cv-bar" style={{ "--cv-w": category.count / max } as CSSProperties} aria-hidden="true" />
                {category.count}
              </span>
              <span role="cell" className="cv-table-blurb">
                {category.blurb}
              </span>
              <span role="cell" className="cv-table-links">
                <button type="button" onClick={() => toBoard(category.id)}>
                  Show on board
                </button>
                <a href={category.href}>Open ↗</a>
              </span>
            </div>
          );
        })}
      </div>
      <div className="cv-install cv-install-wide">
        <span className="cv-install-label">All {totalBlocks}</span>
        <code>
          <span aria-hidden="true">$ </span>
          {installAllCommand}
        </code>
        <button type="button" className="cv-install-copy" onClick={() => void copy(installAllCommand)}>
          {copied === installAllCommand ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function Parity() {
  const slug = "extrude-pop";
  const block = blockBySlug.get(slug);
  const details = useBlockDetails(slug);
  const parity = details?.parity;
  const wrap = useRef<HTMLDivElement>(null);
  const reference = useRef<HTMLVideoElement>(null);
  const port = useRef<HTMLVideoElement>(null);
  const inView = useInView(wrap, { threshold: 0.25 });
  const reduced = useReducedMotion();
  const [split, setSplit] = useState(50);
  const [dragging, setDragging] = useState(false);
  const swept = useRef(false);

  useEffect(() => {
    const a = reference.current;
    const b = port.current;
    if (!a || !b || !parity) return;
    if (!a.getAttribute("src")) a.src = parity.artifacts.referenceVideo;
    if (!b.getAttribute("src")) b.src = parity.artifacts.hyperframesVideo;
    if (inView && !reduced) {
      void a.play().catch(() => undefined);
      void b.play().catch(() => undefined);
    } else {
      a.pause();
      b.pause();
    }
    const sync = () => {
      if (Math.abs(a.currentTime - b.currentTime) > 0.06) b.currentTime = a.currentTime;
    };
    a.addEventListener("timeupdate", sync);
    return () => a.removeEventListener("timeupdate", sync);
  }, [inView, reduced, parity]);

  useEffect(() => {
    if (!inView || reduced || swept.current) return;
    swept.current = true;
    const start = performance.now();
    let frame = 0;
    const run = (now: number) => {
      const t = Math.min(1, (now - start) / 1800);
      setSplit(50 + Math.sin(t * Math.PI * 2) * 32 * (1 - t));
      if (t < 1) frame = requestAnimationFrame(run);
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [inView, reduced]);

  const setFromPointer = (clientX: number) => {
    const rect = wrap.current?.getBoundingClientRect();
    if (!rect) return;
    setSplit(Math.max(4, Math.min(96, ((clientX - rect.left) / rect.width) * 100)));
  };

  return (
    <div className="cv-parity">
      <div className="cv-parity-copy">
        <dl className="cv-spec-props">
          <div className="cv-prop">
            <dt>Method</dt>
            <dd>Deterministic render, then SSIM on every frame</dd>
          </div>
          <div className="cv-prop">
            <dt>Reference</dt>
            <dd>
              {parity ? (
                <a
                  href={`${parity.origin.repository}/tree/${parity.origin.commit}/${parity.origin.source}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {block?.source.label} @ {parity.origin.commit.slice(0, 7)} ↗
                </a>
              ) : (
                "Pinned upstream commit"
              )}
            </dd>
          </div>
          <div className="cv-prop">
            <dt>Sample</dt>
            <dd>
              <a href={block?.href}>{block?.title ?? slug}</a>
            </dd>
          </div>
          <div className="cv-prop">
            <dt>Frames</dt>
            <dd>{parity ? parity.result.frameCount : "…"}</dd>
          </div>
          <div className="cv-prop">
            <dt>Mean SSIM</dt>
            <dd className="cv-ssim">{parity ? parity.result.meanSsim.toFixed(4) : "…"}</dd>
          </div>
          <div className="cv-prop">
            <dt>Result</dt>
            <dd>
              {parity ? (
                <span className="cv-pass" data-pass={parity.result.pass}>
                  {parity.result.pass ? "Pass" : "Review"}
                </span>
              ) : (
                "…"
              )}
            </dd>
          </div>
        </dl>
        <p className="cv-muted">
          Visual inspection is never the test. A port ships only when its render matches the
          upstream render frame by frame.
        </p>
      </div>
      <div
        className="cv-compare"
        ref={wrap}
        data-dragging={dragging || undefined}
        style={{ "--cv-split": `${split}%` } as CSSProperties}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
          setFromPointer(event.clientX);
        }}
        onPointerMove={(event) => {
          if (dragging) setFromPointer(event.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
      >
        <video ref={reference} muted loop playsInline preload="none" poster={block?.poster} aria-hidden="true" />
        <div className="cv-compare-top">
          <video ref={port} muted loop playsInline preload="none" poster={block?.poster} aria-hidden="true" />
        </div>
        <span className="cv-compare-tag" data-side="left">
          Reference · {block?.source.label}
        </span>
        <span className="cv-compare-tag" data-side="right">
          Hyfrme port
        </span>
        <span className="cv-compare-line" aria-hidden="true">
          <span />
        </span>
        <label className="sr-only">
          Comparison split
          <input
            type="range"
            min={4}
            max={96}
            value={Math.round(split)}
            onChange={(event) => setSplit(Number(event.target.value))}
          />
        </label>
      </div>
    </div>
  );
}

function Sources() {
  const total = sources.reduce((sum, source) => sum + source.count, 0);
  const tones: Record<string, string> = { remocn: "#1b1b1f", snapcn: "#3b5bff", hyfrme: "#ff6b3d" };
  return (
    <div className="cv-sources">
      <div className="cv-stack" role="img" aria-label={sources.map((source) => `${source.label} ${source.count}`).join(", ")}>
        {sources.map((source) => (
          <span
            key={source.id}
            style={{ "--cv-w": source.count / total, "--cv-c": tones[source.id] } as CSSProperties}
          />
        ))}
      </div>
      <ul className="cv-source-list">
        {sources.map((source) => (
          <li key={source.id}>
            <span className="cv-source-swatch" style={{ background: tones[source.id] }} aria-hidden="true" />
            <span className="cv-source-name">
              <a href={source.repository} target="_blank" rel="noreferrer">
                {source.label} ↗
              </a>
              <span>
                {source.id === "hyfrme"
                  ? "Original to Hyfrme"
                  : `Ported with attribution and its license preserved`}
              </span>
            </span>
            <span className="cv-source-count">{source.count}</span>
          </li>
        ))}
      </ul>
      <p className="cv-muted">
        Each installed block carries its upstream license and records the exact source it came
        from. Fonts, dependencies, and media keep their own licenses.{" "}
        <a href={noticesUrl} target="_blank" rel="noreferrer">
          Read the third-party notices ↗
        </a>
      </p>
    </div>
  );
}

function Films() {
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="cv-films">
      {showcases.map((showcase) => (
        <a
          className="cv-film"
          key={showcase.slug}
          href={`/showcases/${showcase.slug}`}
          onPointerEnter={() => setHover(showcase.slug)}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(showcase.slug)}
          onBlur={() => setHover(null)}
        >
          <Preview
            className="cv-film-media"
            src={showcase.previewUrl}
            poster={showcase.posterUrl}
            mode="active"
            active={hover === showcase.slug}
            alt=""
          />
          <span className="cv-film-meta">
            <strong>{showcase.title}</strong>
            <span>
              {timecode(showcase.duration, showcase.fps)} · {showcase.components.length} blocks
              {showcase.meanSsim !== null ? ` · SSIM ${showcase.meanSsim.toFixed(3)}` : ""}
            </span>
          </span>
        </a>
      ))}
    </div>
  );
}

export function Spec({ api }: { api: RefObject<BoardApi | null> }) {
  const [current, setCurrent] = useState(layers[0].id);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible.length) {
          visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
          setCurrent(visible[0].target.id);
        }
      },
      { rootMargin: "-30% 0px -55% 0px" },
    );
    for (const layer of layers) {
      const element = document.getElementById(layer.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <div className="cv-spec" id="cv-page">
      <div className="cv-spec-grid">
        <aside className="cv-layers" aria-label="Page sections">
          <p className="cv-panel-title">
            Layers <span>Page</span>
          </p>
          <ul>
            {layers.map((layer) => (
              <li key={layer.id}>
                <a href={`#${layer.id}`} aria-current={current === layer.id ? "true" : undefined}>
                  <span className="cv-layer-hash" aria-hidden="true">
                    #
                  </span>
                  {layer.label}
                  <span className="cv-layer-meta">{layer.meta}</span>
                </a>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="cv-button"
            data-size="sm"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          >
            Back to the board ↑
          </button>
        </aside>

        <div className="cv-spec-main">
          <header className="cv-spec-head">
            <p className="cv-eyebrow">Spec sheet</p>
            <h2>The board, written down.</h2>
            <p>
              Hyfrme is a catalog of {totalBlocks} motion blocks for HyperFrames. You copy each
              block into your project as source. Here is how that works and how every port is
              checked.
            </p>
          </header>

          <SpecSection
            id="cv-how"
            index={1}
            title="How it works"
            meta="Browse → Customize → Own"
            lede="Three steps, and the last one leaves you with files instead of a dependency."
          >
            <Steps />
          </SpecSection>

          <SpecSection
            id="cv-library"
            index={2}
            title="Library"
            meta={`${totalBlocks} blocks · 4 frames`}
            lede="Four categories, all browsable on the board above or in the catalog."
          >
            <Library api={api} />
          </SpecSection>

          <SpecSection
            id="cv-parity"
            index={3}
            title="Parity"
            meta="Deterministic renders · SSIM"
            lede="Every port is rendered the same way twice and compared against the upstream source at a pinned commit. Drag across the clip to compare."
          >
            <Parity />
          </SpecSection>

          <SpecSection
            id="cv-sources"
            index={4}
            title="Sources"
            meta={sources.map((source) => `${source.label} ${source.count}`).join(" · ")}
            lede="Most blocks are ports. They keep their attribution and licenses, and so do you when you install them."
          >
            <Sources />
          </SpecSection>

          <SpecSection
            id="cv-showcases"
            index={5}
            title="Showcases"
            meta={`${showcases.length} films`}
            lede="Finished films composed from the blocks. Select one on the board to see which blocks it uses."
          >
            <Films />
            <a className="cv-inline-link" href="/showcases">
              All showcases →
            </a>
          </SpecSection>
        </div>
      </div>

      <footer className="cv-footer">
        <div className="cv-footer-brand">
          <Wordmark />
          <p>Open-source motion blocks for HyperFrames. Copy the source, keep it.</p>
        </div>
        <nav aria-label="Footer">
          {categories.map((category) => (
            <a key={category.id} href={category.href}>
              {category.label}
            </a>
          ))}
          <a href="/showcases">Showcases</a>
          <a href={githubUrl} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
          <a href={noticesUrl} target="_blank" rel="noreferrer">
            Notices ↗
          </a>
        </nav>
      </footer>
    </div>
  );
}
