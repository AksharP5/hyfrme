import { useDeferredValue, useMemo, useState, type CSSProperties } from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  featured,
  featuredBySection,
  searchBlocks,
  totalBlocks,
  type Block,
  type Category,
} from "../shared/data";
import { useClipboard } from "./motion";

const PAGE = 24;

const shelfRank = new Map<string, number>();
for (const block of [...featured, ...Object.values(featuredBySection).flat()]) {
  if (!shelfRank.has(block.slug)) shelfRank.set(block.slug, shelfRank.size);
}

/** Featured blocks first, then the catalog order searchBlocks already returns. */
function shelfOrder(results: Block[]) {
  return results
    .map((block, index) => ({
      block,
      rank: shelfRank.get(block.slug) ?? featured.length * 4 + index,
    }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ block }) => block);
}

export const categoryTone: Record<Category, string> = {
  components: "#ff5ca8",
  primitives: "#3d7bff",
  shaders: "#3ee6a8",
  icons: "#ff7a1a",
};

const suggestions = ["glitch", "chart", "chat", "logo", "counter", "wipe"];

type Filter = Category | "all";

export function Shelf() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Filter>("all");
  const [limit, setLimit] = useState(PAGE);
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(
    () => shelfOrder(searchBlocks(deferredQuery, category)),
    [deferredQuery, category],
  );
  const visible = results.slice(0, limit);
  const remaining = results.length - visible.length;
  const { copied, copy } = useClipboard();

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "Everything", count: totalBlocks },
    ...categories.map((item) => ({ id: item.id, label: item.label, count: item.count })),
  ];

  const search = (value: string) => {
    setQuery(value);
    setLimit(PAGE);
  };

  const choose = (value: Filter) => {
    setCategory(value);
    setLimit(PAGE);
  };

  const reset = () => {
    setQuery("");
    setCategory("all");
    setLimit(PAGE);
  };

  const scope = category === "all" ? "blocks" : chips.find((chip) => chip.id === category)?.label.toLowerCase();

  return (
    <div className="pp-shelf-browser">
      <div className="pp-shelf-controls">
        <label className="pp-search">
          <span className="sr-only">Search the catalog</span>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="6.5" />
            <path d="m15.5 15.5 5 5" />
          </svg>
          <input
            type="search"
            value={query}
            placeholder={`Search ${totalBlocks} blocks`}
            onChange={(event) => search(event.target.value)}
            autoComplete="off"
            spellCheck={false}
          />
          {query ? (
            <button type="button" className="pp-search-clear" onClick={() => search("")}>
              Clear
            </button>
          ) : null}
        </label>
        <div className="pp-chips" role="group" aria-label="Filter by category">
          {chips.map((chip) => (
            <button
              key={chip.id}
              type="button"
              className="pp-chip"
              aria-pressed={category === chip.id}
              style={
                {
                  "--tone": chip.id === "all" ? "#ffe14d" : categoryTone[chip.id],
                } as CSSProperties
              }
              onClick={() => choose(chip.id)}
            >
              {chip.label}
              <span className="pp-chip-count">{chip.count}</span>
            </button>
          ))}
        </div>
        <p className="pp-suggest">
          <span>try</span>
          {suggestions.map((word) => (
            <button key={word} type="button" onClick={() => search(word)}>
              {word}
            </button>
          ))}
        </p>
      </div>

      <p className="pp-shelf-status" aria-live="polite">
        {results.length === 0
          ? "No matches"
          : `Showing ${visible.length} of ${results.length} ${scope}`}
        {deferredQuery.trim() ? ` for "${deferredQuery.trim()}"` : ""}
      </p>

      {results.length === 0 ? (
        <div className="pp-empty">
          <svg viewBox="0 0 120 120" aria-hidden="true" className="pp-empty-face">
            <path d="M60 8l13 16 20-4 3 20 18 10-10 17 8 19-20 5-4 20-20-5-14 16-13-16-20 4-4-20-18-9 10-18-8-19 20-5 4-20 20 6z" />
            <circle cx="46" cy="54" r="5" />
            <circle cx="74" cy="54" r="5" />
            <path d="M44 80c9-8 23-8 32 0" />
          </svg>
          <div>
            <h3>Nothing on this shelf.</h3>
            <p>
              No block matches <strong>"{deferredQuery.trim()}"</strong>
              {category === "all" ? "" : ` in ${scope}`}.
            </p>
            <p className="pp-empty-note">try "text", "shader", or "chart"</p>
            <button type="button" className="pp-btn pp-btn--white" onClick={reset}>
              Clear the search
            </button>
          </div>
        </div>
      ) : (
        <ul className="pp-grid">
          {visible.map((block, index) => (
            <ShelfCard
              key={block.slug}
              block={block}
              index={index}
              copied={copied === block.installCommand}
              onCopy={copy}
            />
          ))}
        </ul>
      )}

      {remaining > 0 ? (
        <div className="pp-more">
          <button
            type="button"
            className="pp-btn pp-btn--yellow pp-btn--big"
            onClick={() => setLimit((value) => value + PAGE)}
          >
            Load {Math.min(PAGE, remaining)} more
            <span className="pp-more-left">{remaining} left</span>
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ShelfCard({
  block,
  index,
  copied,
  onCopy,
}: {
  block: Block;
  index: number;
  copied: boolean;
  onCopy: (text: string) => Promise<boolean>;
}) {
  const [active, setActive] = useState(false);
  const isIcon = block.category === "icons";
  const style = {
    "--tone": categoryTone[block.category],
    "--i": String(index % PAGE),
    "--tilt": `${index % 3 === 0 ? -1.8 : index % 3 === 1 ? 1.4 : -0.8}deg`,
  } as CSSProperties;

  return (
    <li
      className="pp-card"
      style={style}
      onPointerEnter={() => setActive(true)}
      onPointerLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setActive(false);
      }}
    >
      <a className="pp-card-link" href={block.href}>
        <Preview
          className={`pp-card-media${isIcon ? " pp-card-media--icon" : ""}`}
          src={block.video}
          poster={block.poster}
          mode="active"
          active={active}
          fit={isIcon ? "contain" : "cover"}
        />
        <span className="pp-card-body">
          <span className="pp-card-title">{block.title}</span>
          <span className="pp-card-desc">{block.descriptor}</span>
        </span>
      </a>
      <div className="pp-card-foot">
        <span className="pp-card-tag">{block.categoryLabel}</span>
        <span className="pp-card-source">via {block.source.label}</span>
        <button
          type="button"
          className="pp-card-copy"
          data-copied={copied ? "true" : "false"}
          onClick={() => void onCopy(block.installCommand)}
          aria-label={`Copy install command for ${block.title}`}
          title={block.installCommand}
        >
          {copied ? "Copied" : "Copy add"}
        </button>
      </div>
    </li>
  );
}
