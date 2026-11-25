import {
  Children,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { Preview } from "../shared/Preview";
import {
  categories,
  installAllCommand,
  noticesUrl,
  packageManagers,
  showcases,
  sources,
  totalBlocks,
  type Block,
} from "../shared/data";
import {
  commands,
  repoPath,
  shortCommit,
  subscribeScan,
  type Details,
  type ScanState,
} from "./model";

function Out({ children }: { children: ReactNode }) {
  let index = 0;
  return (
    <div className="tm-out">
      {Children.map(children, (child) =>
        child == null || child === false ? null : (
          <div className="tm-ln" style={{ "--i": index++ } as CSSProperties}>
            {child}
          </div>
        ),
      )}
    </div>
  );
}

function Rule({ children }: { children: ReactNode }) {
  return (
    <h3 className="tm-rule">
      <span>{children}</span>
    </h3>
  );
}

export function Bar({
  value,
  max,
  cells = 32,
  tone,
}: {
  value: number;
  max: number;
  cells?: number;
  tone?: string;
}) {
  const width = Math.max(value > 0 ? 0.5 : 0, (value / max) * cells);
  return (
    <span
      className="tm-bar"
      data-tone={tone}
      style={
        {
          "--n": width.toFixed(2),
          "--steps": Math.max(1, Math.ceil(width)),
        } as CSSProperties
      }
      aria-hidden="true"
    />
  );
}

const maxCategory = Math.max(...categories.map((category) => category.count));

export function AboutView() {
  return (
    <Out>
      <Rule>about</Rule>
      <p className="tm-lead">
        Hyfrme is a copy-paste catalog of motion blocks for HyperFrames.
      </p>
      <p>
        Every block is a standalone HTML composition. Preview it here, open it
        to change its supported variables in the browser, then install the
        source into your project. The files are yours to edit. Hyfrme never
        becomes a runtime dependency.
      </p>
      <Rule>how it works</Rule>
      <ol className="tm-steps">
        <li>
          <b>01 browse</b>
          <span>
            Move through {totalBlocks} live previews by category, section, or
            search.
          </span>
        </li>
        <li>
          <b>02 customize</b>
          <span>
            Open a block and change its supported variables in the browser.
          </span>
        </li>
        <li>
          <b>03 install and own</b>
          <span>
            <code>npx hyfrme@latest add &lt;slug&gt;</code> puts the source in
            your project. Edit it like code you wrote.
          </span>
        </li>
      </ol>
      <Rule>catalog</Rule>
      <div className="tm-chart">
        {categories.map((category) => (
          <a key={category.id} href={category.href} className="tm-chart-row">
            <span className="tm-chart-label">{category.id}</span>
            <Bar value={category.count} max={maxCategory} />
            <b className="tm-num">{category.count}</b>
          </a>
        ))}
        <div className="tm-chart-row tm-chart-total">
          <span className="tm-chart-label">total</span>
          <span />
          <b className="tm-num">{totalBlocks}</b>
        </div>
      </div>
      <p className="tm-dim">
        Ported from{" "}
        {sources
          .filter((source) => source.id !== "hyfrme")
          .map((source) => `${source.label} (${source.count})`)
          .join(" and ")}
        . Run <code>sources</code> for attribution and <code>parity</code> for
        how ports are checked.
      </p>
    </Out>
  );
}

function useScan(): ScanState | null {
  const [state, setState] = useState<ScanState | null>(null);
  useEffect(() => subscribeScan(setState), []);
  return state;
}

const buckets = [
  { label: "1.0000", min: 0.99995 },
  { label: "0.999+", min: 0.999 },
  { label: "0.990+", min: 0.99 },
  { label: "0.980+", min: 0.98 },
  { label: "0.970+", min: 0.97 },
  { label: "0.950+", min: 0 },
];

export function ParityView({
  block,
  details,
  onPick,
}: {
  block: Block | undefined;
  details: Details | null | undefined;
  onPick: (slug: string) => void;
}) {
  const scan = useScan();
  const stats = useMemo(() => {
    if (!scan || !scan.entries.length) return null;
    const entries = scan.entries;
    const frames = entries.reduce((sum, entry) => sum + entry.frames, 0);
    const mean = entries.reduce((sum, entry) => sum + entry.ssim, 0) / entries.length;
    const lowest = entries.reduce((low, entry) => (entry.ssim < low.ssim ? entry : low));
    const commits = new Set(entries.map((entry) => entry.commit)).size;
    const passing = entries.filter((entry) => entry.pass).length;
    const counts = buckets.map(() => 0);
    for (const entry of entries) {
      const index = buckets.findIndex((bucket) => entry.ssim >= bucket.min);
      counts[index] += 1;
    }
    return { frames, mean, lowest, commits, passing, counts, checked: entries.length };
  }, [scan]);
  const maxBucket = stats ? Math.max(...stats.counts) : 1;

  return (
    <Out>
      <Rule>parity</Rule>
      <p className="tm-lead">Ports are measured against their source, not eyeballed.</p>
      <ol className="tm-steps tm-steps-tight">
        <li>
          <b>1</b>
          <span>Render the upstream fixture at its pinned commit.</span>
        </li>
        <li>
          <b>2</b>
          <span>Render the HyperFrames block at the same size, fps, duration, and inputs.</span>
        </li>
        <li>
          <b>3</b>
          <span>Compare the two renders frame by frame with SSIM.</span>
        </li>
        <li>
          <b>4</b>
          <span>Record the score in the block's parity manifest.</span>
        </li>
      </ol>
      <p className="tm-dim">
        SSIM (structural similarity) scores each pair of frames from 0 to 1. A
        score of 1 means the frames match exactly.
      </p>

      {block ? <Rule>selected · {block.slug}</Rule> : null}
      {block && details?.parity ? (
        <div className="tm-versus">
          <figure>
            <Preview
              src={details.parity.referenceVideo}
              poster={block.poster}
              mode="visible"
              fit="contain"
              alt={`${block.title} upstream reference render`}
              className="tm-versus-media"
            />
            <figcaption>
              reference <span className="tm-dim">{block.source.id}@{shortCommit(details.parity.commit)}</span>
            </figcaption>
          </figure>
          <figure>
            <Preview
              src={details.parity.hyperframesVideo}
              poster={block.poster}
              mode="visible"
              fit="contain"
              alt={`${block.title} HyperFrames render`}
              className="tm-versus-media"
            />
            <figcaption>
              hyperframes <span className="tm-dim">hyfrme block</span>
            </figcaption>
          </figure>
        </div>
      ) : null}
      {block && details?.parity ? (
        <dl className="tm-kv">
          <dt>mean ssim</dt>
          <dd>
            <b className="tm-num">{details.parity.meanSsim.toFixed(4)}</b>{" "}
            <Bar value={details.parity.meanSsim} max={1} cells={24} />{" "}
            <span className={details.parity.pass ? "tm-pass" : "tm-err"}>
              {details.parity.pass ? "pass" : "fail"}
            </span>
          </dd>
          <dt>frames</dt>
          <dd>{details.parity.frameCount}</dd>
          <dt>upstream</dt>
          <dd className="tm-break">
            <a href={`${details.parity.repository}/blob/${details.parity.commit}/${details.parity.source}`}>
              {details.parity.source}
            </a>{" "}
            <span className="tm-dim">@ {shortCommit(details.parity.commit)}</span>
          </dd>
        </dl>
      ) : block && details === null ? (
        <p className="tm-dim">The manifest for {block.slug} could not be read.</p>
      ) : block && details && !details.parity ? (
        <p className="tm-dim">
          {block.slug} is an original Hyfrme block, so there is no upstream
          render to compare against.
        </p>
      ) : block ? (
        <p className="tm-dim tm-loading">reading {block.slug} manifest</p>
      ) : null}

      <Rule>live scan · every registry manifest</Rule>
      <div className="tm-scan-progress">
        <Bar value={scan?.read ?? 0} max={scan?.total ?? totalBlocks} cells={32} tone="dim" />
        <span className="tm-num">
          {scan?.read ?? 0}/{scan?.total ?? totalBlocks}
        </span>
        <span className="tm-dim">{scan?.done ? "manifests read" : "reading"}</span>
      </div>
      {stats ? (
        <dl className="tm-kv">
          <dt>ports checked</dt>
          <dd>
            <b className="tm-num">{stats.checked}</b>
          </dd>
          <dt>passing</dt>
          <dd>
            <b className="tm-pass">{stats.passing}</b>
            <span className="tm-dim"> of {stats.checked}</span>
          </dd>
          <dt>frames compared</dt>
          <dd>
            <b className="tm-num">{stats.frames.toLocaleString("en-US")}</b>
          </dd>
          <dt>pinned commits</dt>
          <dd>
            <b className="tm-num">{stats.commits}</b>
          </dd>
          <dt>mean ssim</dt>
          <dd>
            <b className="tm-num">{stats.mean.toFixed(4)}</b>
          </dd>
          <dt>lowest</dt>
          <dd>
            <button type="button" className="tm-link" onClick={() => onPick(stats.lowest.slug)}>
              {stats.lowest.slug}
            </button>{" "}
            <b className="tm-num">{stats.lowest.ssim.toFixed(4)}</b>
          </dd>
        </dl>
      ) : null}
      {stats ? (
        <div className="tm-chart">
          {buckets.map((bucket, index) => (
            <div key={bucket.label} className="tm-chart-row">
              <span className="tm-chart-label">{bucket.label}</span>
              <Bar value={stats.counts[index]} max={maxBucket} cells={28} />
              <b className="tm-num">{stats.counts[index]}</b>
            </div>
          ))}
        </div>
      ) : null}

      <Rule>showcase films</Rule>
      <table className="tm-table">
        <thead>
          <tr>
            <th>film</th>
            <th>length</th>
            <th>ssim</th>
            <th>commit</th>
          </tr>
        </thead>
        <tbody>
          {showcases.map((film) => (
            <tr key={film.slug}>
              <td>
                <a href={`/showcases/${film.slug}`}>{film.slug}</a>
              </td>
              <td className="tm-num">{film.duration.toFixed(1)}s</td>
              <td className="tm-num">{film.meanSsim?.toFixed(4) ?? "n/a"}</td>
              <td className="tm-dim">{shortCommit(film.sourceCommit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Out>
  );
}

const sourceLicense: Record<string, string> = {
  hyfrme: "MIT",
  remocn: "MIT",
  snapcn: "MIT",
};

export function SourcesView() {
  const ported = sources.filter((source) => source.id !== "hyfrme");
  const ranked = [...sources].sort((left, right) => right.count - left.count);
  return (
    <Out>
      <Rule>sources</Rule>
      <p className="tm-lead">
        {ported.reduce((sum, source) => sum + source.count, 0)} of {totalBlocks} blocks
        are ports. Their authors keep the credit.
      </p>
      <table className="tm-table">
        <thead>
          <tr>
            <th>source</th>
            <th>blocks</th>
            <th>license</th>
            <th className="tm-c-repo">repository</th>
          </tr>
        </thead>
        <tbody>
          {ranked.map((source) => (
            <tr key={source.id}>
              <td>
                <a className="tm-src" data-source={source.id} href={source.repository}>
                  {source.id}
                </a>
              </td>
              <td className="tm-num">{source.count}</td>
              <td>{sourceLicense[source.id]}</td>
              <td className="tm-c-repo">
                <a href={source.repository}>{repoPath(source.repository)}</a>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="tm-share" aria-hidden="true">
        {ranked.map((source) => (
          <span
            key={source.id}
            data-source={source.id}
            style={{ flexGrow: source.count } as CSSProperties}
          />
        ))}
      </div>
      <p>
        Each port names its upstream file and pinned commit. The upstream
        copyright and license notice installs with the block.
      </p>
      <p>
        Some blocks carry extra terms: fonts under OFL-1.1, and Paper Shaders
        runtimes under PolyForm Shield 1.0.0. Every block lists its license in
        its manifest, shown in the preview pane.
      </p>
      <p>
        The {showcases.length} showcase films are HyperFrames translations of
        Remocn's collections repository.
      </p>
      <p>
        <a className="tm-btn" href={noticesUrl}>
          read THIRD_PARTY_NOTICES.md
        </a>
      </p>
    </Out>
  );
}

export function FilmGrid() {
  const [hover, setHover] = useState<string | null>(null);
  return (
      <div className="tm-films">
        {showcases.map((film) => (
          <a
            key={film.slug}
            href={`/showcases/${film.slug}`}
            className="tm-film"
            onPointerEnter={() => setHover(film.slug)}
            onPointerLeave={() => setHover(null)}
            onFocus={() => setHover(film.slug)}
            onBlur={() => setHover(null)}
          >
            <span className="tm-film-top">
              <b>{film.slug}</b>
              <span className="tm-num">{film.duration.toFixed(1)}s</span>
            </span>
            <Preview
              src={film.previewUrl}
              poster={film.posterUrl}
              mode="active"
              active={hover === film.slug}
              alt={`${film.title} poster`}
              className="tm-film-media"
            />
            <span className="tm-film-meta">
              <span>{film.title}</span>
              <span className="tm-dim">
                {film.components.length} blocks · ssim{" "}
                {film.meanSsim?.toFixed(4) ?? "n/a"} · by {film.author.name}
              </span>
            </span>
          </a>
        ))}
      </div>
  );
}

export function ShowcasesView() {
  return (
    <Out>
      <Rule>showcases · {showcases.length} films</Rule>
      <p className="tm-lead">Finished films composed from the blocks in this catalog.</p>
      <FilmGrid />
      <p>
        <a className="tm-btn" href="/showcases">
          open all showcases
        </a>
      </p>
    </Out>
  );
}

export function InstallView({
  block,
  onCopy,
  copied,
}: {
  block: Block | undefined;
  onCopy: (command: string) => void;
  copied: string | null;
}) {
  const groups = [
    { title: "everything", args: "add --all" },
    ...(block ? [{ title: block.slug, args: `add ${block.slug}` }] : []),
  ];
  return (
    <Out>
      <Rule>install</Rule>
      <p className="tm-lead">Run one of these in your HyperFrames project.</p>
      {groups.map((group) => (
        <div key={group.title} className="tm-pm-group">
          <h4>{group.title}</h4>
          {packageManagers.map((manager) => {
            const command = manager.command(group.args);
            return (
              <div key={manager.id} className="tm-pm-row">
                <span className="tm-pm-id">{manager.id}</span>
                <code>{command}</code>
                <button
                  type="button"
                  className="tm-copy"
                  onClick={() => onCopy(command)}
                  aria-label={`Copy ${command}`}
                  data-copied={copied === command}
                >
                  {copied === command ? "copied" : "copy"}
                </button>
              </div>
            );
          })}
        </div>
      ))}
      <p className="tm-dim">
        The block source lands in your project. It is yours to edit, and
        nothing from Hyfrme runs at render time. <code>{installAllCommand}</code>{" "}
        installs all {totalBlocks}.
      </p>
    </Out>
  );
}

export const keyBindings: [string, string][] = [
  ["j k  ↑ ↓", "move the cursor"],
  ["h l", "collapse or expand the tree"],
  ["enter", "open the selected block"],
  ["c", "copy its install command"],
  ["/", "search the catalog"],
  [":", "type a command"],
  ["tab", "next pane"],
  ["g G", "top or bottom"],
  ["1 2 3 4", "components, primitives, shaders, icons"],
  ["0  f", "all blocks, featured"],
  ["t", "cycle theme"],
  ["space", "pause or play the preview"],
  ["esc", "back to blocks, clear filter"],
  ["?", "this overlay"],
];

export function HelpView() {
  return (
    <Out>
      <Rule>commands</Rule>
      <table className="tm-table tm-help">
        <tbody>
          {commands.map((command) => (
            <tr key={command.name}>
              <td>
                <b>{command.name}</b> <span className="tm-dim">{command.args}</span>
              </td>
              <td>{command.about}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="tm-dim">
        Tab completes commands and slugs. ↑ and ↓ walk your history.
      </p>
      <Rule>keys</Rule>
      <table className="tm-table tm-help">
        <tbody>
          {keyBindings.map(([keys, about]) => (
            <tr key={keys}>
              <td>
                <kbd>{keys}</kbd>
              </td>
              <td>{about}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Out>
  );
}
