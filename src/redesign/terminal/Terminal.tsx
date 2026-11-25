import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  blockBySlug,
  categories,
  githubUrl,
  installAllCommand,
  noticesUrl,
  packageManagers,
  showcases,
  sources,
  totalBlocks,
  type Block,
} from "../shared/data";
import { useCopy, usePageVisible, useReducedMotion } from "../shared/hooks";
import { BlockList } from "./BlockList";
import { Boot } from "./Boot";
import { Logo } from "./Logo";
import { ManPage } from "./ManPage";
import {
  commandNames,
  filterNode,
  loadDetails,
  matchSet,
  nodeById,
  suggestSlugs,
  themes,
  themeChrome,
  views,
  visibleNodes,
  type Details,
  type Pane,
  type Theme,
  type TreeNode,
  type View,
} from "./model";
import { PreviewPane } from "./PreviewPane";
import { Shell, type LogLine, type Segment } from "./Shell";
import {
  AboutView,
  Bar,
  HelpView,
  InstallView,
  ParityView,
  ShowcasesView,
  SourcesView,
  keyBindings,
} from "./Views";
import "./terminal.css";

type PmId = (typeof packageManagers)[number]["id"];
type MobileTab = "tree" | "list" | "preview" | "about";

function useMedia(query: string) {
  const [match, setMatch] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setMatch(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return match;
}

function useDebounced<T>(value: T, delay: number) {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const id = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(id);
  }, [value, delay]);
  return settled;
}

function useDetails(slug: string | undefined) {
  const [state, setState] = useState<{ slug?: string; details?: Details | null }>({});
  useEffect(() => {
    if (!slug) return;
    let live = true;
    loadDetails(slug).then(
      (details) => live && setState({ slug, details }),
      () => live && setState({ slug, details: null }),
    );
    return () => {
      live = false;
    };
  }, [slug]);
  return state.slug === slug ? state.details : undefined;
}

function useClock(active: boolean) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [active]);
  return now.toLocaleTimeString("en-GB", { hour12: false });
}

function initialTheme(): Theme {
  const saved = window.localStorage.getItem("tm-theme");
  return themes.includes(saved as Theme) ? (saved as Theme) : "phosphor";
}

function crumbFor(node: TreeNode) {
  const parts: string[] = [];
  let current: TreeNode | undefined = node;
  while (current) {
    parts.unshift(current.label);
    current = current.parent ? nodeById.get(current.parent) : undefined;
  }
  return parts;
}

const viewLabels: Record<View, string> = {
  blocks: "blocks",
  about: "about",
  parity: "parity",
  sources: "sources",
  showcases: "showcases",
  install: "install",
  help: "help",
};

let lineId = 0;
const out = (...segments: Segment[]): LogLine => ({
  id: ++lineId,
  kind: "out",
  segments,
  fresh: true,
});

const welcome: LogLine[] = [
  {
    ...out(
      { text: `${totalBlocks} blocks`, tone: "amber" },
      { text: " ready. type " },
      { text: "help", tone: "accent" },
      { text: ", or press " },
      { text: "/", tone: "accent" },
      { text: " to search." },
    ),
    fresh: false,
  },
  {
    ...out(
      { text: "try ", tone: "dim" },
      { text: "add kinetic-warp", code: true },
      { text: ". tab completes slugs.", tone: "dim" },
    ),
    fresh: false,
  },
];

export default function Terminal() {
  const reducedMotion = useReducedMotion();
  const isMobile = useMedia("(max-width: 899px)");
  const isWide = useMedia("(min-width: 1360px)");
  const pageVisible = usePageVisible();
  const { copied, copy } = useCopy(1800);

  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [boot, setBoot] = useState<"boot" | "assemble" | "ready">(() =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "ready" : "boot",
  );
  const [overlay, setOverlay] = useState(boot !== "ready");

  const [scopeId, setScopeId] = useState("featured");
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [view, setView] = useState<View>("blocks");
  const [viewNonce, setViewNonce] = useState(0);
  const [pane, setPane] = useState<Pane>("list");
  const [mobileTab, setMobileTab] = useState<MobileTab>("list");
  const [pm, setPm] = useState<PmId>("npm");
  const [helpOpen, setHelpOpen] = useState(false);
  const [input, setInput] = useState("");
  const [inputFocused, setInputFocused] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [log, setLog] = useState<LogLine[]>(welcome);
  const [attract, setAttract] = useState(true);
  const [hoverPreview, setHoverPreview] = useState(false);
  const [paused, setPaused] = useState(false);
  const [appInView, setAppInView] = useState(true);
  const [size, setSize] = useState({ cols: 0, rows: 0 });

  const appRef = useRef<HTMLDivElement>(null);
  const headerLogo = useRef<SVGSVGElement>(null);
  const treeRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const helpClose = useRef<HTMLButtonElement>(null);
  const historyIndex = useRef<number | null>(null);
  const searchOrigin = useRef<{ scope: string; cursor: number } | null>(null);

  const liveQuery = input.startsWith("/") ? input.slice(1) : null;
  const effectiveQuery = liveQuery ?? query;
  const matches = useMemo(() => matchSet(effectiveQuery), [effectiveQuery]);
  const scopeNode = nodeById.get(scopeId) ?? nodeById.get("featured")!;
  const items = useMemo(() => filterNode(scopeNode, matches), [scopeNode, matches]);
  const safeCursor = Math.min(cursor, Math.max(0, items.length - 1));
  const block: Block | undefined = items[safeCursor];
  const screenBlock = useDebounced(block, 150);
  const details = useDetails(screenBlock?.slug);
  const nodes = useMemo(() => visibleNodes(expanded), [expanded]);
  const counts = useMemo(() => {
    if (!matches) return null;
    const map = new Map<string, number>();
    nodeById.forEach((node, id) => map.set(id, filterNode(node, matches).length));
    return map;
  }, [matches]);
  const clock = useClock(pageVisible && appInView);

  useEffect(() => {
    window.localStorage.setItem("tm-theme", theme);
    const frame = requestAnimationFrame(() => {
      const root = document.documentElement;
      root.style.background = themeChrome[theme].background;
      root.style.colorScheme = themeChrome[theme].scheme;
    });
    return () => cancelAnimationFrame(frame);
  }, [theme]);

  useEffect(() => {
    const element = appRef.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => setAppInView(entry.intersectionRatio >= 0.45),
      { threshold: [0, 0.45, 1] },
    );
    observer.observe(element);
    const resize = new ResizeObserver(() => {
      const fontSize = parseFloat(getComputedStyle(element).fontSize) || 13;
      setSize({
        cols: Math.floor(element.clientWidth / (fontSize * 0.6)),
        rows: Math.floor(element.clientHeight / (fontSize * 1.5)),
      });
    });
    resize.observe(element);
    return () => {
      observer.disconnect();
      resize.disconnect();
    };
  }, []);

  const push = useCallback((...lines: LogLine[]) => {
    setLog((current) => [...current, ...lines].slice(-80));
  }, []);
  const say = useCallback((...segments: Segment[]) => push(out(...segments)), [push]);

  const stopAttract = useCallback(() => setAttract(false), []);

  const openView = useCallback(
    (next: View) => {
      setView(next);
      setViewNonce((nonce) => nonce + 1);
      if (isMobile) setMobileTab(next === "blocks" ? "list" : "about");
    },
    [isMobile],
  );

  const changeScope = useCallback(
    (id: string, options: { keepSlug?: string; nextQuery?: string } = {}) => {
      const node = nodeById.get(id);
      if (!node) return;
      const nextQuery = options.nextQuery ?? query;
      const nextItems = filterNode(node, matchSet(nextQuery));
      const index = options.keepSlug
        ? Math.max(0, nextItems.findIndex((entry) => entry.slug === options.keepSlug))
        : 0;
      setScopeId(id);
      setCursor(index);
      setExpanded((current) => {
        const next = new Set(current);
        let parent = node.parent;
        while (parent) {
          next.add(parent);
          parent = nodeById.get(parent)?.parent;
        }
        return next;
      });
    },
    [query],
  );

  const selectSlug = useCallback(
    (slug: string) => {
      const index = items.findIndex((entry) => entry.slug === slug);
      if (index >= 0) {
        setCursor(index);
        return;
      }
      setQuery("");
      changeScope("all", { keepSlug: slug, nextQuery: "" });
    },
    [items, changeScope],
  );

  const copyCommand = useCallback(
    async (command: string) => {
      try {
        await copy(command);
        say(
          { text: "copied ", tone: "pass" },
          { text: command, code: true },
          { text: ". run it in your HyperFrames project.", tone: "dim" },
        );
      } catch {
        say(
          { text: "clipboard blocked. copy it by hand: ", tone: "err" },
          { text: command, code: true },
        );
      }
    },
    [copy, say],
  );

  const selectedCommand = useCallback(
    (slug: string) =>
      (packageManagers.find((entry) => entry.id === pm) ?? packageManagers[0]).command(
        `add ${slug}`,
      ),
    [pm],
  );

  const focusPane = useCallback(
    (next: Pane) => {
      setPane(next);
      if (isMobile) {
        if (next === "tree") setMobileTab("tree");
        if (next === "list") setMobileTab(view === "blocks" ? "list" : "about");
        if (next === "preview") setMobileTab("preview");
      }
      const target =
        next === "tree"
          ? treeRef.current
          : next === "list"
            ? view === "blocks"
              ? listRef.current
              : viewRef.current
            : next === "preview"
              ? previewRef.current
              : inputRef.current;
      target?.focus({ preventScroll: true });
    },
    [isMobile, view],
  );

  const focusInput = useCallback(
    (prefill: string) => {
      if (prefill.startsWith("/") && !input.startsWith("/")) {
        searchOrigin.current = { scope: scopeId, cursor: safeCursor };
        changeScope("all", { nextQuery: "" });
        if (view !== "blocks") openView("blocks");
      }
      setInput(prefill);
      historyIndex.current = null;
      requestAnimationFrame(() => inputRef.current?.focus({ preventScroll: true }));
    },
    [input, scopeId, safeCursor, changeScope, view, openView],
  );

  const onInputChange = (value: string) => {
    const wasSearching = input.startsWith("/");
    const searching = value.startsWith("/");
    if (searching && !wasSearching) {
      searchOrigin.current = { scope: scopeId, cursor: safeCursor };
      setScopeId("all");
      if (view !== "blocks") openView("blocks");
      if (isMobile) setMobileTab("list");
    }
    if (searching) setCursor(0);
    if (!searching && wasSearching && searchOrigin.current) {
      setScopeId(searchOrigin.current.scope);
      setCursor(searchOrigin.current.cursor);
      searchOrigin.current = null;
    }
    setInput(value);
    stopAttract();
  };

  const runSearch = (term: string, keepSlug?: string) => {
    const trimmed = term.trim();
    setQuery(trimmed);
    searchOrigin.current = null;
    changeScope(trimmed ? "all" : scopeId, { nextQuery: trimmed, keepSlug });
    openView("blocks");
    if (!trimmed) {
      say({ text: "filter cleared.", tone: "dim" });
      return;
    }
    const found = matchSet(trimmed)?.size ?? 0;
    say(
      { text: String(found), tone: found ? "amber" : "err" },
      { text: ` ${found === 1 ? "match" : "matches"} for ` },
      { text: `"${trimmed}"`, tone: "magenta" },
      { text: found ? ". esc clears the filter." : ". try a shorter word.", tone: "dim" },
    );
  };

  const notFound = (slug: string) => {
    const guesses = suggestSlugs(slug);
    say(
      { text: `no block named "${slug}".`, tone: "err" },
      ...(guesses.length
        ? [
            { text: " closest: ", tone: "dim" as const },
            { text: guesses.join(", "), tone: "accent" as const },
          ]
        : [{ text: " try search.", tone: "dim" as const }]),
    );
  };

  const scrollToMan = () => {
    document
      .getElementById("tm-man")
      ?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  };

  const run = (raw: string) => {
    const line = raw.trim();
    setInput("");
    historyIndex.current = null;
    if (!line) return;
    stopAttract();
    setHistory((current) =>
      current[current.length - 1] === line ? current : [...current, line].slice(-50),
    );
    push({ id: ++lineId, kind: "cmd", segments: [{ text: line }], fresh: false });

    if (line.startsWith("/")) {
      runSearch(line.slice(1), block?.slug);
      requestAnimationFrame(() => focusPane("list"));
      return;
    }
    const [word, ...rest] = line.split(/\s+/);
    const command = word.toLowerCase();
    const arg = rest.join(" ");

    switch (command) {
      case "help":
      case "?":
      case "man?":
        openView("help");
        say({ text: "commands and keys are in the main pane. press ", tone: "dim" }, { text: "?", tone: "accent" }, { text: " any time for the key overlay.", tone: "dim" });
        return;
      case "search":
      case "find":
      case "grep":
        runSearch(arg);
        return;
      case "add": {
        if (!arg) {
          say({ text: "usage: add <slug>  or  add --all", tone: "dim" });
          return;
        }
        if (arg === "--all" || arg === "all") {
          const command = (packageManagers.find((entry) => entry.id === pm) ?? packageManagers[0]).command("add --all");
          void copyCommand(command);
          return;
        }
        const target = blockBySlug.get(arg.toLowerCase());
        if (!target) {
          notFound(arg);
          return;
        }
        selectSlug(target.slug);
        void copyCommand(selectedCommand(target.slug));
        return;
      }
      case "open":
      case "cd": {
        const lower = arg.toLowerCase();
        if (!arg) {
          if (block) {
            say({ text: "opening ", tone: "dim" }, { text: block.href, tone: "accent" });
            window.location.href = block.href;
          }
          return;
        }
        const category = categories.find((entry) => entry.id === lower);
        if (category) {
          if (command === "cd") {
            changeScope(`c:${category.id}`);
            setExpanded((current) => new Set(current).add(`c:${category.id}`));
            openView("blocks");
            say({ text: `${category.id}`, tone: "accent" }, { text: ` · ${category.count} blocks`, tone: "dim" });
            return;
          }
          say({ text: "opening ", tone: "dim" }, { text: category.href, tone: "accent" });
          window.location.href = category.href;
          return;
        }
        if (lower === "showcases") {
          window.location.href = "/showcases";
          return;
        }
        if (lower === "github") {
          window.location.href = githubUrl;
          return;
        }
        const target = blockBySlug.get(lower);
        if (!target) {
          notFound(arg);
          return;
        }
        say({ text: "opening ", tone: "dim" }, { text: target.href, tone: "accent" });
        window.location.href = target.href;
        return;
      }
      case "about":
      case "sources":
      case "showcases":
      case "install":
        openView(command);
        say({ text: `${command}`, tone: "accent" }, { text: " is open in the main pane.", tone: "dim" });
        return;
      case "parity": {
        if (arg) {
          const target = blockBySlug.get(arg.toLowerCase());
          if (!target) {
            notFound(arg);
            return;
          }
          selectSlug(target.slug);
        }
        openView("parity");
        say({ text: "reading every parity manifest in the registry.", tone: "dim" });
        return;
      }
      case "theme": {
        const next = arg.toLowerCase() as Theme;
        if (!themes.includes(next)) {
          say({ text: "themes: ", tone: "dim" }, { text: themes.join("  "), tone: "accent" }, { text: `  (now ${theme})`, tone: "dim" });
          return;
        }
        setTheme(next);
        say(
          { text: "switched to ", tone: "dim" },
          { text: next, tone: "accent" },
          { text: ". saved for your next visit.", tone: "dim" },
        );
        return;
      }
      case "clear":
      case "reset":
        setLog([]);
        setQuery("");
        changeScope(scopeId, { nextQuery: "" });
        openView("blocks");
        return;
      case "man":
        say({ text: "scrolling to the manual.", tone: "dim" });
        scrollToMan();
        return;
      case "ls":
        say(
          ...categories.flatMap((category, index): Segment[] => [
            { text: category.id, tone: "accent" },
            { text: ` ${category.count}${index < categories.length - 1 ? "   " : ""}`, tone: "amber" },
          ]),
        );
        return;
      case "exit":
      case "quit":
      case "q":
        say({ text: "nothing to quit. the manual is below if you want a normal page.", tone: "dim" });
        return;
      default:
        say(
          { text: `command not found: ${word}.`, tone: "err" },
          { text: " type ", tone: "dim" },
          { text: "help", tone: "accent" },
          { text: ".", tone: "dim" },
        );
    }
  };

  const onEscapeInput = () => {
    if (input.startsWith("/")) onInputChange("");
    else setInput("");
    historyIndex.current = null;
    focusPane("list");
  };

  const onHistory = (direction: -1 | 1) => {
    if (!history.length) return;
    let index = historyIndex.current;
    if (index === null) index = direction === -1 ? history.length - 1 : null;
    else index += direction;
    if (index === null || index >= history.length) {
      historyIndex.current = null;
      setInput("");
      return;
    }
    index = Math.max(0, index);
    historyIndex.current = index;
    setInput(history[index]);
  };

  const onCompleteList = (options: string[]) => {
    const shown = options.slice(0, 10);
    say(
      { text: shown.join("  "), tone: "accent" },
      ...(options.length > shown.length
        ? [{ text: `  +${options.length - shown.length} more`, tone: "dim" as const }]
        : []),
    );
  };

  const moveList = (delta: number) => {
    if (view !== "blocks") {
      viewRef.current?.scrollBy({ top: delta * 48 });
      return;
    }
    setCursor(Math.min(items.length - 1, Math.max(0, safeCursor + delta)));
  };

  const moveTree = (delta: number) => {
    const index = nodes.findIndex((node) => node.id === scopeId);
    const next = nodes[Math.min(nodes.length - 1, Math.max(0, index + delta))];
    if (next) {
      changeScope(next.id);
      if (view !== "blocks") openView("blocks");
    }
  };

  const toggleNode = (node: TreeNode, force?: boolean) => {
    if (!node.children.length) return;
    setExpanded((current) => {
      const next = new Set(current);
      const open = force ?? !next.has(node.id);
      if (open) next.add(node.id);
      else next.delete(node.id);
      return next;
    });
  };

  const cycleTheme = () => {
    const next = themes[(themes.indexOf(theme) + 1) % themes.length];
    setTheme(next);
    say({ text: "theme ", tone: "dim" }, { text: next, tone: "accent" });
  };

  const openBlock = (target: Block | undefined) => {
    if (!target) return;
    window.location.href = target.href;
  };

  const onKey = useRef<(event: KeyboardEvent) => void>(() => undefined);
  onKey.current = (event: KeyboardEvent) => {
    if (overlay || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("input, textarea, select, [contenteditable='true']")) return;
    if (helpOpen) {
      if (event.key === "Escape" || event.key === "?") {
        event.preventDefault();
        setHelpOpen(false);
      }
      return;
    }
    if (!appInView) return;
    const inTablist = Boolean(target?.closest("[role='tablist']"));
    const onControl = Boolean(target?.closest("a, button")) && !target?.closest("[role='listbox']");
    const key = event.key;
    const inTree = pane === "tree";

    const handled = () => {
      event.preventDefault();
      stopAttract();
    };

    switch (key) {
      case "Tab": {
        if (target?.closest("a, button, [role='tab']")) return;
        handled();
        const order: Pane[] = ["tree", "list", "preview", "shell"];
        const index = Math.max(0, order.indexOf(pane));
        const next = order[(index + (event.shiftKey ? -1 : 1) + order.length) % order.length];
        focusPane(next);
        return;
      }
      case "j":
      case "ArrowDown":
        handled();
        if (inTree) moveTree(1);
        else moveList(1);
        return;
      case "k":
      case "ArrowUp":
        handled();
        if (inTree) moveTree(-1);
        else moveList(-1);
        return;
      case "PageDown":
      case "PageUp": {
        if (inTree) return;
        handled();
        const rows = Math.max(1, Math.floor((listRef.current?.clientHeight ?? 300) / (isMobile ? 44 : 28)) - 1);
        moveList(key === "PageDown" ? rows : -rows);
        return;
      }
      case "g":
      case "Home":
        handled();
        if (inTree) changeScope(nodes[0].id);
        else if (view === "blocks") setCursor(0);
        else viewRef.current?.scrollTo({ top: 0 });
        return;
      case "G":
      case "End":
        handled();
        if (inTree) changeScope(nodes[nodes.length - 1].id);
        else if (view === "blocks") setCursor(items.length - 1);
        else viewRef.current?.scrollTo({ top: viewRef.current.scrollHeight });
        return;
      case "h":
      case "ArrowLeft": {
        if (inTablist) return;
        handled();
        if (!inTree) {
          focusPane("tree");
          return;
        }
        if (expanded.has(scopeNode.id)) toggleNode(scopeNode, false);
        else if (scopeNode.parent) changeScope(scopeNode.parent);
        return;
      }
      case "l":
      case "ArrowRight": {
        if (inTablist) return;
        handled();
        if (!inTree) {
          if (pane === "list") focusPane("preview");
          return;
        }
        if (scopeNode.children.length && !expanded.has(scopeNode.id)) toggleNode(scopeNode, true);
        else if (scopeNode.children.length) changeScope(scopeNode.children[0].id);
        else focusPane("list");
        return;
      }
      case "Enter":
        if (onControl) return;
        handled();
        if (inTree) {
          if (scopeNode.children.length) toggleNode(scopeNode);
          else focusPane("list");
        } else openBlock(block);
        return;
      case "c":
        if (!block) return;
        handled();
        void copyCommand(selectedCommand(block.slug));
        return;
      case "/":
        handled();
        focusInput("/");
        return;
      case ":":
        handled();
        focusInput("");
        return;
      case "?":
        handled();
        setHelpOpen(true);
        return;
      case "1":
      case "2":
      case "3":
      case "4": {
        handled();
        const category = categories[Number(key) - 1];
        changeScope(`c:${category.id}`);
        setExpanded((current) => new Set(current).add(`c:${category.id}`));
        openView("blocks");
        return;
      }
      case "0":
        handled();
        changeScope("all");
        openView("blocks");
        return;
      case "f":
        handled();
        changeScope("featured");
        openView("blocks");
        return;
      case "t":
        handled();
        cycleTheme();
        return;
      case " ":
        if (onControl) return;
        handled();
        setPaused((value) => !value);
        return;
      case "Escape":
        handled();
        if (view !== "blocks") openView("blocks");
        else if (query) {
          setQuery("");
          changeScope(scopeId, { nextQuery: "", keepSlug: block?.slug });
          say({ text: "filter cleared.", tone: "dim" });
        }
        return;
    }
  };

  useEffect(() => {
    const listener = (event: KeyboardEvent) => onKey.current(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  useEffect(() => {
    if (!helpOpen) return;
    const previous = document.activeElement as HTMLElement | null;
    helpClose.current?.focus();
    return () => previous?.focus?.({ preventScroll: true });
  }, [helpOpen]);

  useEffect(() => {
    if (
      !attract ||
      boot !== "ready" ||
      reducedMotion ||
      !pageVisible ||
      !appInView ||
      hoverPreview ||
      scopeId !== "featured" ||
      view !== "blocks" ||
      input ||
      paused
    )
      return;
    const id = window.setInterval(() => {
      setCursor((current) => (current + 1) % Math.max(1, items.length));
    }, 5200);
    return () => window.clearInterval(id);
  }, [attract, boot, reducedMotion, pageVisible, appInView, hoverPreview, scopeId, view, input, paused, items.length]);

  const onAssemble = useCallback(() => setBoot("assemble"), []);
  const onBootDone = useCallback((skipped: boolean) => {
    setOverlay(false);
    if (skipped) setBoot("ready");
    else window.setTimeout(() => setBoot("ready"), 900);
  }, []);

  const onRowClick = (index: number, alreadySelected: boolean) => {
    stopAttract();
    setPane("list");
    if (alreadySelected && !isMobile) {
      openBlock(items[index]);
      return;
    }
    setCursor(index);
    if (isMobile) setMobileTab("preview");
  };

  const onTabKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = views.indexOf(view);
    const next = views[(index + (event.key === "ArrowRight" ? 1 : -1) + views.length) % views.length];
    openView(next);
    requestAnimationFrame(() =>
      (document.getElementById(`tm-tab-${next}`) as HTMLButtonElement | null)?.focus(),
    );
  };

  const mode = helpOpen
    ? "HELP"
    : liveQuery !== null
      ? "SEARCH"
      : inputFocused
        ? "COMMAND"
        : attract && boot === "ready" && !reducedMotion && scopeId === "featured"
          ? "AUTO"
          : "NORMAL";
  const crumb = crumbFor(scopeNode);
  const mobilePane = mobileTab === "tree" ? "tree" : mobileTab === "preview" ? "preview" : "main";
  const maxCount = Math.max(...categories.map((category) => category.count));

  const renderView = () => {
    switch (view) {
      case "about":
        return <AboutView />;
      case "parity":
        return <ParityView block={screenBlock} details={details} onPick={(slug) => selectSlug(slug)} />;
      case "sources":
        return <SourcesView />;
      case "showcases":
        return <ShowcasesView />;
      case "install":
        return <InstallView block={block} onCopy={copyCommand} copied={copied} />;
      case "help":
        return <HelpView />;
      default:
        return null;
    }
  };

  return (
    <div
      className="tm-root"
      data-theme={theme}
      data-boot={boot}
      data-mpane={mobilePane}
      data-motion={reducedMotion ? "reduced" : "full"}
    >
      <a className="tm-skip" href="#tm-man">
        Skip to the manual
      </a>
      {overlay ? <Boot target={headerLogo} onAssemble={onAssemble} onDone={onBootDone} /> : null}

      <div
        ref={appRef}
        className="tm-app"
        onPointerDown={stopAttract}
        onWheel={stopAttract}
      >
        <header className="tm-top tm-anim" style={{ "--i": 0 } as CSSProperties}>
          <a className="tm-brand" href="/">
            <span className="tm-brand-cursor" aria-hidden="true" />
            hyfrme
          </a>
          <nav className="tm-nav" aria-label="Primary">
            {categories.map((category) => (
              <a key={category.id} href={category.href}>
                {category.id} <i>{category.count}</i>
              </a>
            ))}
            <a href="/showcases">
              showcases <i>{showcases.length}</i>
            </a>
            <a href={githubUrl}>github</a>
          </nav>
          <div className="tm-top-right">
            <span className="tm-dimsize" aria-hidden="true">
              {size.cols}x{size.rows}
            </span>
            <button type="button" className="tm-theme-btn" onClick={cycleTheme} aria-label={`Theme: ${theme}. Switch theme`}>
              <span className="tm-swatch" aria-hidden="true" />
              {theme}
            </button>
            <a href="#tm-man" className="tm-man-link" onClick={(event) => { event.preventDefault(); scrollToMan(); }}>
              man <span aria-hidden="true">↓</span>
            </a>
          </div>
        </header>

        <section className="tm-motd tm-pane tm-anim" style={{ "--i": 1 } as CSSProperties} aria-labelledby="tm-hero">
          <span className="tm-pt">
            <span className="tm-pt-label">hyfrme</span>
            <span className="tm-pt-meta">motion blocks for hyperframes</span>
          </span>
          <div className="tm-motd-logo" data-hidden={overlay}>
            <Logo ref={headerLogo} pitch={isMobile ? 5 : isWide ? 7 : 6} />
          </div>
          <div className="tm-motd-copy">
            <h1 id="tm-hero">Motion blocks for HyperFrames.</h1>
            <p>
              <span className="tm-lede-long">
                Preview each block live, customize its variables in the browser,
                and install the source into your project. You own the files.
                Hyfrme is never a runtime dependency.
              </span>
              <span className="tm-lede-short">
                Preview each block live, tune its variables, and install the
                source. You own the files.
              </span>
            </p>
            <p className="tm-flow" aria-label="Browse, customize, install, own it">
              <span>browse</span>
              <i aria-hidden="true">›</i>
              <span>customize</span>
              <i aria-hidden="true">›</i>
              <span>install</span>
              <i aria-hidden="true">›</i>
              <span>own it</span>
            </p>
            <p className="tm-motd-line">Install the source. You own the files.</p>
          </div>
          <div className="tm-motd-install">
            <span className="tm-label">install everything</span>
            <div className="tm-install-cmd tm-install-big">
              <code>
                <span className="tm-dollar" aria-hidden="true">$</span> {installAllCommand}
              </code>
              <button
                type="button"
                className="tm-copy"
                onClick={() => void copyCommand(installAllCommand)}
                aria-label={`Copy ${installAllCommand}`}
                data-copied={copied === installAllCommand}
              >
                {copied === installAllCommand ? "copied" : "copy"}
              </button>
            </div>
            <p className="tm-stats">
              <b>{totalBlocks}</b> blocks <i>·</i> <b>{categories.length}</b> categories <i>·</i>{" "}
              <b>{showcases.length}</b> showcases
            </p>
            <p className="tm-dim tm-motd-src">
              ported from{" "}
              {sources
                .filter((source) => source.id !== "hyfrme")
                .map((source, index) => (
                  <span key={source.id}>
                    {index ? " and " : ""}
                    <a href={source.repository} data-source={source.id} className="tm-src">
                      {source.id}
                    </a>{" "}
                    ({source.count})
                  </span>
                ))}{" "}
              · <a href={noticesUrl}>notices</a>
            </p>
          </div>
        </section>

        <nav className="tm-mtabs tm-anim" style={{ "--i": 2 } as CSSProperties} role="tablist" aria-label="Panes">
          {(["tree", "list", "preview", "about"] as MobileTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={mobileTab === tab}
              onClick={() => {
                setMobileTab(tab);
                if (tab === "list") setView("blocks");
                if (tab === "about" && view === "blocks") openView("about");
              }}
            >
              {tab}
              {tab === "list" ? <i>{items.length}</i> : null}
            </button>
          ))}
        </nav>

        <div className="tm-panes">
          <section
            className="tm-pane tm-pane-tree tm-anim"
            style={{ "--i": 2 } as CSSProperties}
            data-active={pane === "tree"}
            aria-label="Catalog tree"
            onFocus={() => setPane("tree")}
            onPointerDown={() => setPane("tree")}
          >
            <h2 className="tm-pt">
              <span className="tm-pane-no" aria-hidden="true">1</span>
              <span className="tm-pt-label">catalog</span>
              <span className="tm-pt-meta">{totalBlocks}</span>
            </h2>
            <div
              ref={treeRef}
              className="tm-tree"
              role="tree"
              tabIndex={0}
              aria-label="Categories"
              aria-activedescendant={`tm-node-${scopeNode.id.replace(/[^a-z0-9-]/gi, "_")}`}
            >
              {nodes.map((node) => {
                const count = counts ? counts.get(node.id) ?? 0 : node.members.length;
                const open = expanded.has(node.id);
                const active = node.id === scopeId;
                return (
                  <div
                    key={node.id}
                    id={`tm-node-${node.id.replace(/[^a-z0-9-]/gi, "_")}`}
                    role="treeitem"
                    aria-level={node.depth + 1}
                    aria-selected={active}
                    aria-expanded={node.children.length ? open : undefined}
                    className="tm-node"
                    data-depth={node.depth}
                    data-active={active}
                    data-empty={count === 0}
                    data-sep={node.id === "c:components"}
                    onClick={() => {
                      stopAttract();
                      changeScope(node.id);
                      if (view !== "blocks") openView("blocks");
                      if (isMobile) setMobileTab("list");
                      else if (node.children.length) toggleNode(node, node.id === scopeId ? undefined : true);
                    }}
                  >
                    {Array.from({ length: node.depth }, (_, level) => (
                      <span key={level} className="tm-guide" aria-hidden="true" />
                    ))}
                    <span
                      className="tm-twist"
                      data-open={open}
                      data-leaf={!node.children.length}
                      aria-hidden="true"
                      onClick={(event) => {
                        if (!node.children.length) return;
                        event.stopPropagation();
                        toggleNode(node);
                      }}
                    >
                      {node.children.length ? "›" : "·"}
                    </span>
                    <span className="tm-node-label">{node.label}</span>
                    {node.depth === 0 && node.category ? (
                      <span className="tm-node-bar" aria-hidden="true">
                        <Bar value={node.members.length} max={maxCount} cells={6} tone="dim" />
                      </span>
                    ) : null}
                    <span className="tm-node-count">
                      {counts ? `${count}` : count}
                    </span>
                    {node.hotkey ? <kbd className="tm-node-key">{node.hotkey}</kbd> : null}
                  </div>
                );
              })}
            </div>
            <div className="tm-tree-foot">
              {scopeNode.category ? (
                <a href={`/components?category=${scopeNode.category}`}>
                  open {scopeNode.category} in catalog <span aria-hidden="true">›</span>
                </a>
              ) : (
                <a href="/components">
                  open full catalog <span aria-hidden="true">›</span>
                </a>
              )}
            </div>
          </section>

          <section
            className="tm-pane tm-pane-main tm-anim"
            style={{ "--i": 3 } as CSSProperties}
            data-active={pane === "list"}
            aria-label="Blocks and output"
            onFocus={() => setPane("list")}
            onPointerDown={() => setPane("list")}
          >
            <div className="tm-pt tm-tabs" role="tablist" aria-label="Main pane" onKeyDown={onTabKey}>
              <span className="tm-pane-no" aria-hidden="true">2</span>
              {views.map((entry) => (
                <button
                  key={entry}
                  id={`tm-tab-${entry}`}
                  type="button"
                  role="tab"
                  aria-selected={view === entry}
                  tabIndex={view === entry ? 0 : -1}
                  onClick={() => openView(entry)}
                  data-view={entry}
                >
                  {viewLabels[entry]}
                  {entry === "blocks" ? <i>{items.length}</i> : null}
                </button>
              ))}
            </div>
            {view === "blocks" ? (
              <>
                {effectiveQuery ? (
                  <div className="tm-filterbar">
                    <span className="tm-filter-q">
                      <span className="tm-dim">filter</span> /{effectiveQuery}
                    </span>
                    <span className="tm-num">{items.length}</span>
                    <span className="tm-dim">in {crumb.join(" › ")}</span>
                    {liveQuery === null ? (
                      <button
                        type="button"
                        className="tm-btn tm-btn-small"
                        onClick={() => {
                          setQuery("");
                          changeScope(scopeId, { nextQuery: "", keepSlug: block?.slug });
                        }}
                      >
                        clear <kbd>esc</kbd>
                      </button>
                    ) : null}
                  </div>
                ) : null}
                <BlockList
                  items={items}
                  cursor={safeCursor}
                  query={effectiveQuery}
                  rowHeight={isMobile ? 44 : 28}
                  label={`Blocks in ${crumb.join(", ")}`}
                  scrollerRef={listRef}
                  onRowClick={onRowClick}
                  onClearQuery={() => {
                    setInput("");
                    setQuery("");
                    changeScope(searchOrigin.current?.scope ?? scopeId, { nextQuery: "" });
                    searchOrigin.current = null;
                  }}
                />
              </>
            ) : (
              <div
                ref={viewRef}
                key={`${view}-${viewNonce}`}
                className="tm-view"
                tabIndex={0}
                role="tabpanel"
                aria-labelledby={`tm-tab-${view}`}
              >
                {renderView()}
              </div>
            )}
            <span className="tm-pb">
              {view === "blocks" ? (
                <>
                  <b>{items.length ? safeCursor + 1 : 0}</b> of {items.length}
                </>
              ) : (
                <>
                  <kbd>esc</kbd> back to blocks
                </>
              )}
            </span>
          </section>

          <section
            ref={previewRef}
            tabIndex={-1}
            className="tm-pane tm-pane-preview tm-anim"
            style={{ "--i": 4 } as CSSProperties}
            data-active={pane === "preview"}
            data-paused={paused}
            aria-label="Preview"
            onFocus={() => setPane("preview")}
            onPointerDown={() => setPane("preview")}
            onPointerEnter={() => setHoverPreview(true)}
            onPointerLeave={() => setHoverPreview(false)}
          >
            <h2 className="tm-pt">
              <span className="tm-pane-no" aria-hidden="true">3</span>
              <span className="tm-pt-label">preview</span>
              <span className="tm-pt-meta">{block?.slug}</span>
            </h2>
            <PreviewPane
              block={block}
              screenBlock={screenBlock}
              details={details}
              pm={pm}
              onPm={setPm}
              onCopy={(command) => void copyCommand(command)}
              copied={copied}
              paused={paused}
            />
          </section>
        </div>

        <section
          className="tm-pane tm-shell tm-anim"
          style={{ "--i": 5 } as CSSProperties}
          data-active={inputFocused}
          aria-label="Command line"
        >
          <h2 className="tm-pt">
            <span className="tm-pane-no" aria-hidden="true">4</span>
            <span className="tm-pt-label">shell</span>
            <span className="tm-pt-meta">{commandNames.length} commands</span>
          </h2>
          <Shell
            value={input}
            onChange={onInputChange}
            onSubmit={run}
            onEscape={onEscapeInput}
            onHistory={onHistory}
            onNavigate={(delta) => setCursor(Math.min(items.length - 1, Math.max(0, safeCursor + delta)))}
            onCompleteList={onCompleteList}
            log={log}
            inputRef={inputRef}
            animate={!reducedMotion}
            focused={inputFocused}
            onFocusChange={(focused) => {
              setInputFocused(focused);
              if (focused) {
                setPane("shell");
                stopAttract();
              }
            }}
          />
        </section>

        <footer className="tm-status tm-anim" style={{ "--i": 6 } as CSSProperties}>
          <div className="tm-status-row">
            <span className="tm-seg tm-seg-mode" data-mode={mode}>
              {mode}
            </span>
            <span className="tm-seg tm-seg-crumb">{crumb.join(" › ")}</span>
            <span className="tm-seg tm-seg-pos">
              {items.length ? safeCursor + 1 : 0}/{items.length}
            </span>
            <span className="tm-status-fill" />
            <span className="tm-keys">
              {[
                ["↑↓/jk", "move"],
                ["⏎", "open"],
                ["/", "search"],
                ["c", "copy"],
                ["tab", "pane"],
                ["?", "help"],
              ].map(([keys, label]) => (
                <span key={label}>
                  <kbd>{keys === "⏎" ? "enter" : keys}</kbd> {label}
                </span>
              ))}
            </span>
          </div>
          <div className="tm-status-row tm-status-sub">
            <span className="tm-status-fill" />
            <span className="tm-status-hint">
              {mode === "AUTO" ? (
                <span className="tm-dim">cycling featured blocks · any key takes over · </span>
              ) : null}
              {paused ? <span className="tm-amber">preview paused · </span> : null}
              <span className="tm-dim">1-4 category · t theme</span>
            </span>
            <span className="tm-num tm-status-clock">{clock}</span>
          </div>
        </footer>
      </div>

      <ManPage
        onCopy={(command) => void copyCommand(command)}
        onCommand={(line) => {
          appRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
          run(line);
        }}
        copied={copied}
      />

      {helpOpen ? (
        <div
          className="tm-help-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tm-help-title"
          onClick={(event) => {
            if (event.target === event.currentTarget) setHelpOpen(false);
          }}
        >
          <div className="tm-help-box tm-pane" data-active="true">
            <h2 className="tm-pt" id="tm-help-title">
              <span className="tm-pt-label">keys</span>
              <span className="tm-pt-meta">everything also works with a mouse</span>
            </h2>
            <dl className="tm-help-keys">
              {keyBindings.map(([keys, about]) => (
                <div key={keys}>
                  <dt>
                    <kbd>{keys}</kbd>
                  </dt>
                  <dd>{about}</dd>
                </div>
              ))}
            </dl>
            <p className="tm-dim">
              Commands: {commandNames.join(", ")}. Type <b>help</b> in the shell
              for details.
            </p>
            <button ref={helpClose} type="button" className="tm-btn" onClick={() => setHelpOpen(false)}>
              close <kbd>esc</kbd>
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
