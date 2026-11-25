import {
  blockBySlug,
  blocks,
  categories,
  showcases,
  type Block,
  type Category,
  type Showcase,
} from "../shared/data";
import atlas from "./assets/atlas.json";
import atlasWideUrl from "./assets/atlas-wide.webp";
import atlasIconsUrl from "./assets/atlas-icons.webp";
import atlasShowcasesUrl from "./assets/atlas-showcases.webp";

export type Rect = { x: number; y: number; w: number; h: number };

export type FrameId = "home" | Category | "showcases";

export type Sprite = {
  url: string;
  sheetWidth: number;
  sheetHeight: number;
  cellWidth: number;
  cellHeight: number;
  col: number;
  row: number;
};

export type BlockItem = Rect & {
  kind: "block";
  id: string;
  index: number;
  frame: FrameId;
  block: Block;
  sprite: Sprite | null;
};

export type ShowcaseItem = Rect & {
  kind: "showcase";
  id: string;
  index: number;
  frame: "showcases";
  showcase: Showcase;
  sprite: Sprite | null;
};

export type BoardItem = BlockItem | ShowcaseItem;

export type BoardSection = { label: string; count: number; x: number; y: number; w: number };

export type BoardFrame = Rect & {
  id: FrameId;
  key: string;
  title: string;
  count: number;
  unit: string;
  blurb: string;
  href: string;
  tint: string;
  sections: BoardSection[];
};

export type Sticky = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  tone: "yellow" | "orange" | "blue" | "green";
  rotate: number;
  eyebrow?: string;
  text: string;
};

export type Connector = { id: string; from: [number, number]; to: [number, number]; bend: number };

export type Pin = {
  id: string;
  target: string;
  x: number;
  y: number;
  title: string;
  text: string;
  href?: string;
  linkLabel?: string;
};

export type CursorSpec = {
  id: string;
  label: string;
  color: string;
  frame: FrameId;
  targets: [number, number][];
};

export type World = {
  portrait: boolean;
  frames: BoardFrame[];
  frameById: Map<FrameId, BoardFrame>;
  items: BoardItem[];
  itemById: Map<string, BoardItem>;
  stickies: Sticky[];
  connectors: Connector[];
  pins: Pin[];
  cursors: CursorSpec[];
  bounds: Rect;
  hero: Rect;
  heroAnchors: { install: [number, number]; player: [number, number] };
};

/** Tile names sit above each tile, like layer names on a design board. */
export const LABEL_HEIGHT = 26;

type GridSpec = {
  tileW: number;
  tileH: number;
  gap: number;
  columns: number;
  perColumn: number;
};

type Metrics = {
  pad: number;
  header: number;
  sectionHead: number;
  sectionGap: number;
  columnGap: number;
};

/** Wide frames so a fly-to lands on the title and the first rows at a readable zoom. */
const desktopGrids: Record<Category | "showcases", GridSpec> = {
  components: { tileW: 248, tileH: 140, gap: 18, columns: 2, perColumn: 3 },
  primitives: { tileW: 248, tileH: 140, gap: 18, columns: 2, perColumn: 3 },
  shaders: { tileW: 300, tileH: 168, gap: 20, columns: 1, perColumn: 4 },
  icons: { tileW: 100, tileH: 100, gap: 14, columns: 2, perColumn: 6 },
  showcases: { tileW: 380, tileH: 214, gap: 22, columns: 1, perColumn: 3 },
};

const desktopMetrics: Metrics = {
  pad: 72,
  header: 250,
  sectionHead: 64,
  sectionGap: 56,
  columnGap: 88,
};

/** One column on a phone, so a frame is a strip you can actually read. */
const portraitGrids: Record<Category | "showcases", GridSpec> = {
  components: { tileW: 280, tileH: 158, gap: 14, columns: 1, perColumn: 1 },
  primitives: { tileW: 280, tileH: 158, gap: 14, columns: 1, perColumn: 1 },
  shaders: { tileW: 280, tileH: 158, gap: 14, columns: 1, perColumn: 1 },
  icons: { tileW: 68, tileH: 68, gap: 10, columns: 1, perColumn: 4 },
  showcases: { tileW: 280, tileH: 158, gap: 16, columns: 1, perColumn: 1 },
};

const portraitMetrics: Metrics = {
  pad: 20,
  header: 150,
  sectionHead: 40,
  sectionGap: 28,
  columnGap: 20,
};

const tints: Record<FrameId, string> = {
  home: "#ffffff",
  components: "#fbeee6",
  primitives: "#e8f1ea",
  shaders: "#ecebf6",
  icons: "#f6ecf1",
  showcases: "#eef0f6",
};

const frameKeys: Record<FrameId, string> = {
  home: "0",
  components: "1",
  primitives: "2",
  shaders: "3",
  icons: "4",
  showcases: "5",
};

const spriteIndex = new Map<string, Sprite>();
{
  const sheets = [
    { data: atlas.wide, url: atlasWideUrl },
    { data: atlas.icons, url: atlasIconsUrl },
    { data: atlas.showcases, url: atlasShowcasesUrl, prefix: "showcase:" },
  ];
  for (const { data, url, prefix = "" } of sheets as {
    data: { cols: number; cell: number[]; slugs: string[] };
    url: string;
    prefix?: string;
  }[]) {
    const [cellWidth, cellHeight] = data.cell;
    const rows = Math.ceil(data.slugs.length / data.cols);
    data.slugs.forEach((slug, index) => {
      spriteIndex.set(prefix + slug, {
        url,
        sheetWidth: data.cols * cellWidth,
        sheetHeight: rows * cellHeight,
        cellWidth,
        cellHeight,
        col: index % data.cols,
        row: Math.floor(index / data.cols),
      });
    });
  }
}

type Group = { label: string; members: Block[] };

function groupsFor(category: Category): Group[] {
  const members = blocks.filter((block) => block.category === category);
  if (category === "shaders") return [{ label: "", members }];
  const bySection = new Map<string, Block[]>();
  for (const block of members) {
    const key = block.section ?? "Other";
    bySection.set(key, [...(bySection.get(key) ?? []), block]);
  }
  return [...bySection.entries()]
    .map(([label, list]) => ({ label, members: list }))
    .sort((a, b) => b.members.length - a.members.length);
}

type Placed = { sections: BoardSection[]; tiles: (Rect & { block: Block })[]; w: number; h: number };

/** Greedy masonry: each section drops into the shortest column. */
function packSections(groups: Group[], grid: GridSpec, metrics: Metrics): Placed {
  const pitchX = grid.tileW + grid.gap;
  const pitchY = grid.tileH + LABEL_HEIGHT + grid.gap;
  const columnWidth = grid.perColumn * pitchX - grid.gap;
  const heights = new Array(grid.columns).fill(0) as number[];
  const sections: BoardSection[] = [];
  const tiles: Placed["tiles"] = [];
  const titled = groups.length > 1;

  for (const group of groups) {
    const column = heights.indexOf(Math.min(...heights));
    const x = column * (columnWidth + metrics.columnGap);
    let y = heights[column] + (heights[column] > 0 ? metrics.sectionGap : 0);
    if (titled) {
      sections.push({ label: group.label, count: group.members.length, x, y, w: columnWidth });
      y += metrics.sectionHead;
    }
    group.members.forEach((block, index) => {
      tiles.push({
        block,
        x: x + (index % grid.perColumn) * pitchX,
        y: y + LABEL_HEIGHT + Math.floor(index / grid.perColumn) * pitchY,
        w: grid.tileW,
        h: grid.tileH,
      });
    });
    const rows = Math.ceil(group.members.length / grid.perColumn);
    heights[column] = y + rows * pitchY - grid.gap;
  }

  return {
    sections,
    tiles,
    w: grid.columns * columnWidth + (grid.columns - 1) * metrics.columnGap,
    h: Math.max(...heights),
  };
}

type FrameDraft = {
  id: FrameId;
  w: number;
  h: number;
  place: (x: number, y: number) => void;
};

function categoryFrame(
  category: Category,
  frames: BoardFrame[],
  items: BoardItem[],
  grid: GridSpec,
  metrics: Metrics,
): FrameDraft {
  const meta = categories.find((entry) => entry.id === category)!;
  const packed = packSections(groupsFor(category), grid, metrics);
  const w = packed.w + metrics.pad * 2;
  const h = packed.h + metrics.pad * 2 + metrics.header;
  return {
    id: category,
    w,
    h,
    place(x, y) {
      const ox = x + metrics.pad;
      const oy = y + metrics.pad + metrics.header;
      frames.push({
        id: category,
        key: frameKeys[category],
        title: meta.label,
        count: meta.count,
        unit: category === "icons" ? "icons" : "blocks",
        blurb: meta.blurb,
        href: meta.href,
        tint: tints[category],
        x,
        y,
        w,
        h,
        sections: packed.sections.map((section) => ({
          ...section,
          x: section.x + ox,
          y: section.y + oy,
        })),
      });
      for (const tile of packed.tiles) {
        items.push({
          kind: "block",
          id: tile.block.slug,
          index: items.length,
          frame: category,
          block: tile.block,
          sprite: spriteIndex.get(tile.block.slug) ?? null,
          x: tile.x + ox,
          y: tile.y + oy,
          w: tile.w,
          h: tile.h,
        });
      }
    },
  };
}

function showcaseFrame(frames: BoardFrame[], items: BoardItem[], metrics: Metrics, grid: GridSpec): FrameDraft {
  const pitchX = grid.tileW + grid.gap;
  const pitchY = grid.tileH + LABEL_HEIGHT + grid.gap;
  const cols = grid.perColumn;
  const rows = Math.ceil(showcases.length / cols);
  const innerW = cols * pitchX - grid.gap;
  const innerH = rows * pitchY - grid.gap;
  const w = innerW + metrics.pad * 2;
  const h = innerH + metrics.pad * 2 + metrics.header;
  return {
    id: "showcases",
    w,
    h,
    place(x, y) {
      frames.push({
        id: "showcases",
        key: frameKeys.showcases,
        title: "Showcases",
        count: showcases.length,
        unit: "films",
        blurb: "Finished films composed from the blocks on this board.",
        href: "/showcases",
        tint: tints.showcases,
        x,
        y,
        w,
        h,
        sections: [],
      });
      showcases.forEach((showcase, index) => {
        items.push({
          kind: "showcase",
          id: `showcase:${showcase.slug}`,
          index: items.length,
          frame: "showcases",
          showcase,
          sprite: spriteIndex.get(`showcase:${showcase.slug}`) ?? null,
          x: x + metrics.pad + (index % cols) * pitchX,
          y: y + metrics.pad + metrics.header + LABEL_HEIGHT + Math.floor(index / cols) * pitchY,
          w: grid.tileW,
          h: grid.tileH,
        });
      });
    },
  };
}

function center(rect: Rect): [number, number] {
  return [rect.x + rect.w / 2, rect.y + rect.h / 2];
}

/** Deterministic pseudo-random sequence so cursors wander the same way every visit. */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildWorld(portrait: boolean): World {
  const frames: BoardFrame[] = [];
  const items: BoardItem[] = [];

  const hero: Rect = portrait
    ? { x: 0, y: 0, w: 380, h: 680 }
    : { x: 0, y: 0, w: 1280, h: 720 };

  frames.push({
    id: "home",
    key: frameKeys.home,
    title: "Home",
    count: 0,
    unit: "",
    blurb: "",
    href: "/",
    tint: tints.home,
    ...hero,
    sections: [],
  });

  const metrics = portrait ? portraitMetrics : desktopMetrics;
  const grids = portrait ? portraitGrids : desktopGrids;
  const drafts = {
    components: categoryFrame("components", frames, items, grids.components, metrics),
    primitives: categoryFrame("primitives", frames, items, grids.primitives, metrics),
    shaders: categoryFrame("shaders", frames, items, grids.shaders, metrics),
    icons: categoryFrame("icons", frames, items, grids.icons, metrics),
    showcases: showcaseFrame(frames, items, metrics, grids.showcases),
  };

  const gap = 160;
  const heroCx = hero.x + hero.w / 2;
  const heroBottom = hero.y + hero.h;

  const showcasesX = portrait
    ? hero.x + hero.w - drafts.showcases.w
    : heroCx - drafts.showcases.w / 2;
  const showcasesY = hero.y - 220 - drafts.showcases.h;
  drafts.showcases.place(showcasesX, showcasesY);

  const primitivesX = heroCx - drafts.primitives.w / 2;
  drafts.primitives.place(primitivesX, heroBottom + (portrait ? 900 : 460));

  const rightX = Math.max(hero.x + hero.w, showcasesX + drafts.showcases.w) + gap;
  const shadersY = hero.y - (portrait ? 330 : 520);
  drafts.shaders.place(rightX, shadersY);
  drafts.icons.place(rightX, shadersY + drafts.shaders.h + gap);

  const leftX = Math.min(hero.x, showcasesX, primitivesX) - gap;
  drafts.components.place(leftX - drafts.components.w, showcasesY);

  const frameById = new Map(frames.map((frame) => [frame.id, frame]));
  const itemById = new Map(items.map((item) => [item.id, item]));

  const bounds = frames.reduce<Rect>(
    (acc, frame) => {
      const x1 = Math.min(acc.x, frame.x);
      const y1 = Math.min(acc.y, frame.y - 40);
      const x2 = Math.max(acc.x + acc.w, frame.x + frame.w);
      const y2 = Math.max(acc.y + acc.h, frame.y + frame.h);
      return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    },
    { ...hero },
  );

  const install: [number, number] = portrait
    ? [hero.x + 300, hero.y + 366]
    : [hero.x + 612, hero.y + 578];
  const player: [number, number] = portrait
    ? [hero.x + hero.w / 2, hero.y + 610]
    : [hero.x + 920, hero.y + 360];

  const componentsFrame = frameById.get("components")!;

  const stickies: Sticky[] = [];
  const connectors: Connector[] = [];

  if (portrait) {
    stickies.push(
      {
        id: "step-1",
        x: hero.x - 14,
        y: heroBottom + 220,
        w: 196,
        h: 168,
        tone: "orange",
        rotate: -3,
        eyebrow: "01 Browse",
        text: "Every tile is a real block. Zoom in and it plays.",
      },
      {
        id: "step-2",
        x: hero.x + 196,
        y: heroBottom + 248,
        w: 196,
        h: 168,
        tone: "blue",
        rotate: 2,
        eyebrow: "02 Customize",
        text: "Change supported variables in the browser.",
      },
      {
        id: "step-3",
        x: hero.x - 4,
        y: heroBottom + 436,
        w: 196,
        h: 168,
        tone: "green",
        rotate: -1.5,
        eyebrow: "03 Own it",
        text: "Install the source. Edit it like your own code.",
      },
      {
        id: "tips",
        x: hero.x + 200,
        y: heroBottom + 460,
        w: 190,
        h: 168,
        tone: "yellow",
        rotate: 3,
        eyebrow: "Moving around",
        text: "Drag to pan. Pinch to zoom. Tap a tile.",
      },
    );
  } else {
    stickies.push(
      {
        id: "step-1",
        x: hero.x + 30,
        y: heroBottom + 64,
        w: 250,
        h: 196,
        tone: "orange",
        rotate: -2.5,
        eyebrow: "01 Browse",
        text: "Every tile is a real block. Zoom in and it plays.",
      },
      {
        id: "step-2",
        x: hero.x + 318,
        y: heroBottom + 96,
        w: 250,
        h: 196,
        tone: "blue",
        rotate: 1.5,
        eyebrow: "02 Customize",
        text: "Change supported variables in the browser first.",
      },
      {
        id: "step-3",
        x: hero.x + 606,
        y: heroBottom + 58,
        w: 250,
        h: 196,
        tone: "green",
        rotate: -1,
        eyebrow: "03 Own it",
        text: "Install the source. No runtime dependency.",
      },
      {
        id: "tips",
        x: hero.x + hero.w - 330,
        y: heroBottom + 84,
        w: 290,
        h: 196,
        tone: "yellow",
        rotate: 2.5,
        eyebrow: "Moving around",
        text: "Drag to pan. Pinch or ⌘ + scroll to zoom. Keys 1–5 jump to a frame.",
      },
      {
        id: "parity",
        x: componentsFrame.x + componentsFrame.w - 360,
        y: componentsFrame.y + 78,
        w: 268,
        h: 168,
        tone: "yellow",
        rotate: 2,
        eyebrow: "Parity",
        text: "Checked frame by frame with SSIM, against a pinned commit.",
      },
    );
    connectors.push(
      {
        id: "step-1",
        from: [hero.x + 30, heroBottom + 170],
        to: [componentsFrame.x + componentsFrame.w + 14, heroBottom + 30],
        bend: -0.3,
      },
      {
        id: "step-3",
        from: [hero.x + 760, heroBottom + 58],
        to: [install[0], install[1]],
        bend: 0.22,
      },
    );
  }

  const pins: Pin[] = [];
  const pinOn = (
    slug: string,
    title: string,
    text: string,
    link?: { href: string; label: string },
  ) => {
    const item = itemById.get(slug);
    if (!item) return;
    pins.push({
      id: `pin-${slug}`,
      target: slug,
      x: item.x + item.w,
      y: item.y,
      title,
      text,
      href: link?.href,
      linkLabel: link?.label,
    });
  };
  const remocnPick = blockBySlug.get("kinetic-warp");
  const snapcnPick = blockBySlug.get("snapcn-orbit-gallery");
  const original = blocks.find((block) => block.source.id === "hyfrme");
  if (original) {
    pinOn(original.slug, "Hyfrme original", `${original.title} is the one block made here. Everything else is a verified port.`);
  }
  if (remocnPick) {
    pinOn(remocnPick.slug, "Ported from Remocn", "Rendered at a pinned Remocn commit and compared frame by frame with SSIM. The MIT notice ships with the source.", {
      href: remocnPick.source.repository,
      label: "Remocn on GitHub",
    });
  }
  if (snapcnPick) {
    pinOn(snapcnPick.slug, "Ported from Snapcn", "Snapcn ports keep their license and asset credits. Every file you install says where it came from.", {
      href: snapcnPick.source.repository,
      label: "Snapcn on GitHub",
    });
  }
  const shaderPick = itemById.get("shader-liquid-metal");
  if (shaderPick) {
    pinOn("shader-liquid-metal", "Shaders are deterministic too", "GPU shaders render the same frame for the same time, so they pass the same SSIM check as everything else.");
  }

  const random = seeded(7);
  const cursorFor = (id: string, label: string, color: string, frame: FrameId): CursorSpec => {
    const pool = items.filter((item) => item.frame === frame);
    const targets: [number, number][] = [];
    for (let i = 0; i < 10; i += 1) {
      const item = pool[Math.floor(random() * pool.length)];
      targets.push([item.x + item.w * (0.3 + random() * 0.5), item.y + item.h * (0.35 + random() * 0.45)]);
    }
    return { id, label, color, frame, targets };
  };

  const cursors: CursorSpec[] = [
    cursorFor("components", "Components", "#ff6b3d", "components"),
    cursorFor("primitives", "Primitives", "#12a26b", "primitives"),
    cursorFor("shaders", "Shaders", "#8a5cf6", "shaders"),
    cursorFor("icons", "Icons", "#e5487f", "icons"),
  ];

  return {
    portrait,
    frames,
    frameById,
    items,
    itemById,
    stickies,
    connectors,
    pins,
    cursors,
    bounds,
    hero,
    heroAnchors: { install, player },
  };
}

export function itemCenter(item: Rect) {
  return center(item);
}

export function unionRect(rects: Rect[]): Rect | null {
  if (!rects.length) return null;
  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;
  for (const rect of rects) {
    x1 = Math.min(x1, rect.x);
    y1 = Math.min(y1, rect.y);
    x2 = Math.max(x2, rect.x + rect.w);
    y2 = Math.max(y2, rect.y + rect.h);
  }
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
}
