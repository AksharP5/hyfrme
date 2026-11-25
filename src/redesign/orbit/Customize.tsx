import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { blockBySlug, installCommandFor, timecode } from "../shared/data";
import { useInView } from "../shared/hooks";
import { Arrow, ChapterHead, CopyCommand } from "./ui";
import { useTravelVar } from "./util";

const SLUG = "matrix-decode";
const block = blockBySlug.get(SLUG);
/** Defaults and charset match the installed Matrix Decode block. */
const DEFAULTS = { text: "DECRYPTED", fontSize: 72, color: "#22c55e", speed: 1 };
const CHARSET = "!@#$%^&*()_+-=<>?/\\|";
const REVEAL_FRAMES = 60;
const SWATCHES = ["#22c55e", "#8b5cff", "#ff8a5c", "#0ea5e9", "#111111"];
const SIZE = { min: 40, max: 120, step: 1 };
const SPEED = { min: 0.5, max: 2, step: 0.1 };

type Step =
  | { kind: "fontSize"; value: number }
  | { kind: "speed"; value: number }
  | { kind: "color"; value: string }
  | { kind: "text"; value: string };

const SCRIPT: Step[] = [
  { kind: "fontSize", value: 96 },
  { kind: "color", value: "#8b5cff" },
  { kind: "text", value: "OWN THE SOURCE" },
  { kind: "speed", value: 1.6 },
  { kind: "color", value: "#ff8a5c" },
  { kind: "fontSize", value: 60 },
  { kind: "text", value: "HYFRME" },
  { kind: "speed", value: 1 },
  { kind: "color", value: "#22c55e" },
  { kind: "fontSize", value: 72 },
  { kind: "text", value: "DECRYPTED" },
];

const quote = (value: string) => `'${value.replace(/'/g, `'\\''`)}'`;

function DecodeTitle({
  text,
  color,
  fontSize,
  speed,
  run,
  timecodeRef,
}: {
  text: string;
  color: string;
  fontSize: number;
  speed: number;
  run: boolean;
  timecodeRef: RefObject<HTMLSpanElement | null>;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (!run) {
      element.textContent = text;
      return;
    }
    const reveal = ((REVEAL_FRAMES / 30) * 1000) / speed;
    const hold = 1500;
    const start = performance.now();
    let raf = 0;
    let drawn = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - drawn < 45) return;
      drawn = now;
      const elapsed = (now - start) % (reveal + hold);
      const resolved = Math.floor(Math.min(1, elapsed / reveal) * text.length);
      let output = "";
      for (let index = 0; index < text.length; index++) {
        const char = text[index];
        output +=
          index < resolved || char === " "
            ? char
            : CHARSET[Math.floor(Math.random() * CHARSET.length)];
      }
      element.textContent = output;
      if (timecodeRef.current) timecodeRef.current.textContent = timecode(elapsed / 1000);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [text, speed, run, timecodeRef]);
  return (
    <span
      ref={ref}
      className="ob-decode"
      style={{ color, "--fs": fontSize } as CSSProperties}
      aria-hidden="true"
    >
      {text}
    </span>
  );
}

type SliderProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
  trackRef: RefObject<HTMLSpanElement | null>;
};

function Slider({ label, value, min, max, step, format, onChange, trackRef }: SliderProps) {
  const percent = ((value - min) / (max - min)) * 100;
  return (
    <label className="ob-field ob-slider">
      <span className="ob-field-top">
        <span>{label}</span>
        <output>{format(value)}</output>
      </span>
      <span
        className="ob-slider-track"
        ref={trackRef}
        style={{ "--pct": `${percent}%` } as CSSProperties}
      >
        <span className="ob-slider-fill" />
        <span className="ob-slider-thumb" />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-valuetext={format(value)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </span>
    </label>
  );
}

export function Customize({ reduced }: { reduced: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  useTravelVar(sectionRef, "--ob-travel", !reduced);
  const [text, setText] = useState(DEFAULTS.text);
  const [fontSize, setFontSize] = useState(DEFAULTS.fontSize);
  const [color, setColor] = useState(DEFAULTS.color);
  const [speed, setSpeed] = useState(DEFAULTS.speed);
  const [touched, setTouched] = useState(false);
  const [cursor, setCursor] = useState({ x: 0, y: 0, visible: false, press: false });

  const wrapRef = useRef<HTMLDivElement>(null);
  const sizeRef = useRef<HTMLSpanElement>(null);
  const speedRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLInputElement>(null);
  const swatchRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const timecodeRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(wrapRef, { threshold: 0.35 });
  const values = useRef({ fontSize, speed, text });
  values.current = { fontSize, speed, text };

  const take = () => {
    setTouched(true);
    setCursor((current) => ({ ...current, visible: false }));
  };

  useEffect(() => {
    if (!inView || touched || reduced) return;
    let cancelled = false;
    const timers: number[] = [];
    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(window.setTimeout(resolve, ms));
      });
    const local = (rect: DOMRect, fx: number, fy = 0.5) => {
      const box = wrapRef.current?.getBoundingClientRect();
      if (!box) return { x: 0, y: 0 };
      return {
        x: rect.left + rect.width * fx - box.left,
        y: rect.top + rect.height * fy - box.top,
      };
    };
    const sliderPoint = (kind: "fontSize" | "speed", value: number) => {
      const track = (kind === "fontSize" ? sizeRef : speedRef).current;
      const limits = kind === "fontSize" ? SIZE : SPEED;
      if (!track) return { x: 0, y: 0 };
      return local(track.getBoundingClientRect(), (value - limits.min) / (limits.max - limits.min));
    };
    const move = (point: { x: number; y: number }, press = false) =>
      setCursor({ ...point, visible: true, press });

    (async () => {
      await sleep(500);
      let index = 0;
      while (!cancelled) {
        const step = SCRIPT[index % SCRIPT.length];
        index += 1;
        if (step.kind === "fontSize" || step.kind === "speed") {
          move(sliderPoint(step.kind, values.current[step.kind]));
          await sleep(750);
          if (cancelled) return;
          move(sliderPoint(step.kind, values.current[step.kind]), true);
          await sleep(180);
          if (cancelled) return;
          (step.kind === "fontSize" ? setFontSize : setSpeed)(step.value);
          move(sliderPoint(step.kind, step.value), true);
          await sleep(700);
        } else if (step.kind === "color") {
          const swatch = swatchRefs.current[SWATCHES.indexOf(step.value)];
          if (swatch) move(local(swatch.getBoundingClientRect(), 0.5));
          await sleep(750);
          if (cancelled) return;
          setCursor((current) => ({ ...current, press: true }));
          setColor(step.value);
          await sleep(220);
        } else {
          const input = textRef.current;
          if (input) move(local(input.getBoundingClientRect(), 0.86));
          await sleep(750);
          if (cancelled) return;
          setCursor((current) => ({ ...current, press: true }));
          setText("");
          await sleep(200);
          for (let length = 1; length <= step.value.length && !cancelled; length++) {
            setText(step.value.slice(0, length));
            await sleep(70);
          }
        }
        if (cancelled) return;
        setCursor((current) => ({ ...current, press: false }));
        await sleep(1300);
      }
    })();
    return () => {
      cancelled = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      setCursor((current) => ({ ...current, visible: false, press: false }));
    };
  }, [inView, touched, reduced]);

  const flags = [
    text !== DEFAULTS.text ? `--set ${quote(`text=${text}`)}` : null,
    fontSize !== DEFAULTS.fontSize ? `--set ${quote(`fontSize=${fontSize}`)}` : null,
    color !== DEFAULTS.color ? `--set ${quote(`color=${color}`)}` : null,
    speed !== DEFAULTS.speed ? `--set ${quote(`speed=${speed}`)}` : null,
  ].filter((flag): flag is string => Boolean(flag));
  const command = [installCommandFor(SLUG), ...flags].join(" ");

  return (
    <section
      ref={sectionRef}
      id="ob-customize"
      className="ob-chapter ob-customize"
      aria-labelledby="ob-customize-title"
    >
      <ChapterHead
        id="ob-customize-title"
        number="02"
        label="Customize"
        title="Change it *before* you install."
      >
        <p>
          Blocks expose their supported variables. Edit them in the browser and the
          install command carries your values with <code>--set</code>.
        </p>
      </ChapterHead>

      <div className="ob-custom" ref={wrapRef} data-auto={!touched && !reduced ? "true" : "false"}>
        <div className="ob-monitor">
          <div className="ob-monitor-bar">
            <span className="ob-monitor-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span>{block?.title ?? "Matrix Decode"} · preview</span>
            <span className="ob-monitor-tc" ref={timecodeRef}>
              {timecode(0)}
            </span>
          </div>
          <div className="ob-monitor-screen">
            <DecodeTitle
              text={text || " "}
              color={color}
              fontSize={fontSize}
              speed={speed}
              run={inView && !reduced}
              timecodeRef={timecodeRef}
            />
            <span className="sr-only">Sample title: {text}</span>
          </div>
          <div className="ob-monitor-cmd">
            <span className="ob-monitor-cmd-label">Your command</span>
            <CopyCommand command={command} label="Copy the customized install command" />
          </div>
        </div>

        <form
          className="ob-vars"
          onSubmit={(event) => event.preventDefault()}
          onPointerDown={take}
          onKeyDown={take}
          aria-label="Matrix Decode variables"
        >
          <div className="ob-vars-head">
            <span>Variables</span>
            <span className="ob-vars-state">
              {touched || reduced ? "Your values" : "Demo playing · use any control"}
            </span>
          </div>
          <label className="ob-field">
            <span className="ob-field-top">
              <span>Text</span>
              <code>text</code>
            </span>
            <input
              ref={textRef}
              className="ob-input"
              value={text}
              maxLength={18}
              spellCheck={false}
              onChange={(event) => {
                take();
                setText(event.target.value);
              }}
            />
          </label>
          <Slider
            label="Font size"
            value={fontSize}
            {...SIZE}
            format={(value) => `${value}px`}
            onChange={(value) => {
              take();
              setFontSize(value);
            }}
            trackRef={sizeRef}
          />
          <fieldset className="ob-field ob-swatch-field">
            <legend className="ob-field-top">
              <span>Color</span>
              <code>{color}</code>
            </legend>
            <div className="ob-swatches">
              {SWATCHES.map((swatch, index) => (
                <button
                  key={swatch}
                  type="button"
                  ref={(element) => {
                    swatchRefs.current[index] = element;
                  }}
                  className="ob-swatch"
                  style={{ "--c": swatch } as CSSProperties}
                  aria-label={`Color ${swatch}`}
                  aria-pressed={color === swatch}
                  onClick={() => {
                    take();
                    setColor(swatch);
                  }}
                />
              ))}
            </div>
          </fieldset>
          <Slider
            label="Speed"
            value={speed}
            {...SPEED}
            format={(value) => `${value.toFixed(1)}×`}
            onChange={(value) => {
              take();
              setSpeed(Math.round(value * 10) / 10);
            }}
            trackRef={speedRef}
          />
          <a className="ob-vars-link" href={`/components/${SLUG}`}>
            Open {block?.title ?? "Matrix Decode"} and edit the real block <Arrow />
          </a>
        </form>

        <span
          className="ob-cursor"
          aria-hidden="true"
          data-visible={cursor.visible ? "true" : "false"}
          data-press={cursor.press ? "true" : "false"}
          style={{ transform: `translate3d(${cursor.x}px, ${cursor.y}px, 0)` }}
        >
          <svg viewBox="0 0 24 24">
            <path
              d="M5 3.5 19 12l-6.2 1.6L9.6 19.8Z"
              fill="#f1ecff"
              stroke="#05040b"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
          </svg>
          <i />
        </span>
      </div>
    </section>
  );
}
