'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, Cpu } from 'lucide-react';
import { AppBackground, ModalityTabs, SiteFooter, SiteHeader } from '../AppChrome';
import { Reveal } from '../ui/motion';

/** Page frame shared by the three analysis pages. */
export function AnalyzerShell({
  title,
  accentWord,
  subtitle,
  children,
}: {
  title: string;
  accentWord: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 lg:px-8">
        <Reveal className="mb-10 flex flex-col items-center text-center">
          <ModalityTabs />
          <h1 className="font-display mt-8 text-4xl font-bold text-app-text sm:text-6xl">
            {title} <span className="text-gradient">{accentWord}</span>
          </h1>
          <p className="mt-4 max-w-xl text-[15.5px] text-app-muted">{subtitle}</p>
        </Reveal>
        {children}
      </main>
      <SiteFooter />
    </AppBackground>
  );
}

/** Cycles through pipeline stage labels while a request is in flight. */
export function useStages(active: boolean, stages: string[], intervalMs = 2600) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) {
      setI(0);
      return;
    }
    const id = setInterval(() => setI((v) => Math.min(v + 1, stages.length - 1)), intervalMs);
    return () => clearInterval(id);
  }, [active, stages.length, intervalMs]);
  return { index: i, label: stages[i] };
}

/** Scanning overlay drawn on top of a preview while analysis runs. */
export function ScanOverlay({ active, stage, step, total }: { active: boolean; stage: string; step: number; total: number }) {
  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key="scan"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 z-20 overflow-hidden rounded-[inherit]"
        >
          <div className="absolute inset-0 bg-black/35" />
          <div className="grid-flat absolute inset-0 opacity-80 [mask-image:none]" />
          <div className="scan-trail" />
          <div className="scan-beam" />
          <div className="absolute inset-x-0 bottom-0 p-4">
            <div className="glass rounded-xl px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <AnimatePresence mode="wait">
                  <motion.span
                    key={stage}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="flex items-center gap-2 font-mono text-xs text-app-text"
                  >
                    <Cpu className="h-3.5 w-3.5 animate-spin text-app-accent [animation-duration:2.5s]" aria-hidden />
                    {stage}
                  </motion.span>
                </AnimatePresence>
                <span className="font-mono text-[11px] text-app-muted">
                  {step + 1}/{total}
                </span>
              </div>
              <div className="mt-2.5 flex gap-1">
                {Array.from({ length: total }).map((_, k) => (
                  <span
                    key={k}
                    className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                      k < step ? 'bg-app-accent' : k === step ? 'animate-pulse bg-app-accent/70' : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

export function ErrorNote({ message }: { message: string | null }) {
  return (
    <AnimatePresence>
      {message ? (
        <motion.div
          role="alert"
          initial={{ opacity: 0, y: -6, height: 0 }}
          animate={{ opacity: 1, y: 0, height: 'auto' }}
          exit={{ opacity: 0, y: -6, height: 0 }}
          className="overflow-hidden"
        >
          <div className="mt-5 flex gap-3 rounded-xl border border-app-accent/40 bg-app-accent-soft p-4 text-sm text-app-text">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-app-accent" aria-hidden />
            <span>{message}</span>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Side panel listing model info and requirements. */
export function InfoPanel({
  model,
  rows,
  children,
}: {
  model: string;
  rows: { k: string; v: string }[];
  children?: ReactNode;
}) {
  return (
    <div className="glass rounded-3xl p-6">
      <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-app-real">
        <span className="status-dot !h-1.5 !w-1.5" />
        Detector
      </div>
      <div className="font-display mt-2 text-xl font-bold text-app-text">{model}</div>
      <dl className="mt-5 divide-y divide-app-border border-y border-app-border">
        {rows.map((r) => (
          <div key={r.k} className="flex items-center justify-between gap-4 py-2.5 text-sm">
            <dt className="text-app-muted">{r.k}</dt>
            <dd className="text-right font-medium text-app-text">{r.v}</dd>
          </div>
        ))}
      </dl>
      {children}
    </div>
  );
}
