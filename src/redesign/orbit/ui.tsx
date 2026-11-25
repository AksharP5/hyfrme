import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useCopy, useInView } from "../shared/hooks";

type ResolveProps = {
  /** Words wrapped in `*asterisks*` render in italics. */
  text: string;
  start?: number;
};

/** Splits a line into words that resolve from blur to sharp, one by one. */
export function Resolve({ text, start = 0 }: ResolveProps) {
  let italic = false;
  const words = text.split(" ").map((raw, index) => {
    const opens = raw.startsWith("*");
    const closes = raw.endsWith("*") && (raw.length > 1 || !opens);
    if (opens) italic = true;
    const word = raw.replace(/\*/g, "");
    const isItalic = italic;
    if (closes) italic = false;
    return { word, isItalic, index };
  });
  return (
    <>
      {words.map(({ word, isItalic, index }) => (
        <span key={index}>
          <span className="ob-w" style={{ "--i": start + index } as CSSProperties}>
            {isItalic ? <em>{word}</em> : word}
          </span>
          {index < words.length - 1 ? " " : null}
        </span>
      ))}
    </>
  );
}

/** A shell command that copies itself. */
export function CopyCommand({
  command,
  label = "Copy install command",
  className = "",
}: {
  command: string;
  label?: string;
  className?: string;
}) {
  const { copied, copy } = useCopy();
  const isCopied = copied === command;
  return (
    <button
      type="button"
      className={`ob-cmd ${className}`}
      onClick={() => void copy(command).catch(() => undefined)}
      aria-label={`${label}: ${command}`}
      data-copied={isCopied ? "true" : "false"}
    >
      <span className="ob-cmd-prompt" aria-hidden="true">
        $
      </span>
      <code className="ob-cmd-text">{command}</code>
      <span className="ob-cmd-state" aria-hidden="true">
        {isCopied ? "Copied" : "Copy"}
      </span>
      <span className="sr-only" aria-live="polite">
        {isCopied ? "Copied to clipboard" : ""}
      </span>
    </button>
  );
}

/** Sets `data-in` once the element has been seen, to start CSS entrances. */
export function useEntered<T extends Element>(threshold = 0.25) {
  const ref = useRef<T>(null);
  const inView = useInView(ref, { threshold, once: true });
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (inView) setEntered(true);
  }, [inView]);
  return [ref, entered] as const;
}

export function ChapterHead({
  number,
  label,
  title,
  children,
  id,
}: {
  number: string;
  label: string;
  title: string;
  children?: ReactNode;
  id: string;
}) {
  const [ref, entered] = useEntered<HTMLElement>(0.3);
  return (
    <header className="ob-chead" ref={ref} data-in={entered ? "true" : "false"}>
      <p className="ob-chead-mark">
        <span className="ob-chead-num">{number}</span>
        <span className="ob-chead-rule" aria-hidden="true" />
        <span className="ob-chead-label">{label}</span>
      </p>
      <h2 className="ob-chead-title" id={id}>
        <Resolve text={title} />
      </h2>
      {children ? <div className="ob-chead-body">{children}</div> : null}
    </header>
  );
}

export function Arrow() {
  return (
    <svg className="ob-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M3 8h9.5M8.5 3.5 13 8l-4.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function External() {
  return (
    <svg className="ob-arrow" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M5 11 11 5M6 4.5h5.5V10"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
