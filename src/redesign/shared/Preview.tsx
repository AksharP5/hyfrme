import { useEffect, useRef, type CSSProperties } from "react";
import { useInView, usePageVisible, useReducedMotion } from "./hooks";

type PreviewProps = {
  src: string;
  poster: string;
  className?: string;
  style?: CSSProperties;
  /**
   * `visible` plays while on screen, `active` follows the `active` prop
   * (hover or selection), `still` only shows the poster.
   */
  mode?: "visible" | "active" | "still";
  active?: boolean;
  alt?: string;
  fit?: "cover" | "contain";
  onTime?: (seconds: number, duration: number) => void;
};

/**
 * A muted, looping catalog preview that never plays offscreen, in a hidden
 * tab, or when the visitor prefers reduced motion. The video source is only
 * attached once the element is near the viewport.
 */
export function Preview({
  src,
  poster,
  className,
  style,
  mode = "visible",
  active = false,
  alt = "",
  fit = "cover",
  onTime,
}: PreviewProps) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const inView = useInView(wrapper, { threshold: 0.15, rootMargin: "120px" });
  const pageVisible = usePageVisible();
  const reducedMotion = useReducedMotion();
  const shouldPlay =
    mode !== "still" &&
    inView &&
    pageVisible &&
    !reducedMotion &&
    (mode === "visible" || active);

  useEffect(() => {
    const element = video.current;
    if (!element) return;
    if (shouldPlay) {
      if (element.getAttribute("src") !== src) element.src = src;
      void element.play().catch(() => undefined);
    } else {
      element.pause();
    }
  }, [shouldPlay, src]);

  useEffect(() => {
    const element = video.current;
    if (!element || !onTime) return;
    const update = () => onTime(element.currentTime, element.duration || 0);
    element.addEventListener("timeupdate", update);
    return () => element.removeEventListener("timeupdate", update);
  }, [onTime]);

  return (
    <span
      ref={wrapper}
      className={className}
      style={{
        position: "relative",
        display: "block",
        overflow: "hidden",
        ...style,
      }}
      data-playing={shouldPlay ? "true" : "false"}
    >
      <img
        src={poster}
        alt={alt}
        loading="lazy"
        decoding="async"
        style={{
          position: "absolute",
          inset: 0,
          width: "100%",
          height: "100%",
          objectFit: fit,
        }}
      />
      {mode !== "still" ? (
        <video
          ref={video}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: fit,
          }}
        />
      ) : null}
    </span>
  );
}
