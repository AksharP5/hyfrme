import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  searchBlocks,
  timecode,
  totalBlocks,
  type Block,
  type Category,
} from "../shared/data";
import { ColorBars, CopyButton, Lamp, channelNumber } from "./parts";

const PAGE = 12;
const suggestions = ["glitch", "chart", "chat", "shader", "logo", "3d"];

function channelLabel(category: Category) {
  return `CH${channelNumber[category]}`;
}

export function Rundown({ onAir }: { onAir: string }) {
  const [query, setQuery] = useState("");
  const [channel, setChannel] = useState<Category | "all">("all");
  const [limit, setLimit] = useState(PAGE);
  const [cue, setCue] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const hoverTimer = useRef(0);

  const results = useMemo(() => searchBlocks(query, channel), [query, channel]);
  const shown = results.slice(0, limit);
  const cueBlock: Block | undefined =
    results.find((block) => block.slug === cue) ?? results[0];
  const cueIndex = cueBlock ? results.indexOf(cueBlock) : -1;

  useEffect(() => setLimit(PAGE), [query, channel]);
  useEffect(() => () => window.clearTimeout(hoverTimer.current), []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey)
        return;
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest("input, textarea, select, [contenteditable='true']"))
        return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hover = (slug: string) => {
    window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => setCue(slug), 90);
  };

  const channelHref =
    channel === "all" ? "/components" : `/components?category=${channel}`;
  const activeChannel = categories.find((item) => item.id === channel);

  return (
    <section className="br-section br-rundown" id="rundown" aria-labelledby="br-rundown-title">
      <header className="br-sechead">
        <p className="br-eyebrow">
          <span className="br-eyebrow-num">02</span> Rundown
        </p>
        <h2 id="br-rundown-title" className="br-h2">
          The whole catalog, <span>cued up.</span>
        </h2>
        <p className="br-secnote">
          Search {totalBlocks} blocks by name, tag, or source. Hover a segment to
          check it on the confidence monitor, then open it to customize.
        </p>
      </header>

      <div className="br-rd-controls">
        <label className="br-search">
          <span className="br-search-key">Find</span>
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="glitch, chart, chat, shader…"
            aria-label="Search blocks"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd aria-hidden="true">/</kbd>
        </label>
        <div className="br-channels" role="group" aria-label="Filter by channel">
          <button
            type="button"
            aria-pressed={channel === "all"}
            onClick={() => setChannel("all")}
          >
            <span className="br-ch-num">All</span>
            <span className="br-ch-name">Channels</span>
            <span className="br-ch-count">{totalBlocks}</span>
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={channel === item.id}
              onClick={() => setChannel(item.id)}
            >
              <span className="br-ch-num">{channelLabel(item.id)}</span>
              <span className="br-ch-name">{item.label}</span>
              <span className="br-ch-count">{item.count}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="br-rd-body">
        <div className="br-sheet">
          <p className="br-sheet-status" aria-live="polite">
            <span>
              {results.length} {results.length === 1 ? "segment" : "segments"}
              {query ? ` for "${query.trim()}"` : ""}
              {activeChannel ? ` on ${channelLabel(activeChannel.id)} ${activeChannel.label}` : ""}
            </span>
            <a href={channelHref}>
              Open {activeChannel ? activeChannel.label.toLowerCase() : "catalog"}
              <span aria-hidden="true"> →</span>
            </a>
          </p>
          {results.length ? (
            <>
              <div className="br-sheet-head" aria-hidden="true">
                <span>Seg</span>
                <span />
                <span>Block</span>
                <span>Channel</span>
                <span>Source</span>
                <span>Dur</span>
                <span>Status</span>
                <span />
              </div>
              <ol className="br-sheet-rows">
                {shown.map((block, index) => {
                  const isAir = block.slug === onAir;
                  const isCue = block.slug === cueBlock?.slug;
                  const status = isAir ? "On air" : isCue ? "Cue" : "Ready";
                  return (
                    <li
                      key={block.slug}
                      className="br-row"
                      data-cue={isCue ? "true" : "false"}
                      data-air={isAir ? "true" : "false"}
                      onPointerEnter={() => hover(block.slug)}
                      style={{ "--row": index % PAGE } as CSSProperties}
                    >
                      <span className="br-row-seg">
                        {String(index + 1).padStart(3, "0")}
                      </span>
                      <span className="br-row-thumb" aria-hidden="true">
                        <img src={block.poster} alt="" loading="lazy" decoding="async" />
                      </span>
                      <span className="br-row-block">
                        <a
                          className="br-row-link"
                          href={block.href}
                          onFocus={() => setCue(block.slug)}
                        >
                          {block.title}
                        </a>
                        <span className="br-row-desc">{block.descriptor}</span>
                      </span>
                      <span className="br-row-ch">
                        <span className="br-row-chnum">{channelLabel(block.category)}</span>
                        {block.categoryLabel}
                      </span>
                      <span className="br-row-src">{block.source.label}</span>
                      <span className="br-row-dur">{timecode(block.duration)}</span>
                      <span className="br-row-status">
                        <Lamp state={isAir ? "pgm" : isCue ? "pvw" : "off"} />
                        {status}
                      </span>
                      <CopyButton
                        value={block.installCommand}
                        label={`Copy install command for ${block.title}`}
                        className="br-row-copy"
                      />
                    </li>
                  );
                })}
              </ol>
              {results.length > shown.length ? (
                <button
                  type="button"
                  className="br-more"
                  onClick={() => setLimit((value) => value + PAGE * 2)}
                >
                  Load the next {Math.min(PAGE * 2, results.length - shown.length)}
                  <span className="br-more-left">
                    {results.length - shown.length} left in this rundown
                  </span>
                </button>
              ) : null}
            </>
          ) : (
            <div className="br-nosignal">
              <ColorBars className="br-nosignal-bars" />
              <div className="br-nosignal-copy">
                <p className="br-nosignal-title">No signal</p>
                <p>
                  Nothing matches "{query.trim()}"
                  {activeChannel ? ` on ${activeChannel.label}` : ""}. Try one of these
                  across all channels:
                </p>
                <p className="br-nosignal-tries">
                  {suggestions.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => {
                        setQuery(word);
                        setChannel("all");
                      }}
                    >
                      {word}
                    </button>
                  ))}
                </p>
              </div>
            </div>
          )}
        </div>

        <aside className="br-conf" aria-label="Confidence monitor">
          {cueBlock ? (
            <div className="br-conf-inner">
              <div className="br-mon br-conf-mon" data-tally="pvw">
                <div className="br-screen">
                  <Preview
                    key={cueBlock.slug}
                    src={cueBlock.video}
                    poster={cueBlock.poster}
                    fit={cueBlock.category === "icons" ? "contain" : "cover"}
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: cueBlock.category === "icons" ? "#fff" : "#000",
                    }}
                  />
                  <span className="br-safe" aria-hidden="true" />
                </div>
                <span className="br-mon-tag">
                  <Lamp state="pvw" />
                  Confidence
                </span>
                <span className="br-mon-src" aria-hidden="true">
                  Seg {String(cueIndex + 1).padStart(3, "0")}
                </span>
              </div>
              <div className="br-conf-info">
                <p className="br-conf-meta">
                  {channelLabel(cueBlock.category)} {cueBlock.categoryLabel} ·{" "}
                  {cueBlock.source.label} · {timecode(cueBlock.duration)} ·{" "}
                  {cueBlock.width}×{cueBlock.height}
                </p>
                <h3 className="br-conf-title">
                  <a href={cueBlock.href}>{cueBlock.title}</a>
                </h3>
                <p className="br-conf-desc">{cueBlock.description}</p>
                <div className="br-cmd br-cmd--small">
                  <span className="br-cmd-prompt" aria-hidden="true">
                    $
                  </span>
                  <code>{cueBlock.installCommand}</code>
                  <CopyButton value={cueBlock.installCommand} label="Copy install command" />
                </div>
                <a className="br-btn" href={cueBlock.href}>
                  Customize {cueBlock.title}
                  <span aria-hidden="true"> →</span>
                </a>
              </div>
            </div>
          ) : (
            <div className="br-conf-empty">
              <ColorBars className="br-conf-bars" />
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
