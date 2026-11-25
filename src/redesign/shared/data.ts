import {
  catalog,
  catalogSources,
  cardDescription,
  catalogDescriptor,
  categoryFor,
  categoryLabels,
  taxonomyFor,
  type CatalogCategory,
  type CatalogEntry,
} from "../../catalog";
import { showcases, type Showcase } from "../../showcases";

export type Category = Exclude<CatalogCategory, "all">;

export type Block = {
  slug: string;
  title: string;
  description: string;
  descriptor: string;
  category: Category;
  categoryLabel: string;
  section?: string;
  group?: string;
  source: { id: string; label: string; repository: string };
  tags: string[];
  width: number;
  height: number;
  duration: number;
  href: string;
  poster: string;
  video: string;
  installCommand: string;
};

export const githubUrl = "https://github.com/AksharP5/hyfrme";
export const noticesUrl = `${githubUrl}/blob/main/THIRD_PARTY_NOTICES.md`;
export const cliPackage = "hyfrme@latest";
export const installAllCommand = `npx ${cliPackage} add --all`;
export const installCommandFor = (slug: string) =>
  `npx ${cliPackage} add ${slug}`;

export const packageManagers = [
  { id: "npm", command: (args: string) => `npx ${cliPackage} ${args}` },
  { id: "pnpm", command: (args: string) => `pnpm dlx ${cliPackage} ${args}` },
  {
    id: "yarn",
    command: (args: string) =>
      `YARN_NPM_PREAPPROVED_PACKAGES=hyfrme yarn dlx ${cliPackage} ${args}`,
  },
  { id: "bun", command: (args: string) => `bunx ${cliPackage} ${args}` },
] as const;

function toBlock(entry: CatalogEntry): Block {
  const category = categoryFor(entry);
  const taxonomy = taxonomyFor(entry);
  const slug = entry.item.name;
  return {
    slug,
    title: entry.item.title,
    description: cardDescription(entry),
    descriptor: catalogDescriptor(entry),
    category,
    categoryLabel: categoryLabels[category],
    section: taxonomy?.section.label,
    group: taxonomy?.group?.label,
    source: entry.source,
    tags: entry.item.tags,
    width: entry.item.dimensions.width,
    height: entry.item.dimensions.height,
    duration: entry.item.duration,
    href: `/components/${slug}`,
    poster: `/previews/${slug}/thumbnail.webp`,
    video: `/previews/${slug}/hyperframes.mp4`,
    installCommand: installCommandFor(slug),
  };
}

export const blocks: Block[] = catalog.map(toBlock);
export const blockBySlug = new Map(blocks.map((block) => [block.slug, block]));

export function pick(slugs: readonly string[]): Block[] {
  return slugs
    .map((slug) => blockBySlug.get(slug))
    .filter((block): block is Block => Boolean(block));
}

export const categories: {
  id: Category;
  label: string;
  blurb: string;
  href: string;
  count: number;
  cover: string;
}[] = (
  [
    [
      "components",
      "Cinematic text, charts, reveals, transitions, and full scenes.",
      "kinetic-warp",
    ],
    [
      "primitives",
      "Buttons, inputs, dialogs, and product UI animated on the frame.",
      "chat-flow",
    ],
    [
      "shaders",
      "Procedural backgrounds, distortions, and GPU-driven texture.",
      "shader-liquid-metal",
    ],
    [
      "icons",
      "Familiar Lucide shapes re-authored as deterministic motion.",
      "icon-sparkles",
    ],
  ] as const
).map(([id, blurb, cover]) => ({
  id,
  label: categoryLabels[id],
  blurb,
  href: `/components?category=${id}`,
  count: blocks.filter((block) => block.category === id).length,
  cover,
}));

export const totalBlocks = blocks.length;

export const sources = catalogSources.map((source) => ({
  ...source,
  count: blocks.filter((block) => block.source.id === source.id).length,
}));

export { showcases, type Showcase };

/**
 * Previews whose motion reads well at a glance. Their first frames are not
 * blank, so they also work as static posters.
 */
export const featuredSlugs = [
  "kinetic-warp",
  "shader-liquid-metal",
  "snapcn-orbit-gallery",
  "chat-to-preview-layout",
  "extrude-pop",
  "ember-burn",
  "snapcn-hero-launch",
  "matrix-decode",
  "github-stars",
  "perspective-squeeze",
  "glass-code-block",
  "shader-lights-tunnel",
  "snapcn-moodboard-reveal",
  "release-teaser",
  "animated-bar-chart",
  "hologram",
  "snapcn-announce-title",
  "halftone-print",
  "infinite-bento-pan",
  "claude-code",
  "shader-metaballs",
  "launch-anything",
  "rush-type",
  "snapcn-phone-frame",
] as const;

export const featured = pick(featuredSlugs);

export const featuredBySection = {
  typography: pick([
    "kinetic-warp",
    "extrude-pop",
    "matrix-decode",
    "stretch-in",
    "rush-type",
    "snapcn-word-gather",
  ]),
  interface: pick([
    "chat-to-preview-layout",
    "claude-code",
    "glass-code-block",
    "snapcn-status-cycle",
    "chat-flow",
    "checkout-flow",
  ]),
  shaders: pick([
    "shader-liquid-metal",
    "shader-lights-tunnel",
    "shader-metaballs",
    "shader-god-rays",
    "shader-swirl",
    "shader-smoke-ring",
  ]),
  scenes: pick([
    "snapcn-orbit-gallery",
    "snapcn-hero-launch",
    "release-teaser",
    "launch-anything",
    "infinite-bento-pan",
    "snapcn-moodboard-reveal",
  ]),
  transitions: pick([
    "ember-burn",
    "ripple-zoom",
    "glitch-cut",
    "particle-dissolve",
    "whip-pan",
    "displacement",
  ]),
  icons: pick([
    "icon-sparkles",
    "icon-rocket",
    "icon-heart",
    "icon-bell",
    "icon-zap",
    "icon-party-popper",
    "icon-trophy",
    "icon-send",
  ]),
};

export function searchBlocks(query: string, category?: Category | "all") {
  const normalized = query.trim().toLowerCase();
  return blocks.filter((block) => {
    if (category && category !== "all" && block.category !== category)
      return false;
    if (!normalized) return true;
    return [
      block.slug,
      block.title,
      block.description,
      block.descriptor,
      block.source.label,
      ...block.tags,
    ]
      .join(" ")
      .toLowerCase()
      .includes(normalized);
  });
}

export function formatDuration(seconds: number) {
  return `${seconds.toFixed(1)}s`;
}

export function timecode(seconds: number, fps = 30) {
  const frames = Math.round(seconds * fps);
  const f = frames % fps;
  const s = Math.floor(frames / fps) % 60;
  const m = Math.floor(frames / fps / 60);
  return [m, s, f].map((value) => String(value).padStart(2, "0")).join(":");
}
