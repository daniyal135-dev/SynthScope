'use client';

import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';

function read(): Theme {
  if (typeof document === 'undefined') return 'dark';
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

/** Current app theme, kept in sync with the <html data-theme> attribute. */
export function useTheme(): Theme {
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => {
    setTheme(read());
    const mo = new MutationObserver(() => setTheme(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  return theme;
}

/** True on touch-first devices (no hover). Used to skip pointer-driven 3D tilt. */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    setCoarse(window.matchMedia('(hover: none), (pointer: coarse)').matches);
  }, []);
  return coarse;
}
