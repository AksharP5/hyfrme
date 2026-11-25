import { useEffect, useRef, useState, type CSSProperties } from "react";
import parity from "../../../parity/extrude-pop.json";
import { blockBySlug } from "../shared/data";
import { useInView, usePageVisible } from "../shared/hooks";
import { Arrow, ChapterHead } from "./ui";
import { useTravelVar } from "./util";

const block = blockBySlug.get(parity.slug);
const referenceVideo = `/${parity.artifacts.referenceVideo.replace(/^public\//, "")}`;
const portVideo = `/${parity.artifacts.hyperframesVideo.replace(/^public\//, "")}`;
const poster = block?.poster ?? `/previews/${parity.slug}/thumbnail.webp`;
const commit = parity.origin.commit.slice(0, 7);
const { fps, durationInFrames: frames, width, height } = parity.fixture;
const upstream = block?.source.label ?? "Upstream";

const steps = [
  {
    title: "Pin",
    body: `The upstream source is locked to one commit. This block uses ${upstream} at ${commit}.`,
  },
  {
    title: "Render",
    body: "Both versions render deterministically at the same size, frame rate, duration, and inputs.",
  },
  {
    title: "Compare",
    body: "SSIM, a structural similarity score, is computed for every frame against the reference.",
  },
  {
    title: "Record",
    body: "The result is written to a parity manifest that ships in the repository beside the block.",
  },
];

function Compare({ reduced }: { reduced: boolean }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const referenceRef = useRef<HTMLVideoElement>(null);
  const portRef = useRef<HTMLVideoElement>(null);
  const frameRef = useRef<HTMLElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [split, setSplit] = useState<number | null>(null);
  const inView = useInView(wrapRef, { threshold: 0.2, rootMargin: "120px" });
  const pageVisible = usePageVisible();
  const play = inView && pageVisible && !reduced;
  const manual = useRef(false);
  manual.current = split !== null;

  useEffect(() => {
    const reference = referenceRef.current;
    const port = portRef.current;
    const wrap = wrapRef.current;
    if (!reference || !port || !wrap) return;
    if (!play) {
      reference.pause();
      port.pause();
      return;
    }
    if (reference.getAttribute("src") !== referenceVideo) reference.src = referenceVideo;
    if (port.getAttribute("src") !== portVideo) port.src = portVideo;
    void reference.play().catch(() => undefined);
    void port.play().catch(() => undefined);
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (Math.abs(reference.currentTime - port.currentTime) > 0.05) {
        port.currentTime = reference.currentTime;
      }
      const frame = Math.min(frames - 1, Math.floor(reference.currentTime * fps));
      if (frameRef.current) frameRef.current.textContent = String(frame + 1).padStart(3, "0");
      if (fillRef.current) fillRef.current.style.transform = `scaleX(${(frame + 1) / frames})`;
      if (!manual.current) {
        const auto = 50 + 30 * Math.sin((now - start) / 1400);
        wrap.style.setProperty("--split", `${auto.toFixed(2)}%`);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play]);

  return (
    <figure className="ob-compare-figure">
      <div
        ref={wrapRef}
        className="ob-compare"
        style={split !== null ? ({ "--split": `${split}%` } as CSSProperties) : undefined}
      >
        <video
          ref={referenceRef}
          className="ob-compare-video"
          muted
          loop
          playsInline
          preload="none"
          poster={poster}
          aria-hidden="true"
        />
        <div className="ob-compare-port">
          <video
            ref={portRef}
            className="ob-compare-video"
            muted
            loop
            playsInline
            preload="none"
            poster={poster}
            aria-hidden="true"
          />
        </div>
        <div className="ob-compare-divider" aria-hidden="true">
          <span className="ob-compare-knob">
            <svg viewBox="0 0 16 16">
              <path d="M6 4 2 8l4 4M10 4l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
        </div>
        <span className="ob-compare-tag is-left">
          Upstream · {upstream} @ {commit}
        </span>
        <span className="ob-compare-tag is-right">Hyfrme · HyperFrames</span>
        <input
          className="ob-compare-input"
          type="range"
          min={0}
          max={100}
          step={1}
          value={split ?? 50}
          aria-label="Divider between the upstream render and the Hyfrme render"
          onChange={(event) => setSplit(Number(event.target.value))}
        />
      </div>
      <figcaption className="ob-frames">
        <span className="ob-frames-count">
          Frame <b ref={frameRef}>001</b> / {String(frames).padStart(3, "0")}
        </span>
        <span className="ob-frames-strip" aria-hidden="true">
          <span className="ob-frames-fill" ref={fillRef} />
        </span>
        <span className="ob-frames-meta">
          {block?.title ?? parity.slug} · {width}×{height} · {fps} fps
        </span>
      </figcaption>
    </figure>
  );
}

export function Verified({ reduced }: { reduced: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  useTravelVar(sectionRef, "--ob-travel", !reduced);
  return (
    <section
      ref={sectionRef}
      id="ob-verified"
      className="ob-chapter ob-verified"
      aria-labelledby="ob-verified-title"
    >
      <ChapterHead
        id="ob-verified-title"
        number="04"
        label="Verified"
        title="Checked *frame by frame.*"
      >
        <p>
          A port counts when the numbers agree, not when it looks close. Every port is
          rendered next to its pinned upstream source and compared frame by frame.
        </p>
      </ChapterHead>
      <div className="ob-verify">
        <Compare reduced={reduced} />
        <div className="ob-steps-wrap">
          <ol className="ob-steps">
            {steps.map((step, index) => (
              <li key={step.title} style={{ "--i": index } as CSSProperties}>
                <span className="ob-steps-num">{String(index + 1).padStart(2, "0")}</span>
                <span className="ob-steps-text">
                  <b>{step.title}</b>
                  {step.body}
                </span>
              </li>
            ))}
          </ol>
          <a className="ob-steps-link" href={block?.href ?? "/components"}>
            See the parity details for {block?.title ?? "this block"} <Arrow />
          </a>
        </div>
      </div>
    </section>
  );
}
