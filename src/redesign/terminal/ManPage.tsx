import { useState } from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  featured,
  githubUrl,
  noticesUrl,
  packageManagers,
  showcases,
  sources,
  totalBlocks,
} from "../shared/data";
import { FilmGrid } from "./Views";

type ManPageProps = {
  onCopy: (command: string) => void;
  onCommand: (line: string) => void;
  copied: string | null;
};

const examples = featured.slice(0, 8);
const ported = sources.filter((source) => source.id !== "hyfrme");
const original = sources.find((source) => source.id === "hyfrme");
const filmScores = showcases
  .map((film) => film.meanSsim)
  .filter((score): score is number => score !== null);

export function ManPage({ onCopy, onCommand, copied }: ManPageProps) {
  const [pm, setPm] = useState<(typeof packageManagers)[number]["id"]>("npm");
  const [hover, setHover] = useState<string | null>(null);
  const manager = packageManagers.find((entry) => entry.id === pm) ?? packageManagers[0];
  const synopsis = [manager.command("add <slug>"), manager.command("add --all")];

  return (
    <article className="tm-man" id="tm-man" aria-labelledby="tm-man-name">
      <header className="tm-man-head" aria-hidden="true">
        <span>HYFRME(1)</span>
        <span>Hyfrme Manual</span>
        <span>HYFRME(1)</span>
      </header>

      <section className="tm-man-sec">
        <h2>NAME</h2>
        <div>
          <p id="tm-man-name" className="tm-man-name">
            <b>hyfrme</b> - motion blocks for HyperFrames that install as source
            you own
          </p>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>SYNOPSIS</h2>
        <div>
          <div className="tm-pms tm-man-pms" role="radiogroup" aria-label="Package manager">
            {packageManagers.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={entry.id === pm}
                onClick={() => setPm(entry.id)}
              >
                {entry.id}
              </button>
            ))}
          </div>
          {synopsis.map((command) => (
            <div key={command} className="tm-install-cmd tm-man-cmd">
              <code>
                <span className="tm-dollar" aria-hidden="true">$</span> {command}
              </code>
              {command.includes("<slug>") ? null : (
                <button
                  type="button"
                  className="tm-copy"
                  onClick={() => onCopy(command)}
                  aria-label={`Copy ${command}`}
                  data-copied={copied === command}
                >
                  {copied === command ? "copied" : "copy"}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>DESCRIPTION</h2>
        <div>
          <p>
            <b>Hyfrme</b> is a copy-paste catalog for HyperFrames, the HTML-based
            video framework. It holds {totalBlocks} motion blocks: text effects,
            charts, transitions, product UI, shaders, and animated icons.
          </p>
          <p>
            Each block is a standalone HTML composition. Preview it on this site,
            change its supported variables in the browser, then install it with
            the CLI. The source lands in your project and belongs to you. There
            is no Hyfrme package to keep in your dependencies.
          </p>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>CATEGORIES</h2>
        <div className="tm-man-cats">
          {categories.map((category) => (
            <a
              key={category.id}
              href={category.href}
              className="tm-man-cat"
              onPointerEnter={() => setHover(`cat-${category.id}`)}
              onPointerLeave={() => setHover(null)}
              onFocus={() => setHover(`cat-${category.id}`)}
              onBlur={() => setHover(null)}
            >
              <Preview
                src={`/previews/${category.cover}/hyperframes.mp4`}
                poster={`/previews/${category.cover}/thumbnail.webp`}
                mode="active"
                active={hover === `cat-${category.id}`}
                className="tm-man-cat-media"
                alt=""
              />
              <span className="tm-man-cat-body">
                <b>{category.id}</b>
                <span className="tm-num">{category.count}</span>
                <span className="tm-man-cat-blurb">{category.blurb}</span>
              </span>
            </a>
          ))}
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>EXAMPLES</h2>
        <div>
          <p className="tm-dim">
            <span className="tm-hover-hint">Hover to play. </span>
            Each one opens its block page.
          </p>
          <div className="tm-man-examples">
            {examples.map((block) => (
              <a
                key={block.slug}
                href={block.href}
                className="tm-man-example"
                onPointerEnter={() => setHover(block.slug)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(block.slug)}
                onBlur={() => setHover(null)}
              >
                <Preview
                  src={block.video}
                  poster={block.poster}
                  mode="active"
                  active={hover === block.slug}
                  className="tm-man-example-media"
                  alt={`${block.title} preview`}
                />
                <span className="tm-man-example-meta">
                  <b>{block.title}</b>
                  <span className="tm-dim">
                    {block.slug} · {block.source.id}
                  </span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>HOW IT WORKS</h2>
        <div>
          <ol className="tm-man-steps">
            <li>
              <b>Browse.</b> Filter {totalBlocks} live previews by category,
              section, or search, here or in the catalog.
            </li>
            <li>
              <b>Customize.</b> Open a block and change its supported variables in
              the browser until the render looks right.
            </li>
            <li>
              <b>Install and own.</b> Run <code>npx hyfrme@latest add &lt;slug&gt;</code>{" "}
              in your HyperFrames project. The composition and its assets are now
              your files.
            </li>
          </ol>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>PARITY</h2>
        <div>
          <p>
            A port is done when it matches its source, measured frame by frame.
            Hyfrme renders the upstream fixture at a pinned commit, renders the
            HyperFrames block with the same dimensions, fps, duration, and inputs,
            and compares the two with SSIM. Visual inspection alone never counts.
          </p>
          <p>
            Each block's parity manifest records its score, frame count, and
            upstream commit. The {showcases.length} showcase films score between{" "}
            <b className="tm-num">{Math.min(...filmScores).toFixed(4)}</b> and{" "}
            <b className="tm-num">{Math.max(...filmScores).toFixed(4)}</b> mean SSIM.
          </p>
          <p>
            <button type="button" className="tm-btn" onClick={() => onCommand("parity")}>
              run parity in the shell <span aria-hidden="true">↑</span>
            </button>
          </p>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>SOURCES</h2>
        <div>
          <p>
            {ported.reduce((sum, source) => sum + source.count, 0)} of {totalBlocks}{" "}
            blocks are ports:{" "}
            {ported.map((source, index) => (
              <span key={source.id}>
                {index ? " and " : ""}
                <b className="tm-num">{source.count}</b> from{" "}
                <a href={source.repository}>{source.label}</a>
              </span>
            ))}
            .{" "}
            {original ? (
              <>
                {original.count} is an original Hyfrme block.
              </>
            ) : null}{" "}
            Attribution and license files stay with every port and install
            alongside it.
          </p>
          <p>
            <a href={noticesUrl}>THIRD_PARTY_NOTICES.md</a> lists every upstream
            commit and license.
          </p>
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>SHOWCASES</h2>
        <div>
          <p className="tm-dim">
            {showcases.length} films composed from the blocks.
            <span className="tm-hover-hint"> Hover to play.</span>
          </p>
          <FilmGrid />
        </div>
      </section>

      <section className="tm-man-sec">
        <h2>SEE ALSO</h2>
        <div>
          <p className="tm-man-see">
            {categories.map((category) => (
              <a key={category.id} href={category.href}>
                {category.id}(7)
              </a>
            ))}
            <a href="/showcases">showcases(7)</a>
            <a href={githubUrl}>github(1)</a>
            <a href={noticesUrl}>notices(7)</a>
          </p>
        </div>
      </section>

      <footer className="tm-man-foot">
        <span>hyfrme</span>
        <span>MIT License</span>
        <span>HYFRME(1)</span>
      </footer>
    </article>
  );
}
