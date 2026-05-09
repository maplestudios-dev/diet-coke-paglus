import { CSSProperties } from "react";

// Bauhaus-style geometric tiles (red / black / silver / white)
// Each tile is a 100x100 viewBox SVG. Used as decorative accents.

type TileProps = { className?: string; style?: CSSProperties };

const base = "block";

export const TileBullseye = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--silver))" />
    <circle cx="0" cy="50" r="50" fill="hsl(var(--primary))" />
    <circle cx="0" cy="50" r="30" fill="hsl(var(--silver))" />
    <circle cx="0" cy="50" r="14" fill="hsl(var(--primary))" />
  </svg>
);

export const TileStripes = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--silver))" />
    {Array.from({ length: 7 }).map((_, i) => (
      <rect key={i} x="0" y={i * 14 + 4} width="100" height="6" fill="hsl(var(--ink))" />
    ))}
  </svg>
);

export const TileTriangles = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--silver))" />
    <polygon points="50,8 92,80 8,80" fill="hsl(var(--ink))" />
    <polygon points="50,80 30,46 70,46" fill="hsl(var(--primary))" />
  </svg>
);

export const TileStar = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--silver) / 0.6)" />
    <path d="M50 0 Q55 45 100 50 Q55 55 50 100 Q45 55 0 50 Q45 45 50 0 Z" fill="hsl(var(--background))" />
  </svg>
);

export const TileQuadCircle = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <circle cx="50" cy="50" r="50" fill="hsl(var(--silver))" />
    <path d="M50 0 A50 50 0 0 1 100 50 L50 50 Z" fill="hsl(var(--primary))" />
    <path d="M0 50 A50 50 0 0 1 50 0 L50 50 Z" fill="hsl(var(--ink))" />
    <path d="M50 100 A50 50 0 0 1 0 50 L50 50 Z" fill="hsl(var(--primary))" />
  </svg>
);

export const TileCheckers = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--silver))" />
    {Array.from({ length: 16 }).map((_, i) => {
      const x = (i % 4) * 25;
      const y = Math.floor(i / 4) * 25;
      const on = (Math.floor(i / 4) + i) % 2 === 0;
      return on ? <rect key={i} x={x} y={y} width="25" height="25" fill="hsl(var(--primary))" /> : null;
    })}
  </svg>
);

export const TileDots = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--ink))" />
    {[20, 50, 80].map((cy) =>
      [20, 50, 80].map((cx) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="11" fill="hsl(var(--silver))" />
      ))
    )}
  </svg>
);

export const TileSplitDiag = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--primary))" />
    <polygon points="0,0 100,0 0,100" fill="hsl(var(--ink))" />
    <circle cx="68" cy="68" r="14" fill="hsl(var(--silver))" />
  </svg>
);

export const TileLeaf = ({ className = "", style }: TileProps) => (
  <svg viewBox="0 0 100 100" className={`${base} ${className}`} style={style} aria-hidden>
    <rect width="100" height="100" fill="hsl(var(--ink))" />
    <path d="M0 100 A100 100 0 0 1 100 0 L100 100 Z" fill="hsl(var(--silver))" />
  </svg>
);

const TILES = [
  TileBullseye, TileStripes, TileTriangles, TileStar,
  TileQuadCircle, TileCheckers, TileDots, TileSplitDiag, TileLeaf,
];

// Decorative grid band — a strip of geometric tiles
export const BauhausBand = ({
  count = 8,
  className = "",
  tileClassName = "h-16 w-16 md:h-20 md:w-20",
  seed = 0,
}: {
  count?: number;
  className?: string;
  tileClassName?: string;
  seed?: number;
}) => (
  <div className={`flex flex-wrap gap-0 ${className}`} aria-hidden>
    {Array.from({ length: count }).map((_, i) => {
      const Tile = TILES[(i + seed) % TILES.length];
      return <Tile key={i} className={tileClassName} />;
    })}
  </div>
);

// Decorative cluster — a 2x2 or 3x3 grid of tiles
export const BauhausCluster = ({
  cols = 3,
  rows = 3,
  className = "",
  seed = 0,
}: {
  cols?: number;
  rows?: number;
  className?: string;
  seed?: number;
}) => (
  <div
    className={`grid border-2 border-ink shadow-pop ${className}`}
    style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
    aria-hidden
  >
    {Array.from({ length: cols * rows }).map((_, i) => {
      const Tile = TILES[(i * 3 + seed) % TILES.length];
      return <Tile key={i} className="aspect-square w-full" />;
    })}
  </div>
);

// Single floating ornament
export const BauhausOrnament = ({
  variant = 0,
  className = "",
  style,
}: {
  variant?: number;
  className?: string;
  style?: CSSProperties;
}) => {
  const Tile = TILES[variant % TILES.length];
  return <Tile className={className} style={style} />;
};
