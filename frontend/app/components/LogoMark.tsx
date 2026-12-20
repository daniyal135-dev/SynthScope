import { useId } from 'react';

/**
 * SynthScope logo mark: a scope lens whose ring breaks open at the top-right,
 * where the "synthetic" escapes as pixels. The centre dot is the point of focus.
 * Cyan (authentic) -> violet -> crimson (synthetic) gradient. Works from 16 px up.
 */
export default function LogoMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, '');
  const grad = `ss-ring-${id}`;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" className={className} role="img" aria-label="SynthScope logo">
      <defs>
        <linearGradient id={grad} x1="6" y1="42" x2="42" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor="#22d3ee" />
          <stop offset="0.55" stopColor="#a855f7" />
          <stop offset="1" stopColor="#ff3b5c" />
        </linearGradient>
      </defs>
      <g className="logo-ring" style={{ transformOrigin: '24px 24px' }}>
        <path d="M33.5 8.6A17 17 0 1 0 41 24" stroke={`url(#${grad})`} strokeWidth="5.5" strokeLinecap="round" />
      </g>
      <g className="logo-pixels" fill="#ff3b5c">
        <rect x="36.5" y="9.5" width="5" height="5" rx="1.2" />
        <rect x="42" y="4" width="3.5" height="3.5" rx="0.9" opacity="0.7" />
        <rect x="40.6" y="15.6" width="3" height="3" rx="0.8" opacity="0.5" />
      </g>
      <circle cx="24" cy="24" r="5.5" fill="currentColor" />
    </svg>
  );
}
