'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Search, X, type LucideIcon } from 'lucide-react';
import { Eyebrow, Reveal } from './motion';

/** Big page title block used by inner pages. */
export function PageHeader({
  eyebrow,
  title,
  accent,
  subtitle,
  actions,
}: {
  eyebrow: string;
  title: string;
  accent: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <Reveal className="mb-10 flex flex-col items-center text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="font-display mt-6 text-4xl font-bold text-app-text sm:text-6xl">
        {title} <span className="text-gradient">{accent}</span>
      </h1>
      <p className="mt-4 max-w-2xl text-[15.5px] leading-relaxed text-app-muted">{subtitle}</p>
      {actions ? <div className="mt-7 flex flex-wrap justify-center gap-3">{actions}</div> : null}
    </Reveal>
  );
}

/** Horizontal chip filter with a sliding highlight. */
export function FilterChips<T extends string>({
  options,
  value,
  onChange,
  layoutId,
}: {
  options: { id: T; label: string; icon?: LucideIcon; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  layoutId: string;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.id)}
            className={`relative flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-medium transition-colors ${
              active ? 'border-transparent text-white' : 'border-app-border text-app-muted hover:border-app-border-strong hover:text-app-text'
            }`}
          >
            {active ? (
              <motion.span
                layoutId={layoutId}
                className="btn-primary-glow absolute inset-0 rounded-xl"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            ) : null}
            {o.icon ? <o.icon className="relative h-3.5 w-3.5" aria-hidden /> : null}
            <span className="relative">{o.label}</span>
            {o.count !== undefined ? (
              <span className={`relative font-mono text-[11px] ${active ? 'text-white/80' : 'text-app-muted'}`}>{o.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** Search input that reports its value after the user pauses typing. */
export function SearchBox({
  placeholder,
  onSearch,
  delay = 350,
}: {
  placeholder: string;
  onSearch: (q: string) => void;
  delay?: number;
}) {
  const [q, setQ] = useState('');
  const cb = useRef(onSearch);
  cb.current = onSearch;
  useEffect(() => {
    const t = setTimeout(() => cb.current(q.trim()), delay);
    return () => clearTimeout(t);
  }, [q, delay]);
  return (
    <div className="relative w-full sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" aria-hidden />
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="field !py-2.5 !pl-10"
      />
    </div>
  );
}

/** Accessible modal dialog with a spring-in panel. Closes on Escape / backdrop click. */
export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center p-3 sm:items-center sm:p-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <button type="button" aria-label="Close dialog" className="absolute inset-0 bg-black/55" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 30, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className={`relative max-h-[90vh] w-full overflow-y-auto rounded-3xl border border-app-border bg-app-surface p-6 shadow-[var(--card-shadow)] sm:p-8 ${
              wide ? 'max-w-3xl' : 'max-w-xl'
            }`}
          >
            <div className="mb-6 flex items-start justify-between gap-4">
              <h2 className="font-display text-2xl font-bold text-app-text">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-app-border text-app-muted transition-colors hover:text-app-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: LucideIcon;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <div className="glass flex flex-col items-center rounded-3xl px-6 py-16 text-center">
      <span className="relative flex h-16 w-16 items-center justify-center">
        <span className="absolute inset-0 animate-spin-slow rounded-2xl border border-dashed border-app-accent/40" />
        <Icon className="h-7 w-7 text-app-accent" aria-hidden />
      </span>
      <h3 className="font-display mt-5 text-xl font-bold text-app-text">{title}</h3>
      <p className="mt-2 max-w-md text-sm text-app-muted">{body}</p>
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

/** Coloured initials avatar (stable colour per name). */
export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
  return (
    <span
      className="font-display flex shrink-0 items-center justify-center rounded-xl font-bold text-white"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.38,
        background: `linear-gradient(135deg, hsl(${hue} 75% 52%), hsl(${(hue + 40) % 360} 75% 42%))`,
      }}
      aria-hidden
    >
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-app-bg-mid/70 ${className}`} />;
}
