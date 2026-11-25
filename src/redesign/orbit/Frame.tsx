import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  categories,
  githubUrl,
  installAllCommand,
  noticesUrl,
  showcases,
  sources,
  totalBlocks,
} from "../shared/data";
import { Arrow, CopyCommand, External } from "./ui";
import { scrollToId } from "./util";

const navigation = [
  ...categories.map((category) => ({ label: category.label, href: category.href })),
  { label: "Showcases", href: "/showcases" },
];

export function Wordmark() {
  return (
    <span className="ob-wordmark">
      <span className="ob-wordmark-glyph" aria-hidden="true">
        <i />
      </span>
      hyfrme
    </span>
  );
}

export function Header({ compact }: { compact: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      setScrolled(window.scrollY > 24);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    if (!compact) setOpen(false);
  }, [compact]);

  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector<HTMLElement>("a")?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="ob-header" data-scrolled={scrolled ? "true" : "false"} data-open={open ? "true" : "false"}>
      <a className="ob-header-home" href="/" aria-label="Hyfrme home">
        <Wordmark />
      </a>
      {compact ? (
        <button
          ref={buttonRef}
          type="button"
          className="ob-menu-button"
          aria-expanded={open}
          aria-controls="ob-menu"
          onClick={() => setOpen((value) => !value)}
        >
          <span className="ob-menu-icon" aria-hidden="true">
            <i />
            <i />
          </span>
          {open ? "Close" : "Menu"}
        </button>
      ) : (
        <nav className="ob-nav" aria-label="Primary">
          {navigation.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
          <a href={githubUrl} className="ob-nav-gh">
            GitHub <External />
          </a>
          <a href="/components" className="ob-nav-cta">
            Open catalog
          </a>
        </nav>
      )}
      {compact ? (
        <div className="ob-menu" id="ob-menu" ref={menuRef} hidden={!open}>
          <nav aria-label="Primary">
            {navigation.map((item, index) => (
              <a key={item.href} href={item.href} style={{ transitionDelay: `${index * 40}ms` }}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.label}
              </a>
            ))}
            <a href={githubUrl}>
              <span>06</span>
              GitHub <External />
            </a>
          </nav>
          <CopyCommand command={installAllCommand} />
        </div>
      ) : null}
    </header>
  );
}

const chapters = [
  { id: "ob-orbit", label: "Orbit" },
  { id: "ob-browse", label: "Browse" },
  { id: "ob-customize", label: "Customize" },
  { id: "ob-install", label: "Install" },
  { id: "ob-verified", label: "Verified" },
  { id: "ob-films", label: "Showcases" },
  { id: "ob-explore", label: "Explore" },
  { id: "ob-credits", label: "Credits" },
];

export function Rail({ reduced }: { reduced: boolean }) {
  const [active, setActive] = useState(0);
  const fillRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = window.innerHeight * 0.45;
      let current = 0;
      chapters.forEach((chapter, index) => {
        const element = document.getElementById(chapter.id);
        if (element && element.getBoundingClientRect().top <= line) current = index;
      });
      setActive(current);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleY(${max > 0 ? window.scrollY / max : 0})`;
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <nav className="ob-rail" aria-label="Chapters">
      <span className="ob-rail-line" aria-hidden="true">
        <span ref={fillRef} />
      </span>
      <ol>
        {chapters.map((chapter, index) => (
          <li key={chapter.id}>
            <a
              href={`#${chapter.id}`}
              aria-current={active === index ? "step" : undefined}
              onClick={(event) => {
                event.preventDefault();
                if (index === 0) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
                else scrollToId(chapter.id, reduced);
              }}
            >
              <span className="ob-rail-label">
                <span>{String(index).padStart(2, "0")}</span>
                {chapter.label}
              </span>
              <span className="ob-rail-dot" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Credits() {
  const remocn = sources.find((source) => source.id === "remocn");
  const snapcn = sources.find((source) => source.id === "snapcn");
  const hyfrme = sources.find((source) => source.id === "hyfrme");
  const authors = [...new Set(showcases.map((showcase) => showcase.author.name))];

  const rows: { role: string; names: ReactNode }[] = [
    {
      role: "Ported from",
      names: (
        <>
          <a href={remocn?.repository}>Remocn</a>
          <small>
            {remocn?.count} blocks · MIT
          </small>
        </>
      ),
    },
    {
      role: "Ported from",
      names: (
        <>
          <a href={snapcn?.repository}>Snapcn</a>
          <small>
            {snapcn?.count} blocks · MIT, Paper where bundled
          </small>
        </>
      ),
    },
    {
      role: "Original",
      names: (
        <>
          Hyfrme
          <small>
            {hyfrme?.count} {hyfrme?.count === 1 ? "block" : "blocks"}
          </small>
        </>
      ),
    },
    {
      role: "Showcase films",
      names: (
        <>
          {authors.join(" & ")}
          <small>from the Remocn collections</small>
        </>
      ),
    },
    { role: "Verified by", names: <>Deterministic renders and SSIM</> },
    { role: "Pinned to", names: <>The exact upstream commit of every port</> },
    { role: "Made for", names: <>HyperFrames</> },
  ];

  return (
    <section id="ob-credits" className="ob-credits" aria-labelledby="ob-credits-title">
      <p className="ob-credits-kicker">Credits</p>
      <h2 className="ob-credits-title" id="ob-credits-title">
        Borrowed with care.
        <em> Credited in full.</em>
      </h2>
      <p className="ob-credits-lede">
        {totalBlocks} blocks, most of them ported from two open source libraries.
        Attribution and licenses are preserved in the source and install with every
        block.
      </p>
      <dl className="ob-credits-list">
        {rows.map((row, index) => (
          <div className="ob-credit-row" key={index}>
            <dt>{row.role}</dt>
            <dd>{row.names}</dd>
          </div>
        ))}
      </dl>
      <a className="ob-btn" href={noticesUrl}>
        Read the third-party notices <External />
      </a>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="ob-footer">
      <div className="ob-footer-top">
        <div className="ob-footer-cta">
          <p className="ob-footer-kicker">Install every block</p>
          <CopyCommand command={installAllCommand} />
          <a className="ob-footer-link" href="/components">
            Or pick one from the catalog <Arrow />
          </a>
        </div>
        <nav className="ob-footer-nav" aria-label="Footer">
          <div>
            <p>Catalog</p>
            {categories.map((category) => (
              <a key={category.id} href={category.href}>
                {category.label} <span>{category.count}</span>
              </a>
            ))}
          </div>
          <div>
            <p>Project</p>
            <a href="/showcases">Showcases</a>
            <a href={githubUrl}>GitHub</a>
            <a href={noticesUrl}>Third-party notices</a>
          </div>
        </nav>
      </div>
      <p className="ob-footer-mark" aria-hidden="true">
        hyfrme
      </p>
      <p className="ob-footer-base">
        <span>Copy-paste motion blocks for HyperFrames.</span>
        <span>The source you install is yours.</span>
      </p>
    </footer>
  );
}
