import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type MutableRefObject,
} from "react";
import { searchBlocks, type Category } from "../shared/data";
import { usePageVisible, useReducedMotion } from "../shared/hooks";
import { Camera, type Insets, type View } from "./camera";
import { FramesNav, StatusBar, Toolbar, ZoomBar } from "./Chrome";
import { Inspector } from "./Inspector";
import { Minimap, type MinimapGeometry } from "./Minimap";
import {
  ConnectorView,
  FrameView,
  HeroFrame,
  StickyView,
  Tile,
  itemMeta,
  lodFor,
  zoomBucket,
  type Lod,
} from "./parts";
import { useEvent, useMedia } from "./useEvent";
import {
  buildWorld,
  LABEL_HEIGHT,
  unionRect,
  type BoardItem,
  type FrameId,
  type Rect,
  type World,
} from "./world";

export type BoardApi = {
  flyToFrame: (id: FrameId) => void;
  select: (id: string) => void;
};

type Layout = { portrait: boolean; wide: boolean; inspector: boolean };

function insetsFor({ portrait, wide, inspector }: Layout, height: number): Insets {
  if (portrait) {
    return {
      top: 136,
      right: 12,
      left: 12,
      bottom: inspector ? Math.round(height * 0.58) : 72,
    };
  }
  return { top: wide ? 76 : 128, right: inspector ? 388 : 20, bottom: 64, left: wide ? 244 : 20 };
}

/** Home keeps the hero readable and leaves the neighbouring frame in view on the right. */
function homeView(world: World, camera: Camera): View {
  const { w, h } = camera.usable;
  const hero = world.hero;
  if (world.portrait) return camera.fit(hero, { padding: 8, maxZoom: 1.02 });
  const notes = 340;
  const z = Math.min(1, Math.max(0.4, Math.min((w * 0.72) / hero.w, (h - 20) / (hero.h + notes))));
  return [hero.x - 28 / z + w / (2 * z), hero.y - 40 / z + h / (2 * z), w / z];
}

/**
 * Tall frames stay at a readable zoom and open on their title.
 * Short frames still fit whole.
 */
function frameFocus(frame: Rect, camera: Camera, portrait: boolean): Rect {
  const pad = portrait ? 16 : 44;
  const minZ = portrait ? 0.78 : 0.52;
  const usable = camera.usable;
  const fitZ = Math.min(
    1,
    (usable.w - pad * 2) / Math.max(1, frame.w),
    (usable.h - pad * 2) / Math.max(1, frame.h),
  );
  if (fitZ >= minZ) return frame;
  const viewW = (usable.w - pad * 2) / minZ;
  const viewH = (usable.h - pad * 2) / minZ;
  return {
    x: frame.x,
    y: frame.y,
    w: Math.min(frame.w, viewW),
    h: Math.min(frame.h, viewH),
  };
}

function focusRect(item: Rect, portrait: boolean): Rect {
  const scale = portrait ? 1.3 : 2.6;
  const h = item.h + LABEL_HEIGHT;
  const w = item.w * scale;
  const hh = h * scale;
  return { x: item.x + item.w / 2 - w / 2, y: item.y - LABEL_HEIGHT + h / 2 - hh / 2, w, h: hh };
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const frameKeys: Record<string, FrameId> = {
  "0": "home",
  "1": "components",
  "2": "primitives",
  "3": "shaders",
  "4": "icons",
  "5": "showcases",
};

const tourOrder: FrameId[] = ["components", "primitives", "shaders", "icons", "showcases", "home"];

function sameList(a: readonly (number | string)[], b: readonly (number | string)[]) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

export function Board({ apiRef }: { apiRef: MutableRefObject<BoardApi | null> }) {
  const portrait = useMedia("(max-width: 960px)");
  const wide = useMedia("(min-width: 1360px)");
  const coarse = useMedia("(pointer: coarse)");
  const reduced = useReducedMotion();
  const pageVisible = usePageVisible();
  const world = useMemo(() => buildWorld(portrait), [portrait]);

  const cameraRef = useRef<Camera | null>(null);
  if (!cameraRef.current) cameraRef.current = new Camera();
  const camera = cameraRef.current;

  const stageRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLCanvasElement>(null);
  const selectionRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const zoomTextRef = useRef<HTMLOutputElement>(null);
  const coordRef = useRef<HTMLSpanElement>(null);
  const miniViewRef = useRef<HTMLDivElement>(null);
  const miniGeometry = useRef<MinimapGeometry>({ scale: 1, ox: 0, oy: 0 });
  const searchInputRef = useRef<HTMLInputElement>(null);
  const frameLabelRefs = useRef(new Map<string, HTMLButtonElement>());
  const pinRefs = useRef(new Map<string, HTMLDivElement>());
  const cursorRefs = useRef(new Map<string, HTMLDivElement>());

  const [visible, setVisible] = useState<number[]>([]);
  const [lod, setLod] = useState<Lod>("far");
  const [live, setLive] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Category | "all">("all");
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeFrame, setActiveFrame] = useState<FrameId>("home");
  const [engaged, setEngaged] = useState(false);
  const [landed, setLanded] = useState(false);
  const [touring, setTouring] = useState<string | null>(null);
  const [openPin, setOpenPin] = useState<string | null>(null);
  const [stageVisible, setStageVisible] = useState(true);

  const state = useRef({
    world,
    visible: [] as number[],
    lod: "far" as Lod,
    bucket: -1,
    live: [] as string[],
    selected: null as string | null,
    hover: null as string | null,
    active: "home" as FrameId,
    engaged: false,
    landed: false,
    reduced,
    portrait,
    lastMove: 0,
    liveDirty: true,
    running: false,
    tour: null as { step: number; timer: number } | null,
    suppressClick: false,
  });
  state.current.world = world;
  state.current.reduced = reduced;
  state.current.portrait = portrait;
  camera.reducedMotion = reduced;

  const searching = query.trim().length > 0 || filter !== "all";
  const results = useMemo(() => (searching ? searchBlocks(query, filter) : []), [searching, query, filter]);
  const matchSet = useMemo(() => {
    if (!searching) return null;
    const set = new Set(results.map((block) => block.slug));
    const needle = query.trim().toLowerCase();
    if (filter === "all" && needle) {
      for (const item of world.items) {
        if (item.kind !== "showcase") continue;
        const text = `${item.showcase.title} ${item.showcase.description}`.toLowerCase();
        if (text.includes(needle)) set.add(item.id);
      }
    }
    return set;
  }, [searching, results, query, filter, world]);

  const selectedItem = selectedId ? world.itemById.get(selectedId) ?? null : null;
  const showcaseLinks = useMemo(() => {
    if (!selectedItem || selectedItem.kind !== "showcase") return null;
    return selectedItem.showcase.components
      .map((slug) => world.itemById.get(slug))
      .filter((item): item is BoardItem => Boolean(item));
  }, [selectedItem, world]);
  const linkSet = useMemo(
    () => (showcaseLinks ? new Set(showcaseLinks.map((item) => item.id)) : null),
    [showcaseLinks],
  );
  const highlight = matchSet ?? linkSet;
  const searchKey = searching ? `${filter}:${query.trim().toLowerCase()}` : "";

  useEffect(() => {
    if (!searchKey || !matchSet?.size) return;
    const matches = state.current.world.items.filter((item) => matchSet.has(item.id));
    const rect = unionRect(matches);
    if (!rect) return;
    const s = state.current;
    if (window.scrollY > 8) window.scrollTo({ top: 0, behavior: s.reduced ? "auto" : "smooth" });
    if (matches.length === 1) camera.flyTo(focusRect(matches[0], s.portrait), { padding: 16, maxZoom: 1.6 });
    else camera.flyTo(rect, { padding: s.portrait ? 24 : 80, maxZoom: 1.05, minZoom: 0.2 });
    wake();
  }, [searchKey]);

  /* ---------- rendering the camera ---------- */

  const layoutRef = useRef<Layout>({ portrait, wide, inspector: false });
  layoutRef.current = { portrait, wide, inspector: Boolean(selectedId) };

  const applyInsets = (inspector = Boolean(state.current.selected)) => {
    const height = viewportRef.current?.clientHeight ?? window.innerHeight;
    camera.setInsets(insetsFor({ ...layoutRef.current, inspector }, height));
  };

  const drawGrid = () => {
    const canvas = gridRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = camera.width;
    const h = camera.height;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    let spacing = 24 * camera.z;
    while (spacing < 13) spacing *= 2;
    while (spacing >= 26) spacing /= 2;
    const fade = Math.min(1, Math.max(0, (spacing - 13) / 13));
    const i0 = Math.ceil(-camera.tx / spacing);
    const j0 = Math.ceil(-camera.ty / spacing);
    const i1 = Math.floor((w - camera.tx) / spacing);
    const j1 = Math.floor((h - camera.ty) / spacing);
    const size = 1.5;
    const major = new Path2D();
    const minor = new Path2D();
    for (let i = i0; i <= i1; i += 1) {
      const x = camera.tx + i * spacing - size / 2;
      const even = (i & 1) === 0;
      for (let j = j0; j <= j1; j += 1) {
        const y = camera.ty + j * spacing - size / 2;
        if (even && (j & 1) === 0) major.rect(x, y, size, size);
        else minor.rect(x, y, size, size);
      }
    }
    ctx.fillStyle = "rgba(27, 27, 31, 0.2)";
    ctx.fill(major);
    if (fade > 0.02) {
      ctx.fillStyle = `rgba(27, 27, 31, ${(0.2 * fade).toFixed(3)})`;
      ctx.fill(minor);
    }
  };

  const placeBox = (element: HTMLElement | null, item: BoardItem | null | undefined) => {
    if (!element) return;
    if (!item) {
      element.hidden = true;
      return;
    }
    const [sx, sy] = camera.toScreen(item.x, item.y);
    element.hidden = false;
    element.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    element.style.width = `${(item.w * camera.z).toFixed(1)}px`;
    element.style.height = `${(item.h * camera.z).toFixed(1)}px`;
  };

  const renderOverlays = () => {
    const s = state.current;
    const z = camera.z;
    for (const frame of s.world.frames) {
      const element = frameLabelRefs.current.get(frame.id);
      if (!element) continue;
      const [sx, sy] = camera.toScreen(frame.x, frame.y);
      const width = Math.max(60, frame.w * z);
      const off = sx > camera.width || sx + width < 0 || sy < 0 || sy - 26 > camera.height;
      element.style.transform = `translate3d(${sx.toFixed(1)}px, ${(sy - 26).toFixed(1)}px, 0)`;
      element.style.width = `${width.toFixed(1)}px`;
      if (off) element.dataset.off = "";
      else delete element.dataset.off;
    }
    const selected = s.selected ? s.world.itemById.get(s.selected) : null;
    placeBox(selectionRef.current, selected);
    const hovered = s.hover && s.hover !== s.selected ? s.world.itemById.get(s.hover) : null;
    placeBox(hoverRef.current, hovered);
    const pinsHidden = z < 0.22;
    for (const pin of s.world.pins) {
      const element = pinRefs.current.get(pin.id);
      if (!element) continue;
      const [sx, sy] = camera.toScreen(pin.x, pin.y);
      const off = sx < -40 || sy < -40 || sx > camera.width + 40 || sy > camera.height + 40;
      element.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
      element.dataset.hidden = pinsHidden || off ? "true" : "false";
    }
    if (zoomTextRef.current) zoomTextRef.current.textContent = `${Math.round(z * 100)}%`;
    const mini = miniViewRef.current;
    if (mini) {
      const g = miniGeometry.current;
      const view = camera.visibleWorld();
      mini.style.transform = `translate3d(${(view.x * g.scale + g.ox).toFixed(1)}px, ${(view.y * g.scale + g.oy).toFixed(1)}px, 0)`;
      mini.style.width = `${Math.max(4, view.w * g.scale).toFixed(1)}px`;
      mini.style.height = `${Math.max(4, view.h * g.scale).toFixed(1)}px`;
    }
  };

  const computeVisible = () => {
    const s = state.current;
    const view = camera.visibleWorld(180);
    const next: number[] = [];
    const x2 = view.x + view.w;
    const y2 = view.y + view.h;
    for (const item of s.world.items) {
      if (item.x + item.w < view.x || item.x > x2) continue;
      if (item.y + item.h < view.y || item.y - LABEL_HEIGHT > y2) continue;
      next.push(item.index);
    }
    if (!sameList(next, s.visible)) {
      s.visible = next;
      setVisible(next);
    }
    const nextLod = lodFor(camera.z);
    if (nextLod !== s.lod) {
      s.lod = nextLod;
      setLod(nextLod);
    }
    const bucket = zoomBucket(camera.z);
    if (bucket !== s.bucket && worldRef.current) {
      s.bucket = bucket;
      worldRef.current.dataset.zb = String(bucket);
      stageRef.current?.setAttribute("data-zb", String(bucket));
    }
    const [ux, uy] = camera.view();
    let active: FrameId = s.active;
    let best = Infinity;
    for (const frame of s.world.frames) {
      const dx = Math.max(frame.x - ux, 0, ux - (frame.x + frame.w));
      const dy = Math.max(frame.y - uy, 0, uy - (frame.y + frame.h));
      const distance = Math.hypot(dx, dy);
      if (distance < best) {
        best = distance;
        active = frame.id;
      }
    }
    if (active !== s.active) {
      s.active = active;
      setActiveFrame(active);
    }
  };

  const computeLive = () => {
    const s = state.current;
    s.liveDirty = false;
    let next: string[] = [];
    if (!s.reduced && camera.z >= 0.5) {
      const { top, right, bottom, left } = camera.insets;
      const cx = left + (camera.width - left - right) / 2;
      const cy = top + (camera.height - top - bottom) / 2;
      next = s.visible
        .map((index) => s.world.items[index])
        .filter((item) => item.kind === "block")
        .map((item) => {
          const [x1, y1] = camera.toScreen(item.x, item.y);
          const [x2, y2] = camera.toScreen(item.x + item.w, item.y + item.h);
          const inside = x1 >= left && x2 <= camera.width - right && y1 >= top && y2 <= camera.height - bottom;
          return { id: item.id, inside, d: Math.hypot((x1 + x2) / 2 - cx, (y1 + y2) / 2 - cy) };
        })
        .filter((entry) => entry.inside)
        .sort((a, b) => a.d - b.d)
        .slice(0, s.portrait ? 2 : 4)
        .map((entry) => entry.id)
        .sort();
    }
    if (!sameList(next, s.live)) {
      s.live = next;
      setLive(next);
    }
  };

  const renderCamera = () => {
    const element = worldRef.current;
    if (element) {
      element.style.transform = `translate3d(${camera.tx.toFixed(2)}px, ${camera.ty.toFixed(2)}px, 0) scale(${camera.z.toFixed(5)})`;
    }
    drawGrid();
    renderOverlays();
    computeVisible();
  };

  /* ---------- the frame loop ---------- */

  const loop = useRef({ raf: 0, last: 0, wake: () => {} });

  useEffect(() => {
    const s = state.current;
    const active = stageVisible && pageVisible;
    let idleTimer = 0;
    const settle = () => {
      const element = worldRef.current;
      if (element) element.style.willChange = "auto";
    };
    const frame = (now: number) => {
      const dt = Math.min(64, now - (loop.current.last || now));
      loop.current.last = now;
      camera.tick(dt, now);
      if (camera.dirty) {
        camera.dirty = false;
        s.lastMove = now;
        s.liveDirty = true;
        const element = worldRef.current;
        if (element && element.style.willChange !== "transform") element.style.willChange = "transform";
        window.clearTimeout(idleTimer);
        idleTimer = window.setTimeout(settle, 180);
        renderCamera();
      }
      const ambient = !s.reduced && s.landed && active;
      if (ambient) moveCursors(now);
      if (s.liveDirty && !camera.moving && now - s.lastMove > 200) computeLive();
      if (camera.moving || camera.dirty || ambient || s.liveDirty) {
        loop.current.raf = requestAnimationFrame(frame);
      } else {
        s.running = false;
      }
    };
    loop.current.wake = () => {
      if (!active || s.running) return;
      s.running = true;
      loop.current.last = 0;
      loop.current.raf = requestAnimationFrame(frame);
    };
    s.running = false;
    loop.current.wake();
    return () => {
      cancelAnimationFrame(loop.current.raf);
      window.clearTimeout(idleTimer);
      s.running = false;
    };
    // The loop reads everything through refs; it only restarts when it has to pause or resume.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stageVisible, pageVisible, landed, reduced, world]);

  const wake = () => loop.current.wake();

  const moveCursors = (now: number) => {
    const s = state.current;
    const seconds = now / 1000;
    for (const [index, cursor] of s.world.cursors.entries()) {
      const element = cursorRefs.current.get(cursor.id);
      if (!element) continue;
      const period = 3.4 + index * 0.45;
      const phase = seconds / period + index * 0.37;
      const step = Math.floor(phase);
      const local = phase - step;
      const from = cursor.targets[step % cursor.targets.length];
      const to = cursor.targets[(step + 1) % cursor.targets.length];
      const travel = Math.min(1, local / 0.55);
      const eased = travel < 0.5 ? 4 * travel ** 3 : 1 - (-2 * travel + 2) ** 3 / 2;
      const wobble = Math.sin(seconds * 1.7 + index) * 6;
      const x = from[0] + (to[0] - from[0]) * eased + wobble;
      const y = from[1] + (to[1] - from[1]) * eased + Math.cos(seconds * 1.3 + index) * 5;
      const [sx, sy] = camera.toScreen(x, y);
      const offscreen = sx < -80 || sy < -80 || sx > camera.width + 20 || sy > camera.height + 20;
      element.dataset.hidden = offscreen || camera.z < 0.12 ? "true" : "false";
      if (!offscreen) element.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
    }
  };

  /* ---------- intro and layout ---------- */

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    camera.setViewport(viewport.clientWidth, viewport.clientHeight);
    applyInsets();
    const s = state.current;
    let timer = 0;
    if (reduced || s.landed) {
      camera.jumpToView(homeView(world, camera));
      s.landed = true;
      setLanded(true);
    } else {
      camera.jumpTo(world.bounds, { padding: 28, maxZoom: 1, minZoom: 0.01 });
      timer = window.setTimeout(() => {
        camera.flyToView(homeView(world, camera), {
          duration: 2300,
          done: () => {
            s.landed = true;
            setLanded(true);
          },
        });
        wake();
      }, 700);
    }
    camera.dirty = true;
    renderCamera();
    wake();
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => {
      camera.setViewport(viewport.clientWidth, viewport.clientHeight);
      applyInsets();
      camera.dirty = true;
      wake();
    });
    observer.observe(viewport);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new IntersectionObserver(([entry]) => setStageVisible(entry.isIntersecting), {
      threshold: 0.02,
    });
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    applyInsets();
    renderOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [portrait, wide, selectedId]);

  useLayoutEffect(() => {
    renderOverlays();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, selectedId, hoverId, landed]);

  /* ---------- actions ---------- */

  const interrupt = () => {
    const s = state.current;
    if (!s.landed) {
      s.landed = true;
      setLanded(true);
    }
    if (s.tour) stopTour();
    camera.stop();
  };

  const engage = (value: boolean) => {
    if (state.current.engaged === value) return;
    state.current.engaged = value;
    setEngaged(value);
  };

  const flyToFrame = useEvent((id: FrameId, done?: () => void) => {
    const s = state.current;
    if (id === "home") {
      camera.flyToView(homeView(s.world, camera), { done });
      wake();
      return;
    }
    const target = s.world.frameById.get(id);
    if (!target) return;
    const pad = s.portrait ? 16 : 44;
    camera.flyTo(frameFocus(target, camera, s.portrait), {
      padding: pad,
      maxZoom: 1,
      minZoom: s.portrait ? 0.78 : 0.52,
      done,
    });
    wake();
  });

  const userFly = useEvent((id: FrameId) => {
    interrupt();
    flyToFrame(id);
  });

  const select = useEvent((id: string | null, fly = false) => {
    const s = state.current;
    s.selected = id;
    setSelectedId(id);
    setOpenPin(null);
    applyInsets(Boolean(id));
    const item = id ? s.world.itemById.get(id) : null;
    if (item && fly) {
      camera.stop();
      if (item.kind === "showcase") {
        const links = item.showcase.components
          .map((slug) => s.world.itemById.get(slug))
          .filter((entry): entry is BoardItem => Boolean(entry));
        const rect = unionRect([item, ...links]) ?? item;
        camera.flyTo(rect, { padding: 40, maxZoom: 1 });
      } else {
        camera.flyTo(focusRect(item, s.portrait), { padding: 12, maxZoom: 2.2 });
      }
    }
    camera.dirty = true;
    wake();
  });

  const onSelectTile = useEvent((id: string) => {
    if (state.current.suppressClick) return;
    const s = state.current;
    const item = s.world.itemById.get(id);
    select(id, item?.kind === "showcase");
  });

  const onZoomTile = useEvent((id: string) => {
    interrupt();
    select(id, true);
  });

  const onHover = useEvent((id: string | null) => {
    state.current.hover = id;
    setHoverId(id);
    renderOverlays();
  });

  const onFocusItem = useEvent((id: string) => {
    const s = state.current;
    const item = s.world.itemById.get(id);
    if (!item) return;
    const [x1, y1] = camera.toScreen(item.x, item.y - LABEL_HEIGHT);
    const [x2, y2] = camera.toScreen(item.x + item.w, item.y + item.h);
    const { top, right, bottom, left } = camera.insets;
    if (x1 < left || y1 < top || x2 > camera.width - right || y2 > camera.height - bottom) {
      const [ux, uy, w] = camera.view();
      const dx = (x1 + x2) / 2 - (left + (camera.width - left - right) / 2);
      const dy = (y1 + y2) / 2 - (top + (camera.height - top - bottom) / 2);
      camera.flyToView([ux + dx / camera.z, uy + dy / camera.z, w], { duration: 320 });
      wake();
    }
  });

  const onChooseResult = useEvent((slug: string) => {
    interrupt();
    if (window.scrollY > 8) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    select(slug, true);
  });

  const onFrameAll = useEvent(() => {
    interrupt();
    const s = state.current;
    if (!matchSet) return;
    const rect = unionRect(s.world.items.filter((item) => matchSet.has(item.id)));
    if (!rect) return;
    if (window.scrollY > 8) window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" });
    camera.flyTo(rect, { padding: 48, maxZoom: 1.2 });
    wake();
  });

  const stopTour = useEvent(() => {
    const s = state.current;
    if (s.tour) window.clearTimeout(s.tour.timer);
    s.tour = null;
    setTouring(null);
  });

  const toggleTour = useEvent(() => {
    const s = state.current;
    if (s.tour) {
      stopTour();
      return;
    }
    if (!s.landed) {
      s.landed = true;
      setLanded(true);
    }
    select(null);
    const tour = { step: 0, timer: 0 };
    s.tour = tour;
    const next = () => {
      if (s.tour !== tour) return;
      const id = tourOrder[tour.step];
      const frame = s.world.frameById.get(id);
      setTouring(`${tour.step + 1}/${tourOrder.length} ${frame?.title ?? ""}`);
      flyToFrame(id, () => {
        if (s.tour !== tour) return;
        tour.step += 1;
        if (tour.step >= tourOrder.length) {
          stopTour();
          return;
        }
        tour.timer = window.setTimeout(next, 1500);
      });
    };
    next();
  });

  const zoomBy = useEvent((factor: number) => {
    interrupt();
    camera.zoomBy(factor);
    wake();
  });

  const fitAll = useEvent(() => {
    interrupt();
    camera.flyTo(state.current.world.bounds, { padding: 28, maxZoom: 1, minZoom: 0.01 });
    wake();
  });

  const goHome = useEvent(() => userFly("home"));

  const toPage = useEvent(() => {
    engage(false);
    const stage = stageRef.current;
    if (!stage) return;
    window.scrollTo({ top: stage.offsetTop + stage.offsetHeight - (portrait ? 56 : 64), behavior: reduced ? "auto" : "smooth" });
  });

  const jumpFromMinimap = useEvent((x: number, y: number, animate: boolean) => {
    interrupt();
    const [, , w] = camera.view();
    if (animate) camera.flyToView([x, y, w], { duration: 420 });
    else {
      camera.stop();
      camera.flyToView([x, y, w], { duration: 1 });
    }
    wake();
  });

  const goToBlock = useEvent((slug: string) => {
    interrupt();
    select(slug, true);
  });

  useEffect(() => {
    apiRef.current = {
      flyToFrame: (id) => {
        interrupt();
        flyToFrame(id);
      },
      select: (id) => {
        interrupt();
        select(id, true);
      },
    };
    return () => {
      apiRef.current = null;
    };
  });

  /* ---------- input ---------- */

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const s = state.current;
    const pointers = new Map<number, { x: number; y: number }>();
    let drag: {
      id: number;
      startX: number;
      startY: number;
      lastX: number;
      lastY: number;
      moved: boolean;
      samples: [number, number, number][];
    } | null = null;
    let pinch: { distance: number; mx: number; my: number } | null = null;

    const local = (event: PointerEvent | WheelEvent) => {
      const rect = viewport.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const pinchState = () => {
      const [a, b] = [...pointers.values()];
      return { distance: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };

    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0 && event.button !== 1) return;
      if (event.button === 1) event.preventDefault();
      const target = event.target as Element;
      if (target.closest(".cv-pin, .cv-frame-label")) return;
      interrupt();
      engage(true);
      if (!target.closest("a, button, input")) viewport.focus({ preventScroll: true });
      const point = local(event);
      pointers.set(event.pointerId, point);
      if (pointers.size === 1) {
        drag = {
          id: event.pointerId,
          startX: point.x,
          startY: point.y,
          lastX: point.x,
          lastY: point.y,
          moved: event.button === 1,
          samples: [[event.timeStamp, point.x, point.y]],
        };
        if (drag.moved) viewport.setPointerCapture(event.pointerId);
      } else if (pointers.size === 2) {
        pinch = pinchState();
        for (const id of pointers.keys()) {
          if (!viewport.hasPointerCapture(id)) viewport.setPointerCapture(id);
        }
        if (drag) drag.moved = true;
        stageRef.current?.setAttribute("data-dragging", "true");
      }
    };

    const onMove = (event: PointerEvent) => {
      const point = local(event);
      if (event.pointerType === "mouse" && coordRef.current) {
        const [wx, wy] = camera.toWorld(point.x, point.y);
        coordRef.current.textContent = `X ${Math.round(wx)}  Y ${Math.round(wy)}`;
      }
      if (!pointers.has(event.pointerId)) return;
      pointers.set(event.pointerId, point);
      if (pinch && pointers.size >= 2) {
        const next = pinchState();
        camera.zoomAt(next.mx, next.my, next.distance / pinch.distance);
        camera.panBy(next.mx - pinch.mx, next.my - pinch.my);
        pinch = next;
        wake();
        return;
      }
      if (!drag || drag.id !== event.pointerId) return;
      if (!drag.moved && Math.hypot(point.x - drag.startX, point.y - drag.startY) > 4) {
        drag.moved = true;
        viewport.setPointerCapture(event.pointerId);
        stageRef.current?.setAttribute("data-dragging", "true");
      }
      if (drag.moved) {
        camera.panBy(point.x - drag.lastX, point.y - drag.lastY);
        drag.samples.push([event.timeStamp, point.x, point.y]);
        while (drag.samples.length > 2 && event.timeStamp - drag.samples[0][0] > 100) drag.samples.shift();
        wake();
      }
      drag.lastX = point.x;
      drag.lastY = point.y;
    };

    const finish = (event: PointerEvent, cancelled: boolean) => {
      if (!pointers.has(event.pointerId)) return;
      pointers.delete(event.pointerId);
      if (pinch) {
        if (pointers.size < 2) pinch = null;
        if (pointers.size === 1) {
          const [id, point] = [...pointers.entries()][0];
          drag = { id, startX: point.x, startY: point.y, lastX: point.x, lastY: point.y, moved: true, samples: [] };
        } else {
          drag = null;
          stageRef.current?.removeAttribute("data-dragging");
        }
        return;
      }
      if (!drag || drag.id !== event.pointerId) return;
      if (drag.moved) {
        const samples = drag.samples;
        const last = samples[samples.length - 1];
        const first = samples[0];
        if (!cancelled && last && first && event.timeStamp - last[0] < 60 && last[0] - first[0] > 8) {
          const dt = last[0] - first[0];
          camera.fling((last[1] - first[1]) / dt, (last[2] - first[2]) / dt);
          wake();
        }
        s.suppressClick = true;
        window.setTimeout(() => {
          s.suppressClick = false;
        }, 0);
      } else if (!cancelled) {
        const target = event.target as Element;
        if (!target.closest("a, button, input, [data-item], .cv-hero")) {
          select(null);
          setOpenPin(null);
        }
      }
      drag = null;
      stageRef.current?.removeAttribute("data-dragging");
    };

    const onUp = (event: PointerEvent) => finish(event, false);
    const onCancel = (event: PointerEvent) => finish(event, true);

    const onClickCapture = (event: MouseEvent) => {
      if (s.suppressClick) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    const onWheel = (event: WheelEvent) => {
      const point = local(event);
      let dx = event.deltaX;
      let dy = event.deltaY;
      if (event.deltaMode === 1) {
        dx *= 16;
        dy *= 16;
      } else if (event.deltaMode === 2) {
        dx *= camera.height;
        dy *= camera.height;
      }
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        interrupt();
        if (Math.abs(dy) >= 40) camera.zoomToward(point.x, point.y, Math.exp(-dy * 0.0028));
        else camera.zoomAt(point.x, point.y, Math.exp(-dy * 0.012));
        wake();
        return;
      }
      if (s.engaged && window.scrollY < 4) {
        event.preventDefault();
        interrupt();
        if (event.shiftKey && !dx) {
          dx = dy;
          dy = 0;
        }
        camera.panBy(-dx, -dy);
        wake();
      }
    };

    const onGesture = (event: Event) => event.preventDefault();

    viewport.addEventListener("pointerdown", onDown);
    viewport.addEventListener("pointermove", onMove);
    viewport.addEventListener("pointerup", onUp);
    viewport.addEventListener("pointercancel", onCancel);
    viewport.addEventListener("click", onClickCapture, true);
    viewport.addEventListener("wheel", onWheel, { passive: false });
    viewport.addEventListener("gesturestart", onGesture);
    return () => {
      viewport.removeEventListener("pointerdown", onDown);
      viewport.removeEventListener("pointermove", onMove);
      viewport.removeEventListener("pointerup", onUp);
      viewport.removeEventListener("pointercancel", onCancel);
      viewport.removeEventListener("click", onClickCapture, true);
      viewport.removeEventListener("wheel", onWheel);
      viewport.removeEventListener("gesturestart", onGesture);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onScroll = () => {
      if (window.scrollY > 40) engage(false);
    };
    const onDocDown = (event: PointerEvent) => {
      if (!stageRef.current?.contains(event.target as Node)) engage(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("pointerdown", onDocDown);
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("pointerdown", onDocDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleKey = useEvent((event: KeyboardEvent | ReactKeyboardEvent, scope: "stage" | "window") => {
    if (event.altKey || isTyping(event.target)) return false;
    const s = state.current;
    const step = event.shiftKey ? 480 : 140;
    if (event.key === "/" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
      event.preventDefault();
      setSearchOpen(true);
      window.setTimeout(() => searchInputRef.current?.focus(), 20);
      return true;
    }
    if (event.metaKey || event.ctrlKey) return false;
    if (event.code === "Digit1" && event.shiftKey) {
      event.preventDefault();
      fitAll();
      return true;
    }
    if (frameKeys[event.key]) {
      event.preventDefault();
      userFly(frameKeys[event.key]);
      return true;
    }
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoomBy(1.5);
      return true;
    }
    if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoomBy(1 / 1.5);
      return true;
    }
    if (scope === "window") return false;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    };
    if (arrows[event.key]) {
      event.preventDefault();
      interrupt();
      engage(true);
      camera.panSmooth(...arrows[event.key]);
      wake();
      return true;
    }
    if (event.key === "Escape") {
      if (openPin) setOpenPin(null);
      else if (s.selected) select(null);
      else if (s.tour) stopTour();
      else {
        engage(false);
        (document.activeElement as HTMLElement | null)?.blur();
      }
      return true;
    }
    return false;
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (stageRef.current?.contains(event.target as Node)) return;
      if (event.target !== document.body && event.target !== document.documentElement) return;
      const stage = stageRef.current;
      if (!stage || window.scrollY > stage.offsetHeight * 0.5) return;
      handleKey(event, "window");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [handleKey]);

  /* ---------- render ---------- */

  const items = world.items;
  const selectedLinks = showcaseLinks && selectedItem ? { from: selectedItem, to: showcaseLinks } : null;

  return (
    <section
      ref={stageRef}
      className="cv-stage"
      aria-label="The Hyfrme board"
      data-engaged={engaged || undefined}
      data-landed={landed || undefined}
      data-portrait={portrait || undefined}
      data-inspector={selectedItem ? true : undefined}
      onKeyDown={(event) => {
        handleKey(event, "stage");
      }}
    >
      <div
        ref={viewportRef}
        className="cv-viewport"
        tabIndex={0}
        role="region"
        aria-roledescription="canvas"
        aria-label="Board with every block. Drag to pan, pinch or hold Control and scroll to zoom, press 0 to 5 to jump between frames."
        onFocus={(event) => {
          if (event.target === event.currentTarget) engage(true);
        }}
      >
        <canvas ref={gridRef} className="cv-grid" aria-hidden="true" />
        <div
          ref={worldRef}
          className="cv-world"
          data-lod={lod}
          data-searching={highlight ? true : undefined}
        >
          {world.frames.map((frame) =>
            frame.id === "home" ? null : <FrameView key={frame.id} frame={frame} />,
          )}
          <HeroFrame
            rect={world.hero}
            portrait={portrait}
            touring={Boolean(touring)}
            onTour={toggleTour}
            onGoTo={goToBlock}
          />
          {world.connectors.map((connector, index) => (
            <ConnectorView key={connector.id} connector={connector} index={index} />
          ))}
          {visible.map((index) => {
            const item = items[index];
            const hovered = hoverId === item.id;
            return (
              <Tile
                key={item.id}
                item={item}
                lod={lod}
                live={
                  item.kind === "block"
                    ? live.includes(item.id) || hovered || selectedId === item.id
                    : hovered || selectedId === item.id
                }
                dim={Boolean(highlight && !highlight.has(item.id) && selectedId !== item.id)}
                match={Boolean(highlight?.has(item.id))}
                selected={selectedId === item.id}
                onHover={onHover}
                onSelect={onSelectTile}
                onZoom={onZoomTile}
                onFocusItem={onFocusItem}
              />
            );
          })}
          {world.stickies.map((sticky, index) => (
            <StickyView key={sticky.id} sticky={sticky} index={index} />
          ))}
          {selectedLinks ? <ShowcaseLinks from={selectedLinks.from} to={selectedLinks.to} /> : null}
        </div>

        <div className="cv-overlay">
          {world.frames.map((frame) => (
            <button
              type="button"
              key={frame.id}
              className="cv-frame-label"
              data-active={activeFrame === frame.id || undefined}
              data-home={frame.id === "home" || undefined}
              ref={(element) => {
                if (element) frameLabelRefs.current.set(frame.id, element);
                else frameLabelRefs.current.delete(frame.id);
              }}
              onClick={() => userFly(frame.id)}
              aria-label={`Fly to ${frame.title}`}
            >
              <span>
                <FrameMark />
                {frame.title}
              </span>
              <span>
                {frame.count ? `${frame.count} ${frame.unit}` : `${frame.w} × ${frame.h}`}
              </span>
            </button>
          ))}
          <div ref={hoverRef} className="cv-hover" hidden aria-hidden="true">
            {hoverId ? <span className="cv-hover-name">{nameFor(world, hoverId)}</span> : null}
          </div>
          <div ref={selectionRef} className="cv-selection" hidden aria-hidden="true">
            <span className="cv-handle" data-corner="tl" />
            <span className="cv-handle" data-corner="tr" />
            <span className="cv-handle" data-corner="bl" />
            <span className="cv-handle" data-corner="br" />
            {selectedItem ? <span className="cv-selection-size">{sizeFor(selectedItem)}</span> : null}
          </div>
          {world.pins.map((pin, index) => (
            <div
              key={pin.id}
              className="cv-pin"
              data-open={openPin === pin.id || undefined}
              ref={(element) => {
                if (element) pinRefs.current.set(pin.id, element);
                else pinRefs.current.delete(pin.id);
              }}
            >
              <button
                type="button"
                className="cv-pin-button"
                aria-expanded={openPin === pin.id}
                aria-label={`Note: ${pin.title}`}
                onClick={() => setOpenPin((value) => (value === pin.id ? null : pin.id))}
              >
                <span>{index + 1}</span>
              </button>
              {openPin === pin.id ? (
                <div className="cv-pin-card" role="note">
                  <p className="cv-pin-author">
                    <span aria-hidden="true">hf</span> Hyfrme note
                  </p>
                  <strong>{pin.title}</strong>
                  <p>{pin.text}</p>
                  <div className="cv-pin-actions">
                    <button type="button" onClick={() => select(pin.target)}>
                      Inspect block
                    </button>
                    {pin.href ? (
                      <a href={pin.href} target="_blank" rel="noreferrer">
                        {pin.linkLabel} ↗
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>
          ))}
          {!reduced
            ? world.cursors.map((cursor) => (
                <div
                  key={cursor.id}
                  className="cv-cursor"
                  data-hidden="true"
                  style={{ "--cv-cursor": cursor.color } as CSSProperties}
                  ref={(element) => {
                    if (element) cursorRefs.current.set(cursor.id, element);
                    else cursorRefs.current.delete(cursor.id);
                  }}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 16 16">
                    <path d="M2 1.5 13.5 7 8 8.6 5.6 14z" />
                  </svg>
                  <span>{cursor.label}</span>
                </div>
              ))
            : null}
        </div>
      </div>

      <Toolbar
        portrait={portrait}
        query={query}
        onQuery={setQuery}
        filter={filter}
        onFilter={setFilter}
        results={results}
        onChoose={onChooseResult}
        onFrameAll={onFrameAll}
        inputRef={searchInputRef}
        searchOpen={searchOpen}
        onSearchOpen={setSearchOpen}
      />

      <FramesNav
        variant={wide && !portrait ? "panel" : "chips"}
        frames={world.frames}
        active={activeFrame}
        onFly={userFly}
        touring={Boolean(touring)}
        onTour={toggleTour}
      />

      <div className="cv-corner">
        {!portrait && !coarse ? (
          <Minimap
            world={world}
            highlight={highlight}
            viewRef={miniViewRef}
            geometryRef={miniGeometry}
            onJump={jumpFromMinimap}
          />
        ) : null}
        <ZoomBar
          zoomRef={zoomTextRef}
          coordRef={coordRef}
          onZoom={zoomBy}
          onFit={fitAll}
          onHome={goHome}
          compact={portrait}
        />
      </div>

      {!portrait ? <StatusBar engaged={engaged} coarse={coarse} touring={touring} onPage={toPage} /> : null}

      {selectedItem ? (
        <Inspector
          item={selectedItem}
          portrait={portrait}
          onClose={() => select(null)}
          onZoom={() => {
            interrupt();
            select(selectedItem.id, true);
          }}
          onSelectBlock={goToBlock}
        />
      ) : null}
    </section>
  );
}

function FrameMark() {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true">
      <path d="M3.5 1v10M8.5 1v10M1 3.5h10M1 8.5h10" />
    </svg>
  );
}

function nameFor(world: World, id: string) {
  const item = world.itemById.get(id);
  return item ? itemMeta(item).title : "";
}

function sizeFor(item: BoardItem) {
  if (item.kind === "block") return `${item.block.width} × ${item.block.height}`;
  return `${item.showcase.width} × ${item.showcase.height}`;
}

function ShowcaseLinks({ from, to }: { from: BoardItem; to: BoardItem[] }) {
  const all = unionRect([from, ...to]);
  if (!all) return null;
  const pad = 200;
  const ox = all.x - pad;
  const oy = all.y - pad;
  const sx = from.x + from.w / 2 - ox;
  const sy = from.y + from.h / 2 - oy;
  return (
    <svg
      className="cv-links"
      aria-hidden="true"
      style={{ left: ox, top: oy, width: all.w + pad * 2, height: all.h + pad * 2 }}
      viewBox={`0 0 ${all.w + pad * 2} ${all.h + pad * 2}`}
    >
      {to.map((item, index) => {
        const ex = item.x + item.w / 2 - ox;
        const ey = item.y + item.h / 2 - oy;
        const mx = (sx + ex) / 2;
        const my = (sy + ey) / 2 - Math.abs(ex - sx) * 0.12;
        return (
          <g key={item.id} style={{ "--cv-delay": `${index * 60}ms` } as CSSProperties}>
            <path pathLength={1} d={`M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`} />
            <circle cx={ex} cy={ey} r={10} />
          </g>
        );
      })}
      <circle className="cv-links-origin" cx={sx} cy={sy} r={14} />
    </svg>
  );
}
