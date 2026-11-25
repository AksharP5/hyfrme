import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { commonPrefix, completions } from "./model";

export type Tone = "fg" | "dim" | "accent" | "amber" | "magenta" | "err" | "pass";
export type Segment = { text: string; tone?: Tone; code?: boolean };
export type LogLine = { id: number; kind: "cmd" | "out"; segments: Segment[]; fresh: boolean };

function TypedLine({ line, animate }: { line: LogLine; animate: boolean }) {
  const total = line.segments.reduce((sum, segment) => sum + segment.text.length, 0);
  const [shown, setShown] = useState(animate && line.fresh ? 0 : total);
  useEffect(() => {
    if (!animate || !line.fresh || shown >= total) return;
    let frame = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const next = Math.min(total, Math.floor((now - started) / 3.2));
      setShown(next);
      if (next < total) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  let budget = shown;
  const parts: ReactNode[] = [];
  line.segments.forEach((segment, index) => {
    if (budget <= 0) return;
    const text = segment.text.slice(0, budget);
    budget -= segment.text.length;
    const Tag = segment.code ? "code" : "span";
    parts.push(
      <Tag key={index} data-tone={segment.tone ?? "fg"}>
        {text}
      </Tag>,
    );
  });
  return (
    <div className="tm-log-line" data-kind={line.kind}>
      {line.kind === "cmd" ? (
        <span className="tm-log-ps" aria-hidden="true">
          ›
        </span>
      ) : null}
      <span className="tm-log-text">{parts}</span>
    </div>
  );
}

type ShellProps = {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onEscape: () => void;
  onHistory: (direction: -1 | 1) => void;
  onNavigate: (delta: number) => void;
  onCompleteList: (options: string[]) => void;
  log: LogLine[];
  inputRef: RefObject<HTMLInputElement | null>;
  animate: boolean;
  focused: boolean;
  onFocusChange: (focused: boolean) => void;
};

export function Shell({
  value,
  onChange,
  onSubmit,
  onEscape,
  onHistory,
  onNavigate,
  onCompleteList,
  log,
  inputRef,
  animate,
  focused,
  onFocusChange,
}: ShellProps) {
  const [caret, setCaret] = useState(value.length);
  const [scroll, setScroll] = useState(0);
  const [blinkKey, setBlinkKey] = useState(0);
  const logRef = useRef<HTMLDivElement>(null);

  const searching = value.startsWith("/");
  const { head, options } = searching ? { head: "", options: [] } : completions(value);
  const typedTail = value.slice(head.length);
  const ghost =
    focused && value && caret === value.length && options[0] && options[0] !== typedTail
      ? options[0].slice(typedTail.length)
      : "";

  const syncCaret = () => {
    const element = inputRef.current;
    if (!element) return;
    setCaret(element.selectionStart ?? element.value.length);
    setScroll(element.scrollLeft);
    setBlinkKey((key) => key + 1);
  };

  useLayoutEffect(syncCaret, [value]);

  useEffect(() => {
    const element = logRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [log]);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.altKey || event.metaKey) return;
    if (event.key === "Enter") {
      event.preventDefault();
      onSubmit(value);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      onEscape();
      return;
    }
    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction = event.key === "ArrowUp" ? -1 : 1;
      if (searching) onNavigate(direction);
      else onHistory(direction);
      return;
    }
    if (event.key === "Tab" && !event.shiftKey && value.trim() && !searching) {
      if (!options.length) return;
      event.preventDefault();
      if (options.length === 1) {
        const done = options[0];
        onChange(`${head}${done}${head ? "" : " "}`);
      } else {
        const prefix = commonPrefix(options);
        if (prefix.length > typedTail.length) onChange(`${head}${prefix}`);
        else onCompleteList(options);
      }
      return;
    }
    if (event.key === "ArrowRight" && ghost && caret === value.length) {
      event.preventDefault();
      onChange(`${value}${ghost}`);
    }
  };

  const before = value.slice(0, caret);
  const under = value[caret] ?? " ";
  const after = value.slice(caret + 1);

  return (
    <>
      <div
        ref={logRef}
        className="tm-log"
        role="log"
        aria-live="polite"
        aria-label="Command output"
      >
        {log.map((line) => (
          <TypedLine key={line.id} line={line} animate={animate} />
        ))}
      </div>
      <form
        className="tm-prompt"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(value);
        }}
      >
        <label htmlFor="tm-cmd" className="tm-ps1">
          <span className="tm-ps1-user">hyfrme</span>
          <span className="tm-ps1-mode" data-mode={searching ? "search" : "cmd"}>
            {searching ? "search" : "cmd"}
          </span>
          <span className="tm-ps1-arrow" aria-hidden="true">›</span>
          <span className="sr-only">Command line. Type help for commands.</span>
        </label>
        <div className="tm-field">
          <input
            ref={inputRef}
            id="tm-cmd"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onKeyDown={onKeyDown}
            onKeyUp={syncCaret}
            onSelect={syncCaret}
            onClick={syncCaret}
            onScroll={syncCaret}
            onFocus={() => onFocusChange(true)}
            onBlur={() => onFocusChange(false)}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="go"
            placeholder="type help, or / to search"
          />
          <div
            className="tm-field-overlay"
            aria-hidden="true"
            style={{ transform: `translateX(${-scroll}px)` }}
          >
            <span className="tm-ov-pre">{before}</span>
            <span
              key={blinkKey}
              className="tm-caret"
              data-focused={focused}
              data-empty={under === " "}
            >
              {focused ? under : null}
            </span>
            <span className="tm-ov-pre">{after}</span>
            <span className="tm-ghost">{ghost}</span>
          </div>
        </div>
        <span className="tm-prompt-hint" aria-hidden="true">
          {searching ? (
            <>
              <kbd>↑↓</kbd> move <kbd>enter</kbd> keep <kbd>esc</kbd> cancel
            </>
          ) : ghost ? (
            <>
              <kbd>tab</kbd> complete
            </>
          ) : (
            <>
              <kbd>↑↓</kbd> history <kbd>tab</kbd> complete
            </>
          )}
        </span>
      </form>
    </>
  );
}
