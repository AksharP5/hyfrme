import { useEffect, useRef, useState } from "react";
import { clamp, lerp, sky } from "./util";

const vertexSource = `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`;

const fragmentSource = `
precision mediump float;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uPointer;
uniform float uScroll;
uniform float uWarp;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) {
    value += amplitude * noise(p);
    p = turn * p;
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  float t = uTime * 0.035;
  p += uPointer * 0.05;
  p.y -= uScroll * 0.12;

  vec2 q = vec2(fbm(p * 1.3 + vec2(0.0, t)), fbm(p * 1.3 + vec2(5.2, 1.3 - t)));
  vec2 r = vec2(
    fbm(p * 1.7 + 3.0 * q + vec2(1.7, 9.2) + t * 1.4),
    fbm(p * 1.7 + 3.0 * q + vec2(8.3, 2.8) - t)
  );
  float f = fbm(p * 1.15 + 2.6 * r);

  vec3 base = vec3(0.020, 0.016, 0.043);
  vec3 violet = vec3(0.545, 0.361, 1.0);
  vec3 coral = vec3(1.0, 0.541, 0.361);
  vec3 mist = vec3(0.82, 0.76, 1.0);

  float band = exp(-pow((p.y + 0.18 * sin(p.x * 1.6 + t * 3.0) + 0.05) * 1.7, 2.0));
  float glow = smoothstep(0.32, 0.92, f);
  vec3 color = base;
  color += violet * 0.42 * glow * (0.35 + 0.9 * band);
  color += coral * 0.34 * smoothstep(0.5, 1.0, r.x * f * 1.7) * band;
  color += mist * 0.05 * smoothstep(0.55, 0.95, q.y) * glow;
  color += violet * 0.18 * uWarp * exp(-dot(p, p) * 3.0);

  float vignette = 1.0 - 0.7 * dot(uv - 0.5, uv - 0.5) * 2.0;
  color *= vignette;
  gl_FragColor = vec4(color, 1.0);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function Aurora({ reduced }: { reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      setFailed(true);
      return;
    }
    const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
    const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
    const program = gl.createProgram();
    if (!vertex || !fragment || !program) {
      setFailed(true);
      return;
    }
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      setFailed(true);
      return;
    }
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, "aPosition");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {
      resolution: gl.getUniformLocation(program, "uResolution"),
      time: gl.getUniformLocation(program, "uTime"),
      pointer: gl.getUniformLocation(program, "uPointer"),
      scroll: gl.getUniformLocation(program, "uScroll"),
      warp: gl.getUniformLocation(program, "uWarp"),
    };

    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    let raf = 0;
    let last = 0;
    let warp = 0;
    const start = performance.now();

    const resize = () => {
      // The nebula is soft, so half resolution (DPR capped at 1.5) is plenty.
      const scale = Math.min(window.devicePixelRatio || 1, 1.5) * 0.5;
      canvas.width = Math.max(1, Math.round(window.innerWidth * scale));
      canvas.height = Math.max(1, Math.round(window.innerHeight * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const render = (now: number) => {
      pointer.sx = lerp(pointer.sx, pointer.x, 0.05);
      pointer.sy = lerp(pointer.sy, pointer.y, 0.05);
      warp = lerp(warp, sky.warp, 0.12);
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height);
      gl.uniform1f(uniforms.time, reduced ? 12 : (now - start) / 1000);
      gl.uniform2f(uniforms.pointer, pointer.sx, pointer.sy);
      gl.uniform1f(uniforms.scroll, window.scrollY / Math.max(1, window.innerHeight));
      gl.uniform1f(uniforms.warp, warp);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      render(now);
    };

    let onScreen = true;
    const measureScreen = () => {
      const launch = document.getElementById("ob-orbit");
      const rect = (launch ?? canvas).getBoundingClientRect();
      onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
    };
    const startLoop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reduced || document.hidden || !onScreen) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * -2;
    };
    const onResize = () => {
      resize();
      measureScreen();
      if (onScreen) render(performance.now());
      startLoop();
    };
    const onScroll = () => {
      const was = onScreen;
      measureScreen();
      if (!onScreen) {
        warp = 0;
        sky.warp = 0;
      }
      if (was !== onScreen) {
        if (!onScreen) render(performance.now());
        startLoop();
      } else if (reduced && onScreen) render(performance.now());
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(raf);
      setFailed(true);
    };

    resize();
    measureScreen();
    render(start);
    startLoop();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, { passive: true });
    if (!reduced) window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", startLoop);
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", startLoop);
      canvas.removeEventListener("webglcontextlost", onLost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
    };
  }, [reduced]);

  return failed ? (
    <div className="ob-aurora-fallback" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  ) : (
    <canvas ref={canvasRef} className="ob-aurora" aria-hidden="true" />
  );
}

type Star = {
  x: number;
  y: number;
  z: number;
  size: number;
  alpha: number;
  twinkle: number;
  phase: number;
  tint: string;
};

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 16807) % 2147483647;
    return (value - 1) / 2147483646;
  };
}

function makeStars(width: number, height: number): Star[] {
  const random = seeded(4321);
  const count = Math.min(380, Math.round((width * height) / 4200));
  return Array.from({ length: count }, () => {
    const z = 0.15 + random() ** 1.6 * 0.85;
    const roll = random();
    return {
      x: random(),
      y: random(),
      z,
      size: 0.5 + z * 1.3,
      alpha: 0.25 + z * 0.6,
      twinkle: 0.4 + random() * 1.6,
      phase: random() * Math.PI * 2,
      tint: roll > 0.94 ? "255,178,145" : roll > 0.88 ? "210,196,255" : "241,236,255",
    };
  });
}

function Starfield({ reduced }: { reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    let stars: Star[] = [];
    let width = 0;
    let height = 0;
    let raf = 0;
    let last = 0;
    const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    let warp = 0;

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      stars = makeStars(width, height);
    };

    const draw = (now: number) => {
      pointer.sx = lerp(pointer.sx, pointer.x, 0.06);
      pointer.sy = lerp(pointer.sy, pointer.y, 0.06);
      warp = lerp(warp, sky.warp, 0.15);
      const scroll = reduced ? 0 : window.scrollY;
      const t = now / 1000;
      const cx = width / 2;
      const cy = height / 2;
      context.clearRect(0, 0, width, height);
      for (const star of stars) {
        const x = (((star.x * width + pointer.sx * star.z * 22) % width) + width) % width;
        const y =
          (((star.y * height - scroll * star.z * 0.12 + pointer.sy * star.z * 14) % height) +
            height) %
          height;
        const flicker = reduced ? 1 : 0.6 + 0.4 * Math.sin(t * star.twinkle + star.phase);
        const alpha = clamp(star.alpha * flicker + warp * 0.3);
        context.fillStyle = `rgba(${star.tint},${alpha})`;
        if (warp > 0.02) {
          const length = warp * star.z * 0.55;
          context.strokeStyle = context.fillStyle;
          context.lineWidth = star.size;
          context.beginPath();
          context.moveTo(x, y);
          context.lineTo(x + (x - cx) * length, y + (y - cy) * length);
          context.stroke();
        } else {
          context.fillRect(x, y, star.size, star.size);
        }
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 33) return;
      last = now;
      draw(now);
    };
    let onScreen = true;
    const measureScreen = () => {
      const launch = document.getElementById("ob-orbit");
      const rect = (launch ?? canvas).getBoundingClientRect();
      onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
    };
    const startLoop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      if (reduced || document.hidden || !onScreen) return;
      last = performance.now();
      raf = requestAnimationFrame(loop);
    };
    const onPointer = (event: PointerEvent) => {
      pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
      pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
    };
    const onResize = () => {
      resize();
      measureScreen();
      if (onScreen) draw(performance.now());
      startLoop();
    };
    const onScroll = () => {
      const was = onScreen;
      measureScreen();
      if (!onScreen) {
        warp = 0;
        sky.warp = 0;
      }
      if (was !== onScreen) {
        if (!onScreen) draw(performance.now());
        startLoop();
      }
    };

    resize();
    measureScreen();
    draw(performance.now());
    startLoop();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    if (!reduced) window.addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", startLoop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", startLoop);
    };
  }, [reduced]);

  return <canvas ref={canvasRef} className="ob-stars" aria-hidden="true" />;
}

function Spotlight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const target = { x: window.innerWidth / 2, y: window.innerHeight / 3 };
    const current = { ...target };
    let raf = 0;
    const tick = () => {
      current.x = lerp(current.x, target.x, 0.14);
      current.y = lerp(current.y, target.y, 0.14);
      element.style.transform = `translate3d(${current.x}px, ${current.y}px, 0)`;
      raf =
        Math.abs(current.x - target.x) + Math.abs(current.y - target.y) > 0.5
          ? requestAnimationFrame(tick)
          : 0;
    };
    const onPointer = (event: PointerEvent) => {
      target.x = event.clientX;
      target.y = event.clientY;
      element.dataset.on = "true";
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const onLeave = () => {
      element.dataset.on = "false";
    };
    tick();
    window.addEventListener("pointermove", onPointer, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);
  return <div ref={ref} className="ob-spot" aria-hidden="true" data-on="false" />;
}

export function Sky({ reduced }: { reduced: boolean }) {
  return (
    <>
      <div className="ob-sky" aria-hidden="true">
        <Aurora reduced={reduced} />
        <Starfield reduced={reduced} />
      </div>
      {reduced ? null : <Spotlight />}
      <div className="ob-grain" aria-hidden="true" />
    </>
  );
}
