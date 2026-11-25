import { useEffect, useState } from "react";
import { directionHref, directions, type Direction } from "./directions";

export function Switcher({ current }: { current: Direction }) {
  const [collapsed, setCollapsed] = useState(
    () => window.sessionStorage.getItem("hfr-switch-collapsed") === "true",
  );

  useEffect(() => {
    window.sessionStorage.setItem("hfr-switch-collapsed", String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.altKey || event.metaKey || event.ctrlKey) return;
      const index = Number(event.key) - 1;
      const target = directions[index];
      if (!target) return;
      event.preventDefault();
      window.location.href = directionHref(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <nav
      className="hfr-switch"
      aria-label="Redesign directions"
      data-collapsed={collapsed}
    >
      <a href="/redesign/" title="All five directions">
        ◳ <span className="hfr-switch-name">All</span>
      </a>
      <span className="hfr-switch-list">
        <span className="hfr-switch-divider" aria-hidden="true" />
        {directions.map((direction) => (
          <a
            key={direction.id}
            href={directionHref(direction)}
            aria-current={direction.id === current.id ? "page" : undefined}
            title={`${direction.name} (Alt+${direction.number})`}
          >
            <span className="hfr-switch-number">{direction.number}</span>
            <span className="hfr-switch-name">{direction.name}</span>
          </a>
        ))}
      </span>
      <button
        type="button"
        onClick={() => setCollapsed((value) => !value)}
        aria-label={collapsed ? "Show direction list" : "Hide direction list"}
        aria-expanded={!collapsed}
      >
        {collapsed ? `${current.number}/5 ›` : "‹"}
      </button>
    </nav>
  );
}
