import { useEffect, useState, type ReactNode } from "react";
import { catalog, type ParitySummary } from "../../catalog";
import { parseCompositionVariables, type CompositionVariable } from "../../lib/customization";
import { Preview } from "../shared/Preview";
import {
  blockBySlug,
  formatDuration,
  packageManagers,
  timecode,
  type Block,
  type Showcase,
} from "../shared/data";
import { useCopy } from "../shared/hooks";
import type { BoardItem } from "./world";

type Details = {
  parity: ParitySummary | null;
  license: string | null;
  variables: CompositionVariable[];
  files: string[];
};

const detailCache = new Map<string, Promise<Details>>();

function loadDetails(slug: string): Promise<Details> {
  const cached = detailCache.get(slug);
  if (cached) return cached;
  const entry = catalog.find((candidate) => candidate.item.name === slug);
  const promise: Promise<Details> = entry
    ? Promise.all([
        entry.loadDetails().catch(() => null),
        entry
          .loadSource()
          .then(parseCompositionVariables)
          .catch(() => [] as CompositionVariable[]),
      ]).then(([details, variables]) => ({
        parity: details?.parity ?? null,
        license: (details?.item as { license?: string } | undefined)?.license ?? null,
        variables,
        files: details?.item.files?.map((file) => file.target) ?? [],
      }))
    : Promise.resolve({ parity: null, license: null, variables: [], files: [] });
  detailCache.set(slug, promise);
  return promise;
}

export function useBlockDetails(slug: string | null) {
  const [state, setState] = useState<{ slug: string; details: Details } | null>(null);
  useEffect(() => {
    if (!slug) return;
    let alive = true;
    void loadDetails(slug).then((details) => {
      if (alive) setState({ slug, details });
    });
    return () => {
      alive = false;
    };
  }, [slug]);
  return state && state.slug === slug ? state.details : null;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="cv-prop">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function Group({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section className="cv-group">
      <h3>
        {title}
        {aside ? <span>{aside}</span> : null}
      </h3>
      {children}
    </section>
  );
}

function shortCommit(commit: string) {
  return commit.slice(0, 7);
}

function VariableValue({ variable }: { variable: CompositionVariable }) {
  if (variable.type === "color") {
    return (
      <span className="cv-var-color">
        <span style={{ background: String(variable.default) }} aria-hidden="true" />
        {String(variable.default)}
      </span>
    );
  }
  const value = String(variable.default).replace(/\s+/g, " ");
  return <span className="cv-var-value">{value.length > 22 ? `${value.slice(0, 21)}…` : value}</span>;
}

function InstallBox({ slug }: { slug: string }) {
  const [manager, setManager] = useState<(typeof packageManagers)[number]["id"]>("npm");
  const { copied, copy } = useCopy();
  const command = packageManagers.find((entry) => entry.id === manager)!.command(`add ${slug}`);
  return (
    <div className="cv-install-box">
      <div className="cv-seg" role="group" aria-label="Package manager">
        {packageManagers.map((entry) => (
          <button
            type="button"
            key={entry.id}
            aria-pressed={entry.id === manager}
            onClick={() => setManager(entry.id)}
          >
            {entry.id}
          </button>
        ))}
      </div>
      <div className="cv-command">
        <code>{command}</code>
        <button type="button" onClick={() => void copy(command)} aria-label="Copy install command">
          {copied === command ? "Copied" : "Copy"}
        </button>
      </div>
    </div>
  );
}

function BlockBody({ block, onZoom }: { block: Block; onZoom: () => void }) {
  const details = useBlockDetails(block.slug);
  const parity = details?.parity;
  const icon = block.category === "icons";
  return (
    <>
      <Preview
        className="cv-inspector-preview"
        style={{ aspectRatio: `${block.width} / ${block.height}` }}
        src={block.video}
        poster={block.poster}
        mode="visible"
        fit={icon ? "contain" : "cover"}
        alt={`${block.title} preview`}
      />
      <p className="cv-inspector-desc">{block.description}</p>

      <Group title="Block">
        <dl>
          <Row label="Source">
            <a href={block.source.repository} target="_blank" rel="noreferrer">
              {block.source.label} ↗
            </a>
          </Row>
          <Row label="Size">
            {block.width} × {block.height}
          </Row>
          <Row label="Duration">
            {timecode(block.duration)} · {formatDuration(block.duration)}
          </Row>
          <Row label="Group">{block.descriptor}</Row>
          {details?.license ? <Row label="License">{details.license}</Row> : null}
        </dl>
      </Group>

      <Group
        title="Parity"
        aside={
          parity ? (
            <span className="cv-pass" data-pass={parity.result.pass}>
              {parity.result.pass ? "Pass" : "Review"}
            </span>
          ) : null
        }
      >
        {parity ? (
          <dl>
            <Row label="Mean SSIM">{parity.result.meanSsim.toFixed(4)}</Row>
            <Row label="Frames">{parity.result.frameCount}</Row>
            <Row label="Upstream">
              <a
                href={`${parity.origin.repository}/tree/${parity.origin.commit}/${parity.origin.source}`}
                target="_blank"
                rel="noreferrer"
              >
                {shortCommit(parity.origin.commit)} ↗
              </a>
            </Row>
          </dl>
        ) : (
          <p className="cv-muted">
            {details
              ? block.source.id === "hyfrme"
                ? "Made in Hyfrme, so there is no upstream to compare against."
                : "No parity record for this block."
              : "Loading the parity record…"}
          </p>
        )}
      </Group>

      <Group title="Variables" aside={details ? details.variables.length : null}>
        {details && details.variables.length ? (
          <dl>
            {details.variables.slice(0, 6).map((variable) => (
              <Row key={variable.id} label={variable.label}>
                <VariableValue variable={variable} />
              </Row>
            ))}
          </dl>
        ) : (
          <p className="cv-muted">{details ? "This block has no editable variables." : "Reading the source…"}</p>
        )}
        {details && details.variables.length ? (
          <a className="cv-inline-link" href={block.href}>
            Customize {details.variables.length > 6 ? `all ${details.variables.length}` : "them"} in the browser →
          </a>
        ) : null}
      </Group>

      <Group title="Install">
        <InstallBox slug={block.slug} />
      </Group>

      <div className="cv-inspector-actions">
        <a className="cv-button" data-variant="ink" href={block.href}>
          Open component
        </a>
        <button type="button" className="cv-button" onClick={onZoom}>
          Zoom to block
        </button>
      </div>
    </>
  );
}

function ShowcaseBody({
  showcase,
  onZoom,
  onSelectBlock,
}: {
  showcase: Showcase;
  onZoom: () => void;
  onSelectBlock: (slug: string) => void;
}) {
  const parts = showcase.components
    .map((slug) => blockBySlug.get(slug))
    .filter((block): block is Block => Boolean(block));
  return (
    <>
      <Preview
        className="cv-inspector-preview"
        style={{ aspectRatio: `${showcase.width} / ${showcase.height}` }}
        src={showcase.previewUrl}
        poster={showcase.posterUrl}
        mode="visible"
        alt={`${showcase.title} preview`}
      />
      <p className="cv-inspector-desc">{showcase.description}</p>
      <Group title="Film">
        <dl>
          <Row label="Author">
            <a href={showcase.author.url} target="_blank" rel="noreferrer">
              {showcase.author.name} ↗
            </a>
          </Row>
          <Row label="Length">
            {timecode(showcase.duration, showcase.fps)} · {showcase.fps} fps
          </Row>
          <Row label="Size">
            {showcase.width} × {showcase.height}
          </Row>
          {showcase.meanSsim !== null ? <Row label="Mean SSIM">{showcase.meanSsim.toFixed(4)}</Row> : null}
          <Row label="Upstream">
            <a href={showcase.originUrl} target="_blank" rel="noreferrer">
              {shortCommit(showcase.sourceCommit)} ↗
            </a>
          </Row>
        </dl>
      </Group>
      <Group title="Built from" aside={parts.length}>
        <p className="cv-muted">The lines on the board point to each block in this film.</p>
        <ul className="cv-parts">
          {parts.map((block) => (
            <li key={block.slug}>
              <button type="button" onClick={() => onSelectBlock(block.slug)}>
                <img src={block.poster} alt="" loading="lazy" />
                <span>{block.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </Group>
      <div className="cv-inspector-actions">
        <a className="cv-button" data-variant="ink" href={`/showcases/${showcase.slug}`}>
          Watch the film
        </a>
        <button type="button" className="cv-button" onClick={onZoom}>
          Show on board
        </button>
      </div>
    </>
  );
}

type InspectorProps = {
  item: BoardItem;
  portrait: boolean;
  onClose: () => void;
  onZoom: () => void;
  onSelectBlock: (slug: string) => void;
};

export function Inspector({ item, portrait, onClose, onZoom, onSelectBlock }: InspectorProps) {
  const title = item.kind === "block" ? item.block.title : item.showcase.title;
  const kicker =
    item.kind === "block" ? `${item.block.categoryLabel} · ${item.block.slug}` : `Showcase · ${item.showcase.slug}`;
  return (
    <aside
      className="cv-panel cv-inspector"
      data-sheet={portrait || undefined}
      aria-label={`${title} details`}
      key={item.id}
    >
      <header className="cv-inspector-head">
        <div>
          <p>{kicker}</p>
          <h2>{title}</h2>
        </div>
        <button type="button" className="cv-icon-button" onClick={onClose} aria-label="Close details">
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="m4 4 8 8M12 4l-8 8" />
          </svg>
        </button>
      </header>
      <div className="cv-inspector-body">
        {item.kind === "block" ? (
          <BlockBody block={item.block} onZoom={onZoom} />
        ) : (
          <ShowcaseBody showcase={item.showcase} onZoom={onZoom} onSelectBlock={onSelectBlock} />
        )}
      </div>
    </aside>
  );
}
