import { categories, githubUrl } from "../shared/data";
import { Clock, ColorBars, Timecode } from "./parts";

export function Masthead() {
  return (
    <header className="br-mast">
      <a className="br-mark" href="/" aria-label="Hyfrme home">
        <span className="br-mark-word">hyfrme</span>
        <ColorBars className="br-mark-bars" />
      </a>
      <nav className="br-nav" aria-label="Primary">
        <ul>
          {categories.map((category) => (
            <li key={category.id}>
              <a href={category.href}>
                {category.label}
                <span className="br-nav-count">{category.count}</span>
              </a>
            </li>
          ))}
          <li>
            <a href="/showcases">Showcases</a>
          </li>
          <li>
            <a href={githubUrl} target="_blank" rel="noreferrer">
              GitHub<span aria-hidden="true"> ↗</span>
            </a>
          </li>
        </ul>
      </nav>
      <div className="br-status" aria-hidden="true">
        <span className="br-rec">
          <span className="br-rec-dot" />
          Rec
        </span>
        <span className="br-status-cell">
          <span className="br-status-key">TC</span>
          <Timecode className="br-status-val" />
        </span>
        <span className="br-status-cell br-status-clock">
          <span className="br-status-key">Local</span>
          <Clock className="br-status-val" />
        </span>
      </div>
    </header>
  );
}
