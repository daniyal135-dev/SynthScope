/**
 * DMI+ logo mark (SVG). A forensic lens inside viewfinder brackets:
 * left half = solid "authentic" (cyan), right half = dissolving "synthetic" pixels (red),
 * with a scan line across the middle. Works from 16 px (favicon) up.
 */

// right-half pixel grid that approximates the other half of the lens, plus a few "escaping" pixels
const PIXELS: [number, number, number, number][] = [
  // x, y, size, opacity
  [21, 11.5, 3, 1],
  [21, 14.7, 3, 1],
  [21, 17.9, 3, 1],
  [21, 21.1, 3, 1],
  [21, 24.3, 3, 0.9],
  [24.2, 14.7, 3, 0.95],
  [24.2, 17.9, 3, 1],
  [24.2, 21.1, 3, 0.85],
  [24.2, 24.3, 3, 0.6],
  [27.4, 17.9, 3, 0.75],
  [27.6, 12.4, 2, 0.55],
  [31, 15.5, 2, 0.5],
  [30.4, 23.2, 2.2, 0.45],
  [33.4, 20.6, 1.6, 0.35],
];

export default function LogoMark({ size = 36, className = '', animated = false }: { size?: number; className?: string; animated?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      role="img"
      aria-label="DMI+ logo"
    >
      <defs>
        <linearGradient id="dmi-real" x1="11" y1="11" x2="20" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#67e8f9" />
          <stop offset="1" stopColor="#0891b2" />
        </linearGradient>
        <linearGradient id="dmi-fake" x1="21" y1="11" x2="34" y2="29" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff5c7a" />
          <stop offset="1" stopColor="#e11d48" />
        </linearGradient>
      </defs>

      {/* viewfinder brackets */}
      <g stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.9">
        <path d="M4 11V6.5A2.5 2.5 0 0 1 6.5 4H11" />
        <path d="M29 4h4.5A2.5 2.5 0 0 1 36 6.5V11" />
        <path d="M36 29v4.5a2.5 2.5 0 0 1-2.5 2.5H29" />
        <path d="M11 36H6.5A2.5 2.5 0 0 1 4 33.5V29" />
      </g>

      {/* authentic half */}
      <path d="M20 11a9 9 0 0 0 0 18z" fill="url(#dmi-real)" />

      {/* synthetic half, dissolving into pixels */}
      <g fill="url(#dmi-fake)">
        {PIXELS.map(([x, y, s, o], i) => (
          <rect key={i} x={x} y={y} width={s} height={s} rx={0.4} opacity={o} />
        ))}
      </g>

      {/* scan line */}
      <g className={animated ? 'logo-scan' : undefined}>
        <rect x="7" y="19.35" width="26" height="1.3" rx="0.65" fill="currentColor" />
      </g>
    </svg>
  );
}
