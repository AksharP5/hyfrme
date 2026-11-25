import { useEffect, useState, type CSSProperties } from "react";
import { directionHref, directions } from "./directions";
import "./picker.css";

function Shot({ id, palette }: { id: string; palette: string[] }) {
  const [failed, setFailed] = useState(false);
  return (
    <span
      className="picker-shot"
      style={{
        background: `linear-gradient(135deg, ${palette[0]} 0 55%, ${palette[2]} 55% 75%, ${palette[3]} 75%)`,
      }}
    >
      {failed ? null : (
        <img
          src={`/redesign/shots/${id}.webp`}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
        />
      )}
    </span>
  );
}

export function Picker() {
  useEffect(() => {
    document.title = "Hyfrme redesign — five directions";
    document.documentElement.style.background = "#0b0b0c";
    document.documentElement.style.colorScheme = "dark";
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.target instanceof HTMLInputElement) return;
      const target = directions[Number(event.key) - 1];
      if (target) window.location.href = directionHref(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="picker">
      <header className="picker-header">
        <a className="picker-brand" href="/">
          hyfrme <span>/ redesign</span>
        </a>
        <span className="picker-hint">
          Press <kbd>1</kbd>–<kbd>5</kbd> to open a direction
        </span>
      </header>

      <section className="picker-intro">
        <h1>
          Five directions.
          <br />
          <em>Pick the one that feels like Hyfrme.</em>
        </h1>
        <p>
          Each prototype is a complete homepage built on the live catalog: real
          block names, real previews, working search, and the actual install
          command. They share nothing visually on purpose.
        </p>
      </section>

      <ol className="picker-list">
        {directions.map((direction) => (
          <li key={direction.id}>
            <a
              className="picker-card"
              href={directionHref(direction)}
              style={
                {
                  "--accent": direction.palette[2],
                  "--accent-2": direction.palette[3],
                } as CSSProperties
              }
            >
              <span className="picker-number">0{direction.number}</span>
              <span className="picker-copy">
                <strong>{direction.name}</strong>
                <span className="picker-concept">{direction.concept}</span>
                <span className="picker-detail">{direction.detail}</span>
                <span className="picker-palette" aria-hidden="true">
                  {direction.palette.map((color) => (
                    <i key={color} style={{ background: color }} />
                  ))}
                </span>
              </span>
              <Shot id={direction.id} palette={direction.palette} />
              <span className="picker-open" aria-hidden="true">
                Open <b>→</b>
              </span>
            </a>
          </li>
        ))}
      </ol>

      <footer className="picker-footer">
        <p>
          Prototypes live at <code>/redesign/?v=…</code> and are excluded from
          search indexing. The production site is unchanged until a direction
          is chosen.
        </p>
        <a href="/">Current site ↗</a>
      </footer>
    </main>
  );
}
