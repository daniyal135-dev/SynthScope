'use client';

import Link from 'next/link';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';
import { ArrowRight, ChevronDown, FileText, Image as ImageIcon, PlayCircle, Video } from 'lucide-react';
import { ForensicOrb } from '../three';
import { Eyebrow } from '../ui/motion';

const EASE = [0.22, 1, 0.36, 1] as const;

const line = {
  hidden: { opacity: 0, y: 40, rotateX: -50 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    rotateX: 0,
    transition: { duration: 0.9, delay: 0.15 + i * 0.12, ease: EASE },
  }),
};

function HudTag({
  className,
  tone,
  title,
  detail,
  delay,
}: {
  className: string;
  tone: 'real' | 'fake' | 'neutral';
  title: string;
  detail: string;
  delay: number;
}) {
  const color = tone === 'real' ? 'text-app-real' : tone === 'fake' ? 'text-app-accent' : 'text-app-muted';
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.85, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ delay, duration: 0.7, ease: EASE }}
      className={`absolute hidden md:block ${className}`}
    >
      <div className="glass animate-float rounded-xl px-3 py-2" style={{ animationDelay: `${delay}s` }}>
        <div className={`flex items-center gap-2 font-mono text-[10.5px] font-bold uppercase tracking-[0.18em] ${color}`}>
          <span className="status-dot !h-1.5 !w-1.5" />
          {title}
        </div>
        <div className="mt-0.5 font-mono text-[10.5px] text-app-muted">{detail}</div>
      </div>
    </motion.div>
  );
}

export default function Hero() {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const orbY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : 140]);
  const orbScale = useTransform(scrollYProgress, [0, 1], [1, reduce ? 1 : 0.85]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, reduce ? 0 : -60]);
  const fade = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  return (
    <section
      ref={ref}
      className="relative -mt-[68px] overflow-hidden bg-app-bg pt-[68px] text-app-text"
    >
      {/* stage background */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <div className="grid-floor is-moving opacity-80" />
        <div className="glow-spot absolute left-[62%] top-[45%] h-[52rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 [--spot:var(--glow-a)]" />
        <div className="glow-spot absolute right-[2%] top-[8%] h-[30rem] w-[30rem] [--spot:var(--glow-b)]" />
        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-app-bg" />
      </div>

      <div className="relative mx-auto grid min-h-[calc(100svh-68px)] max-w-6xl items-center gap-6 px-5 pb-16 pt-10 lg:grid-cols-[1.05fr_1fr] lg:px-8">
        {/* copy */}
        <motion.div style={{ y: textY, opacity: fade }} className="relative z-10 text-center lg:text-left">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
            <Eyebrow>Multimodal deepfake forensics</Eyebrow>
          </motion.div>

          <h1 className="font-display mt-6 text-[2.6rem] font-bold leading-[1.02] sm:text-6xl lg:text-[4.4rem]" style={{ perspective: 800 }}>
            <motion.span custom={0} variants={line} initial="hidden" animate="show" className="block origin-bottom">
              Is it <span className="text-app-real">real</span>
            </motion.span>
            <motion.span custom={1} variants={line} initial="hidden" animate="show" className="block origin-bottom">
              or{' '}
              <span className="glitch text-gradient-anim" data-text="synthetic?">
                synthetic?
              </span>
            </motion.span>
          </h1>

          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.55, duration: 0.7, ease: EASE }}
            className="mx-auto mt-6 max-w-xl text-[16.5px] leading-relaxed text-app-muted lg:mx-0"
          >
            SynthScope inspects <strong className="font-semibold text-app-text">images</strong>,{' '}
            <strong className="font-semibold text-app-text">video</strong> and{' '}
            <strong className="font-semibold text-app-text">text</strong> with a Vision Transformer and DeBERTa-v3,
            then shows you <em className="not-italic text-app-text">why</em>: a confidence score, an attention heatmap,
            and a plain-language explanation saved to your history.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.7, duration: 0.7, ease: EASE }}
            className="mt-9 flex flex-wrap items-center justify-center gap-3 lg:justify-start"
          >
            <Link
              href="/upload/image"
              className="btn-primary-glow group inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-semibold text-white"
            >
              Start an analysis
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
            </Link>
            <a
              href="#how"
              className="btn-outline-glow inline-flex items-center gap-2 rounded-xl border border-app-border-strong bg-app-surface/70 px-6 py-3.5 text-[15px] font-semibold text-app-text"
            >
              <PlayCircle className="h-4 w-4 text-app-real" aria-hidden />
              How it works
            </a>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.9, duration: 0.8 }}
            className="mt-10 flex flex-wrap items-center justify-center gap-2 lg:justify-start"
          >
            {[
              { href: '/upload/image', label: 'Image', icon: ImageIcon },
              { href: '/upload/video', label: 'Video', icon: Video },
              { href: '/upload/text', label: 'Text', icon: FileText },
            ].map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="group inline-flex items-center gap-2 rounded-full border border-app-border bg-app-surface/60 px-3.5 py-1.5 font-mono text-xs text-app-muted transition-all hover:border-app-accent/50 hover:text-app-text"
              >
                <Icon className="h-3.5 w-3.5 transition-colors group-hover:text-app-accent" aria-hidden />
                {label}
              </Link>
            ))}
          </motion.div>
        </motion.div>

        {/* 3D orb */}
        <motion.div
          style={{ y: orbY, scale: orbScale }}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.2, ease: EASE }}
          className="absolute inset-0 -z-0 opacity-30 lg:relative lg:inset-auto lg:-mr-10 lg:h-[680px] lg:opacity-100"
        >
          <ForensicOrb className="h-full w-full" />
          <HudTag className="left-[2%] top-[22%]" tone="real" title="Authentic" detail="structure intact" delay={1.1} />
          <HudTag className="right-[2%] top-[76%]" tone="fake" title="Synthetic" detail="pixel artifacts · 0.97" delay={1.3} />
          <HudTag className="bottom-[8%] left-[18%]" tone="neutral" title="ViT-B/16" detail="scan 224 × 224" delay={1.5} />
        </motion.div>
      </div>

      <motion.a
        href="#detectors"
        style={{ opacity: fade }}
        className="absolute bottom-6 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-1 font-mono text-[10px] uppercase tracking-[0.3em] text-app-muted sm:flex"
        aria-label="Scroll to detectors"
      >
        scroll
        <ChevronDown className="h-4 w-4 animate-bounce" aria-hidden />
      </motion.a>
    </section>
  );
}
