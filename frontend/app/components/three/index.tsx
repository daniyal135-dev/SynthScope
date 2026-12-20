'use client';

import dynamic from 'next/dynamic';

/** Placeholder while the WebGL bundle loads (and when WebGL is unavailable). */
function OrbFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center" aria-hidden>
      <div className="relative h-56 w-56">
        <div className="glow-spot absolute -inset-10 animate-pulse [--spot:var(--glow-a)]" />
        <div className="absolute inset-6 rounded-full border border-app-border-strong" />
      </div>
    </div>
  );
}

/** Client-only 3D orb (three.js is never rendered on the server). */
export const ForensicOrb = dynamic(() => import('./ForensicOrb'), {
  ssr: false,
  loading: () => <OrbFallback />,
});
