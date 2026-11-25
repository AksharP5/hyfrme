import { catalogTaxonomy } from "../../catalog";
import {
  blocks,
  featured,
  searchBlocks,
  type Block,
  type Category,
} from "../shared/data";

export type Theme = "phosphor" | "amber" | "paper";
export const themes: Theme[] = ["phosphor", "amber", "paper"];
export const themeChrome: Record<
  Theme,
  { background: string; scheme: "dark" | "light" }
> = {
  phosphor: { background: "#07090a", scheme: "dark" },
  amber: { background: "#0c0803", scheme: "dark" },
  paper: { background: "#f2eee3", scheme: "light" },
};

export type View =
  | "blocks"
  | "about"
  | "parity"
  | "sources"
  | "showcases"
  | "install"
  | "help";

export const views: View[] = [
  "blocks",
  "about",
  "parity",
  "sources",
  "showcases",
  "install",
  "help",
];

export type Pane = "tree" | "list" | "preview" | "shell";

export type TreeNode = {
  id: string;
  label: string;
  depth: number;
  hotkey?: string;
  category?: Category;
  children: TreeNode[];
  parent?: string;
  members: Block[];
};

export const blocksBySlug = [...blocks].sort((left, right) =>
  left.slug.localeCompare(right.slug),
);

const categoryOrder: Category[] = ["components", "primitives", "shaders", "icons"];

function buildTree(): TreeNode[] {
  const featuredNode: TreeNode = {
    id: "featured",
    label: "featured",
    depth: 0,
    hotkey: "f",
    children: [],
    members: featured,
  };
  const allNode: TreeNode = {
    id: "all",
    label: "all",
    depth: 0,
    hotkey: "0",
    children: [],
    members: blocksBySlug,
  };
  const categoryNodes = categoryOrder.map((category, index): TreeNode => {
    const members = blocksBySlug.filter((block) => block.category === category);
    const id = `c:${category}`;
    const sections = catalogTaxonomy[category] ?? [];
    return {
      id,
      label: category,
      depth: 0,
      hotkey: String(index + 1),
      category,
      members,
      children: sections
        .map((section): TreeNode => {
          const sectionId = `${id}/${section.id}`;
          const sectionMembers = members.filter(
            (block) => block.section === section.label,
          );
          return {
            id: sectionId,
            label: section.label.toLowerCase(),
            depth: 1,
            category,
            parent: id,
            members: sectionMembers,
            children: (section.groups ?? [])
              .map(
                (group): TreeNode => ({
                  id: `${sectionId}/${group.id}`,
                  label: group.label.toLowerCase(),
                  depth: 2,
                  category,
                  parent: sectionId,
                  members: sectionMembers.filter(
                    (block) => block.group === group.label,
                  ),
                  children: [],
                }),
              )
              .filter((node) => node.members.length > 0),
          };
        })
        .filter((node) => node.members.length > 0),
    };
  });
  return [featuredNode, allNode, ...categoryNodes];
}

export const tree = buildTree();

export const nodeById = new Map<string, TreeNode>();
(function index(nodes: TreeNode[]) {
  for (const node of nodes) {
    nodeById.set(node.id, node);
    index(node.children);
  }
})(tree);

export function visibleNodes(expanded: ReadonlySet<string>) {
  const out: TreeNode[] = [];
  const walk = (nodes: TreeNode[]) => {
    for (const node of nodes) {
      out.push(node);
      if (expanded.has(node.id)) walk(node.children);
    }
  };
  walk(tree);
  return out;
}

export function matchSet(query: string) {
  const normalized = query.trim();
  if (!normalized) return null;
  return new Set(searchBlocks(normalized).map((block) => block.slug));
}

export function filterNode(node: TreeNode, matches: Set<string> | null) {
  return matches ? node.members.filter((block) => matches.has(block.slug)) : node.members;
}

export const commands: { name: string; args?: string; about: string }[] = [
  { name: "help", about: "list commands and keys" },
  { name: "search", args: "<query>", about: `filter all ${blocks.length} blocks (or type /query)` },
  { name: "add", args: "<slug|--all>", about: "copy the install command for a block" },
  { name: "open", args: "<slug>", about: "open a block page to customize it" },
  { name: "about", about: "what hyfrme is and how it works" },
  { name: "parity", args: "[slug]", about: "how ports are verified, with live SSIM" },
  { name: "sources", about: "remocn and snapcn attribution" },
  { name: "showcases", about: "films composed from the blocks" },
  { name: "install", about: "npm, pnpm, yarn and bun variants" },
  { name: "theme", args: "<phosphor|amber|paper>", about: "switch the palette" },
  { name: "clear", about: "clear the log and the filter" },
  { name: "man", about: "scroll to the manual below" },
];

export const commandNames = commands.map((command) => command.name);

const slugTakingCommands = new Set(["add", "open", "parity"]);

export function completions(input: string): {
  head: string;
  options: string[];
} {
  const match = /^(\S*)(\s+)?(.*)$/.exec(input);
  if (!match) return { head: "", options: [] };
  const [, word, space, rest] = match;
  if (!space) {
    return {
      head: "",
      options: commandNames.filter((name) => name.startsWith(word.toLowerCase())),
    };
  }
  const command = word.toLowerCase();
  const head = `${word} `;
  if (command === "theme") {
    return { head, options: themes.filter((theme) => theme.startsWith(rest)) };
  }
  if (slugTakingCommands.has(command) && !rest.includes(" ")) {
    const pool = command === "add" ? ["--all", ...blocksBySlug.map((b) => b.slug)] : blocksBySlug.map((b) => b.slug);
    return {
      head,
      options: rest ? pool.filter((slug) => slug.startsWith(rest.toLowerCase())) : [],
    };
  }
  return { head, options: [] };
}

export function commonPrefix(values: string[]) {
  if (!values.length) return "";
  let prefix = values[0];
  for (const value of values) {
    while (!value.startsWith(prefix)) prefix = prefix.slice(0, -1);
  }
  return prefix;
}

function distance(a: string, b: string) {
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        previous + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      previous = current;
    }
  }
  return row[b.length];
}

export function suggestSlugs(query: string, limit = 3) {
  const direct = searchBlocks(query).slice(0, limit);
  if (direct.length) return direct.map((block) => block.slug);
  return blocksBySlug
    .map((block) => ({ slug: block.slug, score: distance(query, block.slug) }))
    .filter((entry) => entry.score <= Math.max(3, Math.floor(query.length / 3)))
    .sort((left, right) => left.score - right.score)
    .slice(0, limit)
    .map((entry) => entry.slug);
}

export type Details = {
  license: string;
  files: { path: string; target: string }[];
  parity: {
    commit: string;
    repository: string;
    source: string;
    referenceVideo: string;
    hyperframesVideo: string;
    frameCount: number;
    meanSsim: number;
    pass: boolean;
  } | null;
};

type RawDetails = {
  item: { license: string; files: { path: string; target: string }[] };
  parity: {
    origin: { repository: string; commit: string; source: string };
    artifacts: { referenceVideo: string; hyperframesVideo: string };
    result: { frameCount: number; meanSsim: number; pass: boolean };
  } | null;
};

const detailCache = new Map<string, Promise<Details>>();

export function loadDetails(slug: string): Promise<Details> {
  let pending = detailCache.get(slug);
  if (!pending) {
    pending = fetch(`/registry/blocks/${encodeURIComponent(slug)}/catalog.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`manifest ${response.status}`);
        return response.json() as Promise<RawDetails>;
      })
      .then((raw) => ({
        license: raw.item.license,
        files: raw.item.files.map(({ path, target }) => ({ path, target })),
        parity: raw.parity
          ? {
              commit: raw.parity.origin.commit,
              repository: raw.parity.origin.repository,
              source: raw.parity.origin.source,
              referenceVideo: raw.parity.artifacts.referenceVideo,
              hyperframesVideo: raw.parity.artifacts.hyperframesVideo,
              frameCount: raw.parity.result.frameCount,
              meanSsim: raw.parity.result.meanSsim,
              pass: raw.parity.result.pass,
            }
          : null,
      }));
    pending.catch(() => detailCache.delete(slug));
    detailCache.set(slug, pending);
  }
  return pending;
}

export type ScanEntry = {
  slug: string;
  ssim: number;
  pass: boolean;
  frames: number;
  commit: string;
};

export type ScanState = {
  read: number;
  total: number;
  failed: number;
  entries: ScanEntry[];
  done: boolean;
};

let scan: ScanState = {
  read: 0,
  total: blocks.length,
  failed: 0,
  entries: [],
  done: false,
};
let scanStarted = false;
const scanListeners = new Set<(state: ScanState) => void>();

export function subscribeScan(listener: (state: ScanState) => void) {
  scanListeners.add(listener);
  listener(scan);
  if (!scanStarted) startScan();
  return () => {
    scanListeners.delete(listener);
  };
}

function startScan() {
  scanStarted = true;
  const queue = blocks.map((block) => block.slug);
  const entries: ScanEntry[] = [];
  let read = 0;
  let failed = 0;
  let frame = 0;
  const publish = (done = false) => {
    scan = { read, total: blocks.length, failed, entries: [...entries], done };
    scanListeners.forEach((listener) => listener(scan));
  };
  const schedule = () => {
    if (!frame) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        publish();
      });
    }
  };
  const worker = async (): Promise<void> => {
    const slug = queue.shift();
    if (!slug) return;
    try {
      const details = await loadDetails(slug);
      if (details.parity) {
        entries.push({
          slug,
          ssim: details.parity.meanSsim,
          pass: details.parity.pass,
          frames: details.parity.frameCount,
          commit: details.parity.commit,
        });
      }
    } catch {
      failed += 1;
    }
    read += 1;
    schedule();
    return worker();
  };
  void Promise.all(Array.from({ length: 8 }, worker)).then(() => {
    cancelAnimationFrame(frame);
    publish(true);
  });
}

export function shortCommit(commit: string) {
  return commit.slice(0, 7);
}

export function repoPath(url: string) {
  return url.replace(/^https?:\/\//, "");
}
