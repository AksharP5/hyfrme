import { useEffect, useId, useMemo, useState, type ReactNode, type RefObject } from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  githubUrl,
  searchBlocks,
  showcases,
  totalBlocks,
  type Block,
  type Category,
} from "../shared/data";
import type { BoardFrame, FrameId } from "./world";

export function Wordmark() {
  return (
    <a className="cv-wordmark" href="/" aria-label="Hyfrme home">
      <span className="cv-wordmark-glyph" aria-hidden="true">
        hf
      </span>
      hyfrme
    </a>
  );
}

const navLinks = [
  ...categories.map((category) => ({
    id: category.id,
    label: category.label,
    href: category.href,
    count: category.count,
  })),
  { id: "showcases", label: "Showcases", href: "/showcases", count: showcases.length },
];

const suggestions = ["text", "chart", "chat", "glitch", "logo", "gradient", "button", "arrow"].filter(
  (term) => searchBlocks(term).length > 0,
);

const filters: (Category | "all")[] = ["all", "components", "primitives", "shaders", "icons"];

type SearchProps = {
  query: string;
  onQuery: (value: string) => void;
  filter: Category | "all";
  onFilter: (value: Category | "all") => void;
  results: Block[];
  onChoose: (slug: string) => void;
  onFrameAll: () => void;
  inputRef: RefObject<HTMLInputElement | null>;
  open: boolean;
  onOpen: (open: boolean) => void;
  portrait: boolean;
};

function Search({
  query,
  onQuery,
  filter,
  onFilter,
  results,
  onChoose,
  onFrameAll,
  inputRef,
  open,
  onOpen,
  portrait,
}: SearchProps) {
  const listId = useId();
  const [active, setActive] = useState(0);
  const shown = results.slice(0, portrait ? 6 : 7);
  const searching = query.trim().length > 0 || filter !== "all";

  useEffect(() => setActive(0), [query, filter]);

  const choose = (slug: string | undefined) => {
    if (!slug) return;
    onChoose(slug);
    onOpen(false);
    inputRef.current?.blur();
  };

  return (
    <div className="cv-search" data-open={open || undefined}>
      <label className="cv-search-field">
        <span className="sr-only">Search the board</span>
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="7" cy="7" r="4.75" />
          <path d="m10.5 10.5 3 3" />
        </svg>
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
          placeholder={`Search ${totalBlocks} blocks`}
          value={query}
          onChange={(event) => {
            onQuery(event.target.value);
            onOpen(true);
          }}
          onFocus={() => onOpen(true)}
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (next && event.currentTarget.closest(".cv-search")?.contains(next)) return;
            window.setTimeout(() => onOpen(false), 120);
          }}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((value) => Math.min(shown.length - 1, value + 1));
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((value) => Math.max(0, value - 1));
            } else if (event.key === "Enter") {
              event.preventDefault();
              choose(shown[active]?.slug);
            } else if (event.key === "Escape") {
              event.stopPropagation();
              if (query) onQuery("");
              else {
                onOpen(false);
                event.currentTarget.blur();
              }
            }
          }}
        />
        {!portrait ? <kbd aria-hidden="true">/</kbd> : null}
      </label>

      {open ? (
        <div className="cv-search-panel" onMouseDown={(event) => event.preventDefault()}>
          <div className="cv-search-filters" role="group" aria-label="Filter by category">
            {filters.map((id) => (
              <button
                type="button"
                key={id}
                aria-pressed={filter === id}
                onClick={() => onFilter(id)}
              >
                {id === "all" ? "All" : categories.find((category) => category.id === id)?.label}
              </button>
            ))}
          </div>
          {searching ? (
            <>
              <p className="cv-search-count" aria-live="polite">
                {results.length
                  ? `${results.length} of ${totalBlocks} blocks match. Others are dimmed on the board.`
                  : "No blocks match. Try a shorter word."}
              </p>
              <ul className="cv-search-results" id={listId} role="listbox" aria-label="Matching blocks">
                {shown.map((block, position) => (
                  <li
                    key={block.slug}
                    id={`${listId}-${position}`}
                    role="option"
                    aria-selected={position === active}
                    onMouseEnter={() => setActive(position)}
                    onClick={() => choose(block.slug)}
                  >
                    <Preview
                      className="cv-result-thumb"
                      src={block.video}
                      poster={block.poster}
                      mode="active"
                      active={position === active}
                      fit={block.category === "icons" ? "contain" : "cover"}
                    />
                    <span className="cv-result-text">
                      <strong>{block.title}</strong>
                      <span>{block.descriptor}</span>
                    </span>
                    <span className="cv-result-cat">{block.categoryLabel}</span>
                  </li>
                ))}
              </ul>
              {results.length > 1 ? (
                <button
                  type="button"
                  className="cv-search-frame"
                  onClick={() => {
                    onFrameAll();
                    onOpen(false);
                  }}
                >
                  Frame all {results.length} matches on the board
                </button>
              ) : null}
            </>
          ) : (
            <div className="cv-search-suggest">
              <span>Try</span>
              {suggestions.map((term) => (
                <button type="button" key={term} onClick={() => onQuery(term)}>
                  {term}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

type ToolbarProps = Omit<SearchProps, "open" | "onOpen"> & {
  searchOpen: boolean;
  onSearchOpen: (open: boolean) => void;
};

export function Toolbar(props: ToolbarProps) {
  const { portrait, searchOpen, onSearchOpen } = props;
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [menuOpen]);

  return (
    <header className="cv-toolbar" data-search={searchOpen || undefined}>
      <Wordmark />
      {!portrait ? (
        <nav className="cv-nav" aria-label="Library">
          {navLinks.map((link) => (
            <a key={link.id} href={link.href}>
              {link.label}
              <span>{link.count}</span>
            </a>
          ))}
        </nav>
      ) : null}
      {!portrait || searchOpen ? (
        <Search {...props} open={searchOpen} onOpen={onSearchOpen} />
      ) : null}
      {!portrait ? (
        <a className="cv-github" href={githubUrl} target="_blank" rel="noreferrer">
          GitHub <span aria-hidden="true">↗</span>
        </a>
      ) : (
        <div className="cv-toolbar-mobile">
          <button
            type="button"
            className="cv-icon-button"
            aria-label={searchOpen ? "Close search" : "Search blocks"}
            aria-expanded={searchOpen}
            onClick={() => {
              setMenuOpen(false);
              onSearchOpen(!searchOpen);
              if (!searchOpen) window.setTimeout(() => props.inputRef.current?.focus(), 30);
            }}
          >
            {searchOpen ? (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <path d="m4 4 8 8M12 4l-8 8" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" aria-hidden="true">
                <circle cx="7" cy="7" r="4.75" />
                <path d="m10.5 10.5 3 3" />
              </svg>
            )}
          </button>
          <button
            type="button"
            className="cv-icon-button"
            aria-label="Menu"
            aria-expanded={menuOpen}
            onClick={() => {
              onSearchOpen(false);
              setMenuOpen((value) => !value);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M2.5 5h11M2.5 11h11" />
            </svg>
          </button>
          {menuOpen ? (
            <nav className="cv-menu" aria-label="Library">
              {navLinks.map((link) => (
                <a key={link.id} href={link.href}>
                  {link.label}
                  <span>{link.count}</span>
                </a>
              ))}
              <a href={githubUrl} target="_blank" rel="noreferrer">
                GitHub <span aria-hidden="true">↗</span>
              </a>
            </nav>
          ) : null}
        </div>
      )}
    </header>
  );
}

function FrameGlyph() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className="cv-frame-glyph">
      <path d="M3.5 1v10M8.5 1v10M1 3.5h10M1 8.5h10" />
    </svg>
  );
}

type FramesProps = {
  frames: BoardFrame[];
  active: FrameId;
  onFly: (id: FrameId) => void;
  touring: boolean;
  onTour: () => void;
  variant: "panel" | "chips";
};

const frameOrder: FrameId[] = ["home", "components", "primitives", "shaders", "icons", "showcases"];

export function FramesNav({ frames, active, onFly, touring, onTour, variant }: FramesProps) {
  const ordered = useMemo(
    () => frameOrder.map((id) => frames.find((frame) => frame.id === id)!).filter(Boolean),
    [frames],
  );
  if (variant === "chips") {
    return (
      <nav className="cv-chips" aria-label="Jump to a frame">
        {ordered.map((frame) => (
          <button
            type="button"
            key={frame.id}
            aria-current={frame.id === active ? "true" : undefined}
            onClick={() => onFly(frame.id)}
          >
            {frame.title}
            {frame.count ? <span>{frame.count}</span> : null}
          </button>
        ))}
      </nav>
    );
  }
  return (
    <nav className="cv-panel cv-frames" aria-label="Jump to a frame">
      <p className="cv-panel-title">
        Frames <span>{ordered.length}</span>
      </p>
      <ul>
        {ordered.map((frame) => (
          <li key={frame.id}>
            <button
              type="button"
              aria-current={frame.id === active ? "true" : undefined}
              onClick={() => onFly(frame.id)}
            >
              <FrameGlyph />
              <span className="cv-frames-name">{frame.title}</span>
              {frame.count ? <span className="cv-frames-count">{frame.count}</span> : null}
              <kbd>{frame.key}</kbd>
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="cv-frames-tour" onClick={onTour} aria-pressed={touring}>
        <span className="cv-frames-tour-icon" aria-hidden="true">
          {touring ? "■" : "▶"}
        </span>
        {touring ? "Stop the tour" : "Tour the board"}
      </button>
    </nav>
  );
}

type ZoomProps = {
  zoomRef: RefObject<HTMLOutputElement | null>;
  coordRef: RefObject<HTMLSpanElement | null>;
  onZoom: (factor: number) => void;
  onFit: () => void;
  onHome: () => void;
  compact: boolean;
};

export function ZoomBar({ zoomRef, coordRef, onZoom, onFit, onHome, compact }: ZoomProps) {
  return (
    <div className="cv-zoombar" role="toolbar" aria-label="Zoom">
      {!compact ? (
        <span className="cv-coords" ref={coordRef} aria-hidden="true">
          X 0 Y 0
        </span>
      ) : null}
      <button type="button" aria-label="Zoom out" onClick={() => onZoom(1 / 1.5)}>
        −
      </button>
      <output ref={zoomRef} aria-label="Zoom level">
        100%
      </output>
      <button type="button" aria-label="Zoom in" onClick={() => onZoom(1.5)}>
        +
      </button>
      <span className="cv-zoombar-sep" aria-hidden="true" />
      <button type="button" onClick={onFit} title="Fit the whole board (Shift+1)">
        Fit
      </button>
      <button type="button" onClick={onHome} title="Back to Home (0)">
        Home
      </button>
    </div>
  );
}

type StatusProps = {
  engaged: boolean;
  coarse: boolean;
  touring: string | null;
  onPage: () => void;
};

export function StatusBar({ engaged, coarse, touring, onPage }: StatusProps) {
  let content: ReactNode;
  if (touring) {
    content = (
      <>
        <span className="cv-status-dot" data-tone="orange" aria-hidden="true" />
        Touring · {touring}
      </>
    );
  } else if (coarse) {
    content = (
      <>
        <span className="cv-status-dot" aria-hidden="true" />
        Drag to pan · pinch to zoom
      </>
    );
  } else if (engaged) {
    content = (
      <>
        <span className="cv-status-dot" data-tone="blue" aria-hidden="true" />
        Board active · scroll pans · <kbd>Esc</kbd> releases
      </>
    );
  } else {
    content = (
      <>
        <span className="cv-status-dot" aria-hidden="true" />
        Scroll moves the page · click the board to pan
      </>
    );
  }
  return (
    <div className="cv-status">
      <p className="cv-status-text" aria-live="polite">
        {content}
      </p>
      <button type="button" className="cv-status-page" onClick={onPage}>
        Page <span aria-hidden="true">↓</span>
      </button>
    </div>
  );
}
