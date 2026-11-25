import { StrictMode, Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Picker } from "./Picker";
import { Switcher } from "./Switcher";
import { directionFromUrl, type Direction } from "./directions";
import "./shared/fonts.css";
import "./base.css";

function DirectionPage({ direction }: { direction: Direction }) {
  useEffect(() => {
    document.title = `${direction.name} — Hyfrme redesign`;
    const root = document.documentElement;
    root.style.background = direction.background;
    root.style.colorScheme = direction.colorScheme;
    root.dataset.direction = direction.id;
  }, [direction]);

  const { Component } = direction;
  return (
    <>
      <Suspense fallback={<div className="hfr-loading" />}>
        <Component />
      </Suspense>
      <Switcher current={direction} />
    </>
  );
}

function Root() {
  const direction = directionFromUrl();
  return direction ? <DirectionPage direction={direction} /> : <Picker />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
