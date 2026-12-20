'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { AppBackground, Logo } from '../AppChrome';
import ThemeToggle from '../ThemeToggle';
import { ForensicOrb } from '../three';

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <AppBackground>
      <div className="mx-auto grid min-h-screen max-w-6xl items-stretch gap-6 p-4 sm:p-6 lg:grid-cols-2">
        {/* visual panel: 3D orb, follows the light/dark theme */}
        <motion.aside
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="glass relative hidden overflow-hidden rounded-[2rem] text-app-text lg:flex lg:flex-col"
        >
          <div className="grid-floor is-moving opacity-80" aria-hidden />
          <div className="glow-spot absolute left-1/2 top-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 [--spot:var(--glow-a)]" aria-hidden />
          <div className="relative z-10 p-8">
            <Logo />
          </div>
          <ForensicOrb className="relative min-h-[360px] flex-1" density={0.6} />
          <div className="relative z-10 p-8">
            <p className="font-display text-2xl font-bold leading-snug">
              Every pixel tells a story.
              <br />
              <span className="text-gradient">We read between them.</span>
            </p>
            <p className="mt-3 max-w-sm text-sm text-app-muted">
              Image, video and AI-text detection with explainable results, all in one workspace.
            </p>
          </div>
        </motion.aside>

        {/* form panel */}
        <div className="flex flex-col">
          <div className="flex items-center justify-between py-2 lg:justify-end">
            <span className="lg:hidden">
              <Logo />
            </span>
            <ThemeToggle />
          </div>
          <div className="flex flex-1 items-center justify-center py-10">
            <motion.div
              initial={{ opacity: 0, y: 24, rotateX: 12 }}
              animate={{ opacity: 1, y: 0, rotateX: 0 }}
              transition={{ duration: 0.8, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
              style={{ transformPerspective: 1000 }}
              className="beam-frame w-full max-w-md rounded-[1.75rem] shadow-[var(--card-shadow)]"
            >
              <span className="beam-spin" aria-hidden />
              <div className="beam-body rounded-[calc(1.75rem-1px)] p-8 sm:p-10">
                <h1 className="font-display text-3xl font-bold text-app-text">{title}</h1>
                <p className="mt-2 text-sm text-app-muted">{subtitle}</p>
                <div className="mt-8">{children}</div>
              </div>
            </motion.div>
          </div>
          <div className="pb-4 text-center text-sm text-app-muted">{footer}</div>
        </div>
      </div>
    </AppBackground>
  );
}
