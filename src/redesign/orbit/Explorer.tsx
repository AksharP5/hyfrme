import {
  memo,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  formatDuration,
  searchBlocks,
  totalBlocks,
  type Block,
  type Category,
} from "../shared/data";
import { Arrow, ChapterHead } from "./ui";

const PAGE = 24;
const suggestions = ["shader", "chart", "chat", "glitch", "typing", "rocket"];

const ExploreCard = memo(function ExploreCard({
  block,
  index,
  tilt,
}: {
  block: Block;
  index: number;
  tilt: boolean;
}) {
  const [active, setActive] = useState(false);
  const ref = useRef<HTMLAnchorElement>(null);
  const frame = useRef(0);

  const onMove = (event: ReactPointerEvent<HTMLAnchorElement>) => {
    if (!tilt || event.pointerType !== "mouse") return;
    const element = ref.current;
    if (!element) return;
    const { clientX, clientY } = event;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const rect = element.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width;
      const y = (clientY - rect.top) / rect.height;
      element.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(2)}deg`);
      element.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(2)}deg`);
      element.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
      element.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
    });
  };
  const onLeave = () => {
    setActive(false);
    cancelAnimationFrame(frame.current);
    const element = ref.current;
    if (!element) return;
    element.style.setProperty("--rx", "0deg");
    element.style.setProperty("--ry", "0deg");
  };

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return (
    <li className="ob-xitem" style={{ "--i": Math.min(index % PAGE, 12) } as CSSProperties}>
      <a
        ref={ref}
        className="ob-xcard"
        href={block.href}
        onPointerEnter={() => setActive(true)}
        onPointerMove={onMove}
        onPointerLeave={onLeave}
        onFocus={() => setActive(true)}
        onBlur={() => setActive(false)}
        data-active={active ? "true" : "false"}
      >
        <span className="ob-xcard-media">
          <Preview
            className="ob-xcard-preview"
            src={block.video}
            poster={block.poster}
            mode="active"
            active={active}
            fit={block.category === "icons" ? "contain" : "cover"}
          />
          <span className="ob-xcard-glare" aria-hidden="true" />
          <span className="ob-xcard-cat" aria-hidden="true">
            {block.categoryLabel}
          </span>
        </span>
        <span className="ob-xcard-meta">
          <b>{block.title}</b>
          <span>
            {block.source.label} · {formatDuration(block.duration)}
          </span>
        </span>
      </a>
    </li>
  );
});

export function Explorer({ reduced, compact }: { reduced: boolean; compact: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const inputRef = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(() => searchBlocks(deferredQuery, category), [deferredQuery, category]);
  const visible = results.slice(0, limit);

  useEffect(() => setLimit(PAGE), [deferredQuery, category]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable='true']")) return;
      event.preventDefault();
      inputRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const filters: { id: Category | "all"; label: string; count: number }[] = [
    { id: "all", label: "All", count: totalBlocks },
    ...categories.map((entry) => ({ id: entry.id, label: entry.label, count: entry.count })),
  ];
  const catalogHref = `/components${category === "all" ? "" : `?category=${category}`}`;

  return (
    <section id="ob-explore" className="ob-chapter ob-explore" aria-labelledby="ob-explore-title">
      <ChapterHead
        id="ob-explore-title"
        number="06"
        label="Explore"
        title={`Search all *${totalBlocks}.*`}
      >
        <p>Type a word, pick a category, hover to play. Every card opens the block page.</p>
      </ChapterHead>

      <div className="ob-xbar">
        <label className="ob-search">
          <span className="sr-only">Search blocks</span>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d="m13.2 13.2 3.8 3.8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            value={query}
            placeholder="Search blocks, like shader, chart, or glitch"
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button type="button" className="ob-search-clear" onClick={() => setQuery("")}>
              Clear
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </label>
        <div className="ob-filters" role="group" aria-label="Filter by category">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              aria-pressed={category === filter.id}
              onClick={() => setCategory(filter.id)}
            >
              {filter.label}
              <span>{filter.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="ob-xstatus">
        <p aria-live="polite">
          {results.length === 0
            ? "No blocks match."
            : `Showing ${visible.length} of ${results.length} ${results.length === 1 ? "block" : "blocks"}`}
          {deferredQuery.trim() ? ` for "${deferredQuery.trim()}"` : ""}
        </p>
        <div className="ob-xsuggest" aria-label="Try a search">
          {suggestions.map((word) => (
            <button key={word} type="button" onClick={() => setQuery(word)}>
              {word}
            </button>
          ))}
        </div>
      </div>

      {results.length ? (
        <ul className="ob-xgrid" key={`${category}:${deferredQuery}`}>
          {visible.map((block, index) => (
            <ExploreCard key={block.slug} block={block} index={index} tilt={!reduced && !compact} />
          ))}
        </ul>
      ) : (
        <div className="ob-xempty">
          <p>
            Nothing in orbit matches "{deferredQuery.trim()}"
            {category !== "all" ? ` in ${categories.find((entry) => entry.id === category)?.label}` : ""}.
          </p>
          <button
            type="button"
            className="ob-btn"
            onClick={() => {
              setQuery("");
              setCategory("all");
            }}
          >
            Reset the search
          </button>
        </div>
      )}

      <div className="ob-xmore">
        {results.length > limit ? (
          <button type="button" className="ob-btn ob-btn-solid" onClick={() => setLimit((value) => value + PAGE)}>
            Show {Math.min(PAGE, results.length - limit)} more
          </button>
        ) : null}
        <a className="ob-btn" href={catalogHref}>
          Open the full catalog <Arrow />
        </a>
      </div>
    </section>
  );
}
