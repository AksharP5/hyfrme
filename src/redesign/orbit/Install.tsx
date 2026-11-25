import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import kineticWarp from "../../../registry/blocks/kinetic-warp/registry-item.json";
import { blocks, packageManagers, totalBlocks } from "../shared/data";
import { useInView } from "../shared/hooks";
import { ChapterHead, CopyCommand } from "./ui";
import { useTravelVar } from "./util";

type Mode = "all" | "one";
type ManagerId = (typeof packageManagers)[number]["id"];

const one = {
  name: kineticWarp.name,
  title: kineticWarp.title,
  duration: kineticWarp.duration,
  width: kineticWarp.dimensions.width,
  height: kineticWarp.dimensions.height,
  targets: kineticWarp.files.map((file) => file.target),
};

/** Mirrors what `hyfrme add` prints for a single block. */
const singleOutput = [
  `Added ${one.title}`,
  ...one.targets.map((target) => `  ${target}`),
  "",
  "Use it in your composition:",
  "  <div",
  `    id="${one.name}"`,
  `    data-composition-id="${one.name}"`,
  `    data-composition-src="compositions/${one.name}.html"`,
  `    data-start="0"`,
  `    data-duration="${one.duration}"`,
  `    data-track-index="1"`,
  `    data-width="${one.width}"`,
  `    data-height="${one.height}"`,
  "  ></div>",
];

type TreeNode = { name: string; children: Map<string, TreeNode>; order: number };

function buildTree(paths: string[]) {
  const root: TreeNode = { name: "your-project", children: new Map(), order: -1 };
  paths.forEach((path, order) => {
    let node = root;
    for (const part of path.split("/")) {
      let next = node.children.get(part);
      if (!next) {
        next = { name: part, children: new Map(), order };
        node.children.set(part, next);
      }
      node = next;
    }
  });
  return root;
}

function Tree({ node, lit, depth = 0 }: { node: TreeNode; lit: number; depth?: number }) {
  const children = [...node.children.values()];
  return (
    <ul className="ob-tree-list" role={depth === 0 ? "tree" : "group"}>
      {children.map((child) => {
        const isFolder = child.children.size > 0;
        return (
          <li
            key={child.name}
            role="treeitem"
            aria-expanded={isFolder ? true : undefined}
            aria-selected={false}
            className={isFolder ? "is-folder" : "is-file"}
            data-lit={child.order < lit ? "true" : "false"}
          >
            <span className="ob-tree-name">
              {child.name}
              {isFolder ? "/" : ""}
            </span>
            {isFolder ? <Tree node={child} lit={lit} depth={depth + 1} /> : null}
          </li>
        );
      })}
    </ul>
  );
}

const tree = buildTree(one.targets);

export function Install({ reduced }: { reduced: boolean }) {
  const sectionRef = useRef<HTMLElement>(null);
  useTravelVar(sectionRef, "--ob-travel", !reduced);
  const [manager, setManager] = useState<ManagerId>("npm");
  const [mode, setMode] = useState<Mode>("all");
  const [typed, setTyped] = useState(0);
  const [shown, setShown] = useState(0);
  const [count, setCount] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const inView = useInView(panelRef, { threshold: 0.35, once: true });

  const command = useMemo(() => {
    const entry = packageManagers.find((candidate) => candidate.id === manager);
    return (entry ?? packageManagers[0]).command(mode === "all" ? "add --all" : `add ${one.name}`);
  }, [manager, mode]);

  const lines = mode === "all" ? 3 : singleOutput.length;

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setTyped(command.length);
      setShown(lines);
      setCount(totalBlocks);
      return;
    }
    let cancelled = false;
    const timers: number[] = [];
    let raf = 0;
    const sleep = (ms: number) =>
      new Promise<void>((resolve) => {
        timers.push(window.setTimeout(resolve, ms));
      });
    setTyped(0);
    setShown(0);
    setCount(0);
    (async () => {
      await sleep(250);
      for (let index = 1; index <= command.length && !cancelled; index++) {
        setTyped(index);
        await sleep(command[index - 1] === " " ? 55 : 22);
      }
      await sleep(380);
      if (cancelled) return;
      if (mode === "all") {
        setShown(1);
        await new Promise<void>((resolve) => {
          const start = performance.now();
          const tick = (now: number) => {
            if (cancelled) return resolve();
            const progress = Math.min(1, (now - start) / 2600);
            setCount(Math.max(1, Math.round(progress * totalBlocks)));
            if (progress < 1) raf = requestAnimationFrame(tick);
            else resolve();
          };
          raf = requestAnimationFrame(tick);
        });
        if (cancelled) return;
        await sleep(200);
        setShown(3);
      } else {
        for (let index = 1; index <= singleOutput.length && !cancelled; index++) {
          setShown(index);
          await sleep(index <= one.targets.length + 1 ? 85 : 45);
        }
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [command, mode, inView, reduced, lines]);

  const litFiles = mode === "one" ? Math.max(0, shown - 1) : count > 0 ? one.targets.length : 0;
  const done = shown >= lines;
  const current = blocks[Math.max(0, count - 1) % blocks.length];

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const next =
      (index + (event.key === "ArrowRight" ? 1 : -1) + packageManagers.length) %
      packageManagers.length;
    setManager(packageManagers[next].id);
    tabRefs.current[next]?.focus();
  };

  return (
    <section
      ref={sectionRef}
      id="ob-install"
      className="ob-chapter ob-install"
      aria-labelledby="ob-install-title"
    >
      <ChapterHead
        id="ob-install-title"
        number="03"
        label="Install"
        title="One command. *The source is yours.*"
      >
        <p>
          The CLI copies each block's HTML, runtime, assets, and licenses into your
          HyperFrames project. Nothing to import at runtime. Edit any line.
        </p>
      </ChapterHead>

      <div className="ob-install-grid" ref={panelRef}>
        <div className="ob-term">
          <div className="ob-term-bar">
            <span className="ob-monitor-dots" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <div className="ob-term-tabs" role="tablist" aria-label="Package manager">
              {packageManagers.map((entry, index) => (
                <button
                  key={entry.id}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  type="button"
                  role="tab"
                  id={`ob-pm-${entry.id}`}
                  aria-selected={manager === entry.id}
                  aria-controls="ob-term-panel"
                  tabIndex={manager === entry.id ? 0 : -1}
                  onClick={() => setManager(entry.id)}
                  onKeyDown={(event) => onTabKey(event, index)}
                >
                  {entry.id}
                </button>
              ))}
            </div>
            <div className="ob-term-mode" role="group" aria-label="What to install">
              <button type="button" aria-pressed={mode === "all"} onClick={() => setMode("all")}>
                Every block
              </button>
              <button type="button" aria-pressed={mode === "one"} onClick={() => setMode("one")}>
                One block
              </button>
            </div>
          </div>
          <div
            className="ob-term-body"
            id="ob-term-panel"
            role="tabpanel"
            aria-labelledby={`ob-pm-${manager}`}
          >
            <p className="ob-term-line ob-term-input">
              <span className="ob-term-path">~/your-project</span>
              <span className="ob-term-prompt">$</span>
              <span className="ob-term-typed">{command.slice(0, typed)}</span>
              <span className="ob-caret" data-done={typed >= command.length ? "true" : "false"} />
            </p>
            {mode === "all" ? (
              <>
                {shown >= 1 ? (
                  <p className="ob-term-line">Adding {totalBlocks} Hyfrme components…</p>
                ) : null}
                {shown >= 1 && count > 0 ? (
                  <p className="ob-term-line ob-term-progress">
                    {"  "}
                    {count}/{totalBlocks} {current?.title}
                    <span
                      className="ob-term-bar-fill"
                      style={{ transform: `scaleX(${count / totalBlocks})` }}
                      aria-hidden="true"
                    />
                  </p>
                ) : null}
                {shown >= 3 ? (
                  <p className="ob-term-line is-ok">Added {totalBlocks} Hyfrme components.</p>
                ) : null}
              </>
            ) : (
              singleOutput.slice(0, shown).map((line, index) => (
                <p
                  key={index}
                  className={`ob-term-line ${index === 0 ? "is-ok" : ""} ${
                    index > 0 && index <= one.targets.length ? "is-file" : ""
                  }`}
                >
                  {line || "\u00a0"}
                </p>
              ))
            )}
            {done ? (
              <p className="ob-term-line ob-term-input is-next" aria-hidden="true">
                <span className="ob-term-path">~/your-project</span>
                <span className="ob-term-prompt">$</span>
                <span className="ob-caret" />
              </p>
            ) : null}
          </div>
          <div className="ob-term-copy">
            <CopyCommand command={command} />
          </div>
        </div>

        <aside className="ob-tree" aria-label={`Files installed by ${one.title}`}>
          <p className="ob-tree-head">
            <span>your-project/</span>
            <span className="ob-tree-note">{one.title}</span>
          </p>
          <Tree node={tree} lit={litFiles} />
          <p className="ob-tree-foot">
            Each block brings its composition, runtime, assets, and licenses. Hyfrme
            follows the block and asset paths in <code>hyperframes.json</code>.
          </p>
        </aside>
      </div>
    </section>
  );
}
