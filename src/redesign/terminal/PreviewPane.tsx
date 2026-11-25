import { useCallback, useEffect, useRef, useState } from "react";
import { Preview } from "../shared/Preview";
import { packageManagers, type Block } from "../shared/data";
import { repoPath, shortCommit, type Details } from "./model";

type PreviewPaneProps = {
  block: Block | undefined;
  screenBlock: Block | undefined;
  details: Details | null | undefined;
  pm: (typeof packageManagers)[number]["id"];
  onPm: (id: (typeof packageManagers)[number]["id"]) => void;
  onCopy: (command: string) => void;
  copied: string | null;
  paused: boolean;
};

export function PreviewPane({
  block,
  screenBlock,
  details,
  pm,
  onPm,
  onCopy,
  copied,
  paused,
}: PreviewPaneProps) {
  const [time, setTime] = useState({ current: 0, total: 0, wrapped: false });
  const last = useRef(0);
  const onTime = useCallback((current: number, total: number) => {
    const wrapped = current < last.current;
    last.current = current;
    setTime({ current, total, wrapped });
  }, []);

  useEffect(() => {
    last.current = 0;
    setTime({ current: 0, total: 0, wrapped: true });
  }, [screenBlock?.slug]);

  if (!block) {
    return (
      <div className="tm-preview tm-preview-empty">
        <p className="tm-dim">Nothing selected. Clear the filter to see blocks.</p>
      </div>
    );
  }

  const manager = packageManagers.find((entry) => entry.id === pm) ?? packageManagers[0];
  const command = manager.command(`add ${block.slug}`);
  const shown = screenBlock ?? block;
  const totalFrames = details?.parity?.frameCount ?? Math.round(shown.duration * 30);
  const fps = totalFrames / shown.duration;
  const frame = Math.min(totalFrames, Math.floor(time.current * fps));
  const progress = time.total ? time.current / time.total : 0;
  const crumb = [block.category, block.section, block.group]
    .filter(Boolean)
    .map((part) => part!.toLowerCase());

  return (
    <div className="tm-preview">
      <div className="tm-screen" data-shape={block.width === block.height ? "square" : block.height > block.width ? "tall" : "wide"}>
        {screenBlock ? (
          <div className="tm-screen-tune" key={screenBlock.slug}>
            <Preview
              src={screenBlock.video}
              poster={screenBlock.poster}
              mode="active"
              active={!paused}
              fit="contain"
              alt={`${screenBlock.title} preview`}
              onTime={onTime}
              className="tm-screen-media"
            />
          </div>
        ) : null}
        <span className="tm-scan" aria-hidden="true" />
        <span className="tm-screen-tag tm-tl" aria-hidden="true">
          <i className="tm-rec" /> live
        </span>
        <span className="tm-screen-tag tm-tr" aria-hidden="true">
          {block.width}x{block.height}
        </span>
        <span className="tm-screen-tag tm-bl" aria-hidden="true">
          {screenBlock?.slug}
        </span>
        <span className="tm-screen-tag tm-br" aria-hidden="true">
          f {String(frame).padStart(String(totalFrames).length, "0")}/{totalFrames}
        </span>
      </div>
      <div className="tm-progress" aria-hidden="true">
        <span>{time.current.toFixed(2)}s</span>
        <span className="tm-progress-track">
          <i
            data-wrapped={time.wrapped}
            style={{ transform: `scaleX(${progress})` }}
          />
        </span>
        <span>{shown.duration.toFixed(2)}s</span>
      </div>

      <div className="tm-meta-head">
        <h3>{block.title}</h3>
        <a className="tm-open" href={block.href}>
          customize <span aria-hidden="true">›</span>
        </a>
      </div>
      <p className="tm-proof">
        <a href={block.source.repository} className="tm-src" data-source={block.source.id}>
          {block.source.id}
        </a>
        {details?.parity ? (
          <>
            {" · "}
            <span className={details.parity.pass ? "tm-pass" : "tm-err"}>
              {details.parity.pass ? "pass" : "fail"}
            </span>
            {" ssim "}
            <b className="tm-num">{details.parity.meanSsim.toFixed(4)}</b>
          </>
        ) : details === undefined ? (
          <span className="tm-dim tm-loading"> · reading manifest</span>
        ) : (
          <span className="tm-dim"> · original Hyfrme block</span>
        )}
        <span className="tm-dim"> · {block.duration.toFixed(1)}s</span>
      </p>

      <div className="tm-install" role="group" aria-label="Install command">
        <div className="tm-install-top">
          <span className="tm-install-label">install and own</span>
          <span className="tm-pms" role="radiogroup" aria-label="Package manager">
            {packageManagers.map((entry) => (
              <button
                key={entry.id}
                type="button"
                role="radio"
                aria-checked={entry.id === pm}
                onClick={() => onPm(entry.id)}
              >
                {entry.id}
              </button>
            ))}
          </span>
        </div>
        <div className="tm-install-cmd">
          <code>
            <span className="tm-dollar" aria-hidden="true">$</span> {command}
          </code>
          <button
            type="button"
            className="tm-copy"
            onClick={() => onCopy(command)}
            aria-label={`Copy ${command}`}
            data-copied={copied === command}
          >
            {copied === command ? "copied" : "copy"} <kbd>c</kbd>
          </button>
        </div>
      </div>

      <p className="tm-meta-desc">{block.description}</p>

      <dl className="tm-meta">
        <dt>path</dt>
        <dd>{crumb.join(" › ")}</dd>
        <dt>source</dt>
        <dd>
          <a href={block.source.repository} className="tm-src" data-source={block.source.id}>
            {block.source.id}
          </a>{" "}
          <span className="tm-dim">{repoPath(block.source.repository)}</span>
        </dd>
        <dt>frame</dt>
        <dd>
          <b className="tm-num">{block.width}x{block.height}</b>
          <span className="tm-dim"> · </span>
          <b className="tm-num">{block.duration.toFixed(1)}s</b>
          {details?.parity ? (
            <span className="tm-dim"> · {details.parity.frameCount} frames</span>
          ) : null}
        </dd>
        <dt>parity</dt>
        <dd>
          {details === undefined ? (
            <span className="tm-dim tm-loading">reading manifest</span>
          ) : details === null ? (
            <span className="tm-dim">manifest unavailable</span>
          ) : details.parity ? (
            <>
              <span className={details.parity.pass ? "tm-pass" : "tm-err"}>
                {details.parity.pass ? "pass" : "fail"}
              </span>{" "}
              ssim <b className="tm-num">{details.parity.meanSsim.toFixed(4)}</b>{" "}
              <span className="tm-dim">
                vs {block.source.id}@{shortCommit(details.parity.commit)}
              </span>
            </>
          ) : (
            <span className="tm-dim">original Hyfrme block, no upstream to match</span>
          )}
        </dd>
        <dt>license</dt>
        <dd>
          {details ? details.license : <span className="tm-dim">...</span>}
          {details ? (
            <span className="tm-dim"> · {details.files.length} files</span>
          ) : null}
        </dd>
        <dt>tags</dt>
        <dd className="tm-tags">
          {block.tags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </dd>
      </dl>
    </div>
  );
}
