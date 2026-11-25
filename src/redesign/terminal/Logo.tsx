import { forwardRef, useMemo, type CSSProperties } from "react";

const glyphs: string[][] = [
  ["##....", "##....", "#####.", "##..##", "##..##", "##..##", "##..##", "......", "......"],
  ["......", "......", "##..##", "##..##", "##..##", "##..##", ".#####", "....##", "#####."],
  ["..###", ".##..", "#####", ".##..", ".##..", ".##..", ".##..", ".....", "....."],
  [".....", ".....", "##.##", "####.", "##...", "##...", "##...", ".....", "....."],
  ["..........", "..........", "#########.", "##..##..##", "##..##..##", "##..##..##", "##..##..##", "..........", ".........."],
  ["......", "......", ".####.", "##..##", "######", "##....", ".#####", "......", "......"],
];

const rows = 9;

function buildCells() {
  const cells: { x: number; y: number }[] = [];
  let offset = 0;
  for (const glyph of glyphs) {
    glyph.forEach((line, y) => {
      [...line].forEach((char, x) => {
        if (char === "#") cells.push({ x: offset + x, y });
      });
    });
    offset += glyph[0].length + 1;
  }
  return { cells, columns: offset - 1 };
}

const { cells, columns } = buildCells();
export const logoColumns = columns + 1;
export const logoRows = rows + 1;

type LogoProps = {
  className?: string;
  /** Pixel pitch in CSS px. */
  pitch: number;
  title?: string;
};

/**
 * The hyfrme wordmark drawn as a pixel grid with a one-cell drop shadow, in
 * the spirit of figlet's shadow fonts. SVG keeps it aligned regardless of
 * which monospace glyphs the visitor's fonts provide.
 */
export const Logo = forwardRef<SVGSVGElement, LogoProps>(function Logo(
  { className, pitch, title = "hyfrme" },
  ref,
) {
  const width = logoColumns * pitch;
  const height = logoRows * pitch;
  const gap = Math.max(1, pitch * 0.14);
  const shapes = useMemo(
    () =>
      cells.map(({ x, y }) => ({
        key: `${x}-${y}`,
        x: x * pitch,
        y: y * pitch,
        style: { "--x": x, "--y": y } as CSSProperties,
      })),
    [pitch],
  );
  return (
    <svg
      ref={ref}
      className={className}
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={title}
    >
      <g className="tm-logo-shadow" transform={`translate(${pitch} ${pitch})`}>
        {shapes.map((cell) => (
          <rect
            key={cell.key}
            x={cell.x + gap / 2}
            y={cell.y + gap / 2}
            width={pitch - gap}
            height={pitch - gap}
          />
        ))}
      </g>
      <g className="tm-logo-face">
        {shapes.map((cell) => (
          <rect
            key={cell.key}
            x={cell.x}
            y={cell.y}
            width={pitch - gap}
            height={pitch - gap}
            style={cell.style}
          />
        ))}
      </g>
    </svg>
  );
});
