import { useRef } from "react";
import { Board, type BoardApi } from "./Board";
import { Spec } from "./Spec";
import "./canvas.css";

export default function Canvas() {
  const api = useRef<BoardApi | null>(null);
  return (
    <div className="cv-root">
      <a className="cv-skip" href="#cv-page">
        Skip the board
      </a>
      <main>
        <Board apiRef={api} />
        <a className="cv-peek" href="#cv-page" aria-label="How it works, parity, and showcases">
          <span className="cv-peek-text">How it works</span>
          <span aria-hidden="true">↓</span>
        </a>
        <Spec api={api} />
      </main>
    </div>
  );
}
