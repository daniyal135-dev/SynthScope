'use client';

import { Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';

export const THEME_STORAGE_KEY = 'synthscope-theme';

export default function ThemeToggle({ className = '' }: { className?: string }) {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const attr = document.documentElement.getAttribute('data-theme');
    if (attr === 'dark' || attr === 'light') setTheme(attr);
  }, []);

  const toggle = () => {
    const next: 'light' | 'dark' = theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    setTheme(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      aria-pressed={theme === 'dark'}
      className={`relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-app-border text-app-text transition-colors hover:border-app-accent/50 hover:bg-app-accent-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-app-accent/45 ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        {mounted ? (
          <motion.span
            key={theme}
            initial={{ y: 14, rotate: -90, opacity: 0 }}
            animate={{ y: 0, rotate: 0, opacity: 1 }}
            exit={{ y: -14, rotate: 90, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="flex"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={2} aria-hidden />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={2} aria-hidden />
            )}
          </motion.span>
        ) : (
          <span className="h-4 w-4" aria-hidden />
        )}
      </AnimatePresence>
    </button>
  );
}
