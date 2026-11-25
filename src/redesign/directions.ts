import { lazy, type ComponentType, type LazyExoticComponent } from "react";

export type Direction = {
  id: string;
  number: number;
  name: string;
  concept: string;
  detail: string;
  palette: string[];
  background: string;
  colorScheme: "light" | "dark";
  Component: LazyExoticComponent<ComponentType>;
};

export const directions: Direction[] = [
  {
    id: "canvas",
    number: 1,
    name: "Canvas",
    concept: "The whole library on one infinite board.",
    detail:
      "A light design-tool canvas. Drag to pan, scroll to zoom, and fly between clusters of live previews grouped by category.",
    palette: ["#f3f2ee", "#1b1b1f", "#3b5bff", "#ff6b3d"],
    background: "#f3f2ee",
    colorScheme: "light",
    Component: lazy(() => import("./canvas/Canvas")),
  },
  {
    id: "broadcast",
    number: 2,
    name: "Control Room",
    concept: "A broadcast switcher for motion.",
    detail:
      "A dark video wall with tally lights, timecode, and program and preview monitors. Choosing a block cuts it to air.",
    palette: ["#0d0e10", "#e8e6df", "#ff3b30", "#ffb000"],
    background: "#0d0e10",
    colorScheme: "dark",
    Component: lazy(() => import("./broadcast/Broadcast")),
  },
  {
    id: "pop",
    number: 3,
    name: "Sticker Shop",
    concept: "Loud, bouncy, and made to be picked up.",
    detail:
      "Neo-brutalist color, thick outlines, hard shadows, springy cards, and handwritten notes. Motion that feels physical.",
    palette: ["#ffe14d", "#111111", "#ff5ca8", "#3d7bff"],
    background: "#ffe14d",
    colorScheme: "light",
    Component: lazy(() => import("./pop/Pop")),
  },
  {
    id: "terminal",
    number: 4,
    name: "Terminal",
    concept: "The CLI, promoted to the homepage.",
    detail:
      "A keyboard-first text interface with panes, a command line, and live previews. Everything is reachable without a mouse.",
    palette: ["#07090a", "#c8ffd4", "#39ff88", "#ffcc66"],
    background: "#07090a",
    colorScheme: "dark",
    Component: lazy(() => import("./terminal/Terminal")),
  },
  {
    id: "orbit",
    number: 5,
    name: "Orbit",
    concept: "A cinematic camera move through the catalog.",
    detail:
      "Deep-space gradients, a 3D ring of previews, and a scroll-driven camera that flies from overview to close-up.",
    palette: ["#05040b", "#f1ecff", "#8b5cff", "#ff8a5c"],
    background: "#05040b",
    colorScheme: "dark",
    Component: lazy(() => import("./orbit/Orbit")),
  },
];

export function directionFromUrl() {
  const id = new URLSearchParams(window.location.search).get("v");
  return directions.find((direction) => direction.id === id) ?? null;
}

export function directionHref(direction: Direction) {
  return `/redesign/?v=${direction.id}`;
}
