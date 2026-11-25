import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type Ref,
} from "react";
import type { Block } from "../shared/data";

type BlockListProps = {
  items: Block[];
  cursor: number;
  query: string;
  rowHeight: number;
  label: string;
  scrollerRef: Ref<HTMLDivElement>;
  onRowClick: (index: number, alreadySelected: boolean) => void;
  onClearQuery: () => void;
};

const overscan = 8;

export function highlight(text: string, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return text;
  const at = text.toLowerCase().indexOf(needle);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark>{text.slice(at, at + needle.length)}</mark>
      {text.slice(at + needle.length)}
    </>
  );
}

export function BlockList({
  items,
  cursor,
  query,
  rowHeight,
  label,
  scrollerRef,
  onRowClick,
  onClearQuery,
}: BlockListProps) {
  const local = useRef<HTMLDivElement | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [height, setHeight] = useState(480);
  const frame = useRef(0);

  const attach = (element: HTMLDivElement | null) => {
    local.current = element;
    if (typeof scrollerRef === "function") scrollerRef(element);
    else if (scrollerRef) scrollerRef.current = element;
  };

  useEffect(() => {
    const element = local.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setHeight(element.clientHeight));
    observer.observe(element);
    setHeight(element.clientHeight);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame.current);
    };
  }, []);

  useLayoutEffect(() => {
    const element = local.current;
    if (!element) return;
    const top = cursor * rowHeight;
    const bottom = top + rowHeight;
    const pad = rowHeight * 2;
    if (top - pad < element.scrollTop) {
      element.scrollTop = Math.max(0, top - pad);
    } else if (bottom + pad > element.scrollTop + element.clientHeight) {
      element.scrollTop = bottom + pad - element.clientHeight;
    }
    setScrollTop(element.scrollTop);
  }, [cursor, rowHeight, items]);

  const onScroll = () => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      if (local.current) setScrollTop(local.current.scrollTop);
    });
  };

  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(
    items.length,
    Math.ceil((scrollTop + height) / rowHeight) + overscan,
  );
  const selected = items[cursor];
  const width = String(items.length).length;

  const click = (index: number) => (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    onRowClick(index, index === cursor);
  };

  return (
    <div className="tm-list">
      <div className="tm-list-head" aria-hidden="true">
        <span className="tm-c-idx">#</span>
        <span className="tm-c-slug">slug</span>
        <span className="tm-c-sec">section</span>
        <span className="tm-c-src">source</span>
        <span className="tm-c-dur">length</span>
      </div>
      <div
        ref={attach}
        className="tm-scroller"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={selected ? `tm-opt-${selected.slug}` : undefined}
        onScroll={onScroll}
        data-pane-focus="list"
      >
        {items.length === 0 ? (
          <div className="tm-empty">
            <p>
              <span className="tm-err">0 matches</span> for "{query}".
            </p>
            <p className="tm-dim">
              Try a shorter word, a source like <b>snapcn</b>, or a tag like{" "}
              <b>glitch</b>.
            </p>
            <button type="button" className="tm-btn" onClick={onClearQuery}>
              clear filter
            </button>
          </div>
        ) : (
          <div
            className="tm-spacer"
            style={{ height: items.length * rowHeight }}
          >
            <div
              className="tm-cursorbar"
              aria-hidden="true"
              style={{ transform: `translateY(${cursor * rowHeight}px)`, height: rowHeight }}
            />
            {items.slice(start, end).map((block, offset) => {
              const index = start + offset;
              const active = index === cursor;
              return (
                <a
                  key={block.slug}
                  id={`tm-opt-${block.slug}`}
                  role="option"
                  aria-selected={active}
                  href={block.href}
                  tabIndex={-1}
                  className="tm-row"
                  data-active={active}
                  data-source={block.source.id}
                  style={
                    {
                      transform: `translateY(${index * rowHeight}px)`,
                      height: rowHeight,
                    } as CSSProperties
                  }
                  onClick={click(index)}
                >
                  <span className="tm-c-idx">
                    {String(index + 1).padStart(width, "0")}
                  </span>
                  <span className="tm-c-slug">{highlight(block.slug, query)}</span>
                  <span className="tm-c-sec">
                    {(block.group ?? block.section ?? block.categoryLabel).toLowerCase()}
                  </span>
                  <span className="tm-c-src">{block.source.id}</span>
                  <span className="tm-c-dur">
                    <i
                      style={{ "--w": Math.min(1, block.duration / 10) } as CSSProperties}
                    />
                    {block.duration.toFixed(1)}s
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
