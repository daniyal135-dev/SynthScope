'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import {
  FileText,
  Image as ImageIcon,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ScanSearch,
  Video,
  X,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import { getAuthToken, removeAuthToken } from '@/lib/api';

/* ------------------------------------------------------------------ */
/* Background: perspective grid floor + glows + scan line + noise      */
/* ------------------------------------------------------------------ */
export function AppBackground({ children, grid = true }: { children: React.ReactNode; grid?: boolean }) {
  return (
    <div className="cyber-bg-layer relative min-h-screen overflow-x-clip text-app-text">
      {/* static, painted once: glows are gradients (no blur filters), grid does not animate */}
      <div className="app-backdrop" aria-hidden>
        {grid ? <div className="grid-floor opacity-60" /> : null}
      </div>
      <div className="relative z-[2]">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */
export const SITE_NAV = [
  { href: '/', label: 'Home' },
  { href: '/upload/image', label: 'Analyze', match: '/upload' },
  { href: '/archive', label: 'Archive' },
  { href: '/forum', label: 'Forum' },
  { href: '/knowledge', label: 'Knowledge' },
  { href: '/dashboard', label: 'Dashboard' },
] as const;

export function useIsAuthed() {
  const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => {
    setAuthed(!!getAuthToken());
  }, []);
  return authed;
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link
      href="/"
      className="group flex shrink-0 items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-app-accent/45"
    >
      <span className="relative flex h-9 w-9 items-center justify-center">
        <span className="glow-spot absolute -inset-2 rounded-full opacity-70 transition-opacity group-hover:opacity-100 [--spot:var(--app-accent-ring)]" />
        <Image
          src="/banner/logo.png"
          alt=""
          width={72}
          height={72}
          priority
          className="relative h-9 w-9 rounded-full object-cover ring-1 ring-white/10 transition-transform duration-500 group-hover:rotate-[20deg] group-hover:scale-110"
        />
      </span>
      {!compact ? (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[15px] font-bold tracking-tight text-app-text">
            DMI<span className="text-app-accent">+</span>
          </span>
          <span className="mt-0.5 font-mono text-[9.5px] uppercase tracking-[0.22em] text-app-muted">
            media forensics
          </span>
        </span>
      ) : null}
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const authed = useIsAuthed();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string, match?: string) =>
    match ? pathname.startsWith(match) : href === '/' ? pathname === '/' : pathname.startsWith(href);

  const signOut = () => {
    removeAuthToken();
    router.push('/auth/signin');
  };

  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5">
      <motion.div
        initial={{ y: -24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        className={`glass-blur mx-auto flex max-w-6xl items-center justify-between gap-3 rounded-2xl px-3 py-2 transition-shadow duration-300 sm:px-4 ${
          scrolled ? 'shadow-[var(--header-shadow)]' : ''
        }`}
      >
        <Logo />

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
          {SITE_NAV.map((item) => {
            const active = isActive(item.href, 'match' in item ? item.match : undefined);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative rounded-lg px-3 py-2 text-sm font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-app-accent/40 ${
                  active ? 'text-app-text' : 'text-app-muted hover:text-app-text'
                }`}
              >
                {active ? (
                  <motion.span
                    layoutId="nav-pill"
                    className="absolute inset-0 rounded-lg border border-app-border bg-app-accent-soft"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                  />
                ) : null}
                <span className="relative">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ThemeToggle />
          {authed === null ? (
            <span className="hidden h-9 w-24 sm:block" />
          ) : authed ? (
            <>
              <Link
                href="/dashboard"
                className="hidden items-center gap-2 rounded-xl border border-app-border px-3 py-2 text-sm font-medium text-app-text transition-colors hover:bg-app-accent-soft sm:inline-flex"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden />
                Dashboard
              </Link>
              <button
                type="button"
                onClick={signOut}
                aria-label="Sign out"
                className="hidden h-9 w-9 items-center justify-center rounded-full border border-app-border text-app-muted transition-colors hover:border-app-accent/50 hover:text-app-accent sm:inline-flex"
              >
                <LogOut className="h-4 w-4" aria-hidden />
              </button>
            </>
          ) : (
            <>
              <Link
                href="/auth/signin"
                className="hidden items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-app-muted transition-colors hover:text-app-text sm:inline-flex"
              >
                <LogIn className="h-4 w-4" aria-hidden />
                Sign in
              </Link>
              <Link
                href="/auth/signup"
                className="btn-primary-glow hidden rounded-xl px-4 py-2 text-sm font-semibold text-white sm:inline-flex"
              >
                Get started
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-app-border lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </motion.div>

      <AnimatePresence>
        {open ? (
          <motion.nav
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className="glass-blur mx-auto mt-2 max-w-6xl rounded-2xl p-2 lg:hidden"
            aria-label="Mobile"
          >
            {SITE_NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block rounded-xl px-4 py-3 text-sm font-medium ${
                  isActive(item.href, 'match' in item ? item.match : undefined)
                    ? 'bg-app-accent-soft text-app-text'
                    : 'text-app-muted'
                }`}
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 border-t border-app-border pt-2">
              {authed ? (
                <button
                  type="button"
                  onClick={signOut}
                  className="flex w-full items-center gap-2 rounded-xl px-4 py-3 text-left text-sm font-medium text-app-accent"
                >
                  <LogOut className="h-4 w-4" /> Sign out
                </button>
              ) : (
                <Link href="/auth/signin" className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-app-accent">
                  <LogIn className="h-4 w-4" /> Sign in
                </Link>
              )}
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

/* ------------------------------------------------------------------ */
/* Modality switcher (Image / Video / Text) used on analysis pages     */
/* ------------------------------------------------------------------ */
const MODALITIES = [
  { href: '/upload/image', label: 'Image', icon: ImageIcon },
  { href: '/upload/video', label: 'Video', icon: Video },
  { href: '/upload/text', label: 'Text', icon: FileText },
] as const;

export function ModalityTabs() {
  const pathname = usePathname() || '';
  return (
    <div role="tablist" aria-label="Analysis type" className="glass mx-auto inline-flex rounded-2xl p-1">
      {MODALITIES.map(({ href, label, icon: Icon }) => {
        const active = pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            role="tab"
            aria-selected={active}
            className={`relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors sm:px-5 ${
              active ? 'text-white' : 'text-app-muted hover:text-app-text'
            }`}
          >
            {active ? (
              <motion.span
                layoutId="modality-pill"
                className="btn-primary-glow absolute inset-0 rounded-xl"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }}
              />
            ) : null}
            <Icon className="relative h-4 w-4" aria-hidden />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Footer                                                              */
/* ------------------------------------------------------------------ */
export function SiteFooter() {
  return (
    <footer className="relative mt-24 border-t border-app-border">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-app-accent/60 to-transparent" />
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-4 lg:px-8">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-app-muted">
            Multimodal deepfake investigation: a ViT image and video detector and a DeBERTa-v3 AI-text detector, with
            explainable heatmaps and saved history.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-app-border px-3 py-1 font-mono text-[11px] text-app-muted">
            <ScanSearch className="h-3.5 w-3.5 text-app-real" aria-hidden />
            Final Year Project
          </div>
        </div>
        <div>
          <h4 className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-app-muted">Analyze</h4>
          <ul className="space-y-2.5 text-sm text-app-muted">
            <li><Link href="/upload/image" className="footer-link-glow">Image detection</Link></li>
            <li><Link href="/upload/video" className="footer-link-glow">Video detection</Link></li>
            <li><Link href="/upload/text" className="footer-link-glow">AI-text detection</Link></li>
            <li><Link href="/dashboard" className="footer-link-glow">Dashboard</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-4 font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-app-muted">Explore</h4>
          <ul className="space-y-2.5 text-sm text-app-muted">
            <li><Link href="/knowledge" className="footer-link-glow">Knowledge base</Link></li>
            <li><Link href="/demo" className="footer-link-glow">Interactive demo</Link></li>
            <li><Link href="/archive" className="footer-link-glow">Archive</Link></li>
            <li><Link href="/forum" className="footer-link-glow">Forum</Link></li>
            <li><Link href="/privacy" className="footer-link-glow">Privacy</Link> · <Link href="/terms" className="footer-link-glow">Terms</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-app-border py-6 text-center font-mono text-[11px] tracking-wider text-app-muted">
        © {new Date().getFullYear()} DMI+ · Deepfake Media Intelligence
      </div>
    </footer>
  );
}
