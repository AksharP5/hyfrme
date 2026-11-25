import { useEffect, useRef, useState, type RefObject } from "react";
import { categories, showcases, totalBlocks } from "../shared/data";
import { Logo, logoColumns } from "./Logo";

const command = "npx hyfrme@latest";

type BootProps = {
  target: RefObject<SVGSVGElement | null>;
  onAssemble: () => void;
  onDone: (skipped: boolean) => void;
};

export function Boot({ target, onAssemble, onDone }: BootProps) {
  const [typed, setTyped] = useState(0);
  const [phase, setPhase] = useState<"type" | "logo" | "meta" | "exit">("type");
  const logo = useRef<SVGSVGElement>(null);
  const finished = useRef(false);
  const [pitch] = useState(() =>
    Math.max(6, Math.min(21, Math.floor((window.innerWidth - 64) / (logoColumns + 4)))),
  );

  useEffect(() => {
    const timers: number[] = [];
    const animations: Animation[] = [];
    let frame = 0;
    const started = performance.now();

    const finish = (skipped: boolean) => {
      if (finished.current) return;
      finished.current = true;
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      animations.forEach((animation) => animation.cancel());
      onDone(skipped);
    };

    const type = (now: number) => {
      const count = Math.min(command.length, Math.floor((now - started) / 21));
      setTyped(count);
      if (count < command.length) frame = requestAnimationFrame(type);
    };
    frame = requestAnimationFrame(type);

    const exit = () => {
      setPhase("exit");
      onAssemble();
      const from = logo.current?.getBoundingClientRect();
      const to = target.current?.getBoundingClientRect();
      if (logo.current && from && to && from.width > 0 && to.width > 0) {
        animations.push(
          logo.current.animate(
            [
              { transform: "translate(0, 0) scale(1)" },
              {
                transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width})`,
              },
            ],
            { duration: 520, easing: "cubic-bezier(.76,0,.24,1)", fill: "forwards" },
          ),
        );
      }
      timers.push(window.setTimeout(() => finish(false), 540));
    };

    timers.push(window.setTimeout(() => setPhase("logo"), 420));
    timers.push(window.setTimeout(() => setPhase("meta"), 780));
    timers.push(window.setTimeout(exit, 1060));

    const skipKey = (event: KeyboardEvent) => {
      if (!(event.altKey || event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      finish(true);
    };
    const skipPointer = () => finish(true);
    window.addEventListener("keydown", skipKey, true);
    window.addEventListener("pointerdown", skipPointer, true);
    window.addEventListener("wheel", skipPointer, { capture: true, passive: true });
    window.addEventListener("touchstart", skipPointer, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      timers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("keydown", skipKey, true);
      window.removeEventListener("pointerdown", skipPointer, true);
      window.removeEventListener("wheel", skipPointer, true);
      window.removeEventListener("touchstart", skipPointer, true);
    };
  }, [onAssemble, onDone, target]);

  return (
    <div className="tm-boot" data-phase={phase} aria-hidden="true">
      <div className="tm-boot-bg" />
      <div className="tm-boot-inner">
        <p className="tm-boot-cmd">
          <span className="tm-boot-dollar">$</span> {command.slice(0, typed)}
          <span className="tm-boot-caret" data-done={typed >= command.length} />
        </p>
        <Logo ref={logo} pitch={pitch} className="tm-boot-logo" />
        <p className="tm-boot-meta">
          <b>{totalBlocks}</b> blocks <i>·</i> <b>{categories.length}</b> categories{" "}
          <i>·</i> <b>{showcases.length}</b> showcases
        </p>
        <p className="tm-boot-skip">press any key to skip</p>
      </div>
    </div>
  );
}
