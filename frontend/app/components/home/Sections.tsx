'use client';

import Image from 'next/image';
import Link from 'next/link';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { useCallback, useRef, useState } from 'react';
import {
  ArrowRight,
  BrainCircuit,
  Cpu,
  FileText,
  Flame,
  Image as ImageIcon,
  MoveHorizontal,
  ScanLine,
  ShieldCheck,
  Upload,
  Video,
} from 'lucide-react';
import { CountUp, Eyebrow, Reveal, Stagger, StaggerItem, TiltCard } from '../ui/motion';

/* ------------------------------------------------------------------ */
function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: React.ReactNode; sub?: string }) {
  return (
    <Reveal className="mx-auto mb-14 max-w-2xl text-center">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="font-display mt-5 text-3xl font-bold leading-tight text-app-text sm:text-[2.6rem]">{title}</h2>
      {sub ? <p className="mt-4 text-[15.5px] leading-relaxed text-app-muted">{sub}</p> : null}
    </Reveal>
  );
}

/* ------------------------------------------------------------------ */
/* Marquee                                                             */
/* ------------------------------------------------------------------ */
const MARQUEE = [
  'Vision Transformer',
  'DeBERTa-v3',
  'Attention rollout',
  'Gradient saliency',
  'Frame-by-frame video',
  'AI-text detection',
  'JWT-secured API',
  'Saved analysis history',
];

export function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className="relative border-y border-app-border bg-app-surface/60 py-4">
      <div
        className="flex overflow-hidden"
        style={{ maskImage: 'linear-gradient(90deg, transparent, black 10%, black 90%, transparent)' }}
      >
        <div className="animate-marquee flex shrink-0 items-center gap-10 pr-10">
          {items.map((t, i) => (
            <span key={i} className="flex items-center gap-10 whitespace-nowrap font-mono text-[12.5px] uppercase tracking-[0.2em] text-app-muted">
              {t}
              <span className="h-1.5 w-1.5 rotate-45 bg-app-accent" aria-hidden />
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Detectors                                                           */
/* ------------------------------------------------------------------ */
const DETECTORS = [
  {
    href: '/upload/image',
    icon: ImageIcon,
    title: 'Image detection',
    model: 'ViT-Base / 16',
    tone: 'var(--glow-a)',
    facts: ['Resized to 224 × 224 and normalized', 'Binary Real / Fake classification head', 'Attention rollout + gradient heatmap'],
  },
  {
    href: '/upload/video',
    icon: Video,
    title: 'Video detection',
    model: 'Frame-level ViT',
    tone: 'var(--glow-b)',
    facts: ['1 frame per second, up to 30 frames', 'Every frame scored by the image model', 'Suspicious frames flagged, verdict aggregated'],
  },
  {
    href: '/upload/text',
    icon: FileText,
    title: 'AI-text detection',
    model: 'DeBERTa-v3-base',
    tone: 'var(--glow-c)',
    facts: ['Human-written vs AI-generated', '10 – 10,000 characters accepted', 'First 512 tokens are scored'],
  },
];

export function Detectors() {
  return (
    <section id="detectors" className="relative scroll-mt-24 py-28">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <SectionHead
          eyebrow="Three detectors"
          title={
            <>
              One platform, <span className="text-gradient">every medium</span>
            </>
          }
          sub="Each modality runs through its own trained model on the backend. Pick what you need to verify."
        />
        <Stagger className="grid gap-6 md:grid-cols-3">
          {DETECTORS.map((d) => (
            <StaggerItem key={d.href}>
              <TiltCard className="glass group overflow-hidden rounded-3xl p-7">
                <div className="glow-spot absolute -right-20 -top-20 h-64 w-64" style={{ ['--spot' as string]: d.tone }} />
                <div style={{ transform: 'translateZ(50px)' }} className="relative">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-app-border bg-app-bg-mid text-app-accent shadow-[0_10px_30px_-12px_var(--app-accent-ring)] transition-transform duration-500 group-hover:rotate-[-8deg] group-hover:scale-110">
                    <d.icon className="h-6 w-6" strokeWidth={1.8} aria-hidden />
                  </span>
                </div>
                <div style={{ transform: 'translateZ(30px)' }} className="relative mt-6">
                  <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-app-real">{d.model}</span>
                  <h3 className="font-display mt-1.5 text-2xl font-bold text-app-text">{d.title}</h3>
                  <ul className="mt-5 space-y-2.5">
                    {d.facts.map((f) => (
                      <li key={f} className="flex gap-2.5 text-sm text-app-muted">
                        <ScanLine className="mt-0.5 h-4 w-4 shrink-0 text-app-accent" aria-hidden />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={d.href}
                    className="mt-7 inline-flex items-center gap-2 text-sm font-semibold text-app-accent outline-none"
                  >
                    Open detector
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1.5" aria-hidden />
                  </Link>
                </div>
              </TiltCard>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline: scroll-drawn beam through 4 steps                         */
/* ------------------------------------------------------------------ */
const STEPS = [
  { icon: Upload, title: 'Upload', body: 'File or text is validated and sent to the JWT-protected API.' },
  { icon: Cpu, title: 'Preprocess', body: 'Images resized and normalized, video split into frames, text tokenized.' },
  { icon: BrainCircuit, title: 'Inference', body: 'ViT or DeBERTa-v3 scores the input as authentic or synthetic.' },
  { icon: Flame, title: 'Explain', body: 'Confidence, heatmap and explanation are saved to your history.' },
];

export function Pipeline() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 80%', 'end 55%'] });
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30 });
  const width = useTransform(progress, [0, 1], ['0%', '100%']);

  return (
    <section id="how" className="relative scroll-mt-24 py-28">
      <div className="grid-flat pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative mx-auto max-w-6xl px-5 lg:px-8">
        <SectionHead
          eyebrow="Pipeline"
          title={
            <>
              From upload to <span className="text-gradient">verdict</span>
            </>
          }
          sub="Four stages, all running on the Django backend. Nothing is decided in the browser."
        />
        <div ref={ref} className="relative">
          {/* beam track */}
          <div className="absolute left-[12.5%] right-[12.5%] top-10 hidden h-px bg-app-border md:block" aria-hidden>
            <motion.div style={{ width }} className="relative h-full bg-gradient-to-r from-app-real via-app-accent to-app-accent">
              <span className="absolute -right-1 -top-[5px] h-[11px] w-[11px] rounded-full bg-white shadow-[0_0_18px_4px_var(--app-accent-ring)]" />
            </motion.div>
          </div>
          <Stagger className="grid gap-6 md:grid-cols-4" gap={0.15}>
            {STEPS.map((s, i) => (
              <StaggerItem key={s.title} className="text-center">
                <div className="relative mx-auto flex h-20 w-20 items-center justify-center">
                  <span className="absolute inset-0 rounded-2xl border border-app-border bg-app-surface shadow-[var(--card-shadow)] [transform:rotate(45deg)]" />
                  <s.icon className="relative h-7 w-7 text-app-accent" strokeWidth={1.7} aria-hidden />
                  <span className="absolute -right-2 -top-2 flex h-6 w-6 items-center justify-center rounded-full bg-app-accent font-mono text-[11px] font-bold text-white">
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-display mt-6 text-lg font-bold text-app-text">{s.title}</h3>
                <p className="mx-auto mt-2 max-w-[15rem] text-sm leading-relaxed text-app-muted">{s.body}</p>
              </StaggerItem>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Compare slider: original vs "forensic view"                         */
/* ------------------------------------------------------------------ */
export function CompareSlider() {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(50);
  const [dragging, setDragging] = useState(false);

  const setFromX = useCallback((clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setPos(Math.max(0, Math.min(100, ((clientX - r.left) / r.width) * 100)));
  }, []);

  return (
    <section className="relative py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:px-8">
        <Reveal>
          <Eyebrow>Explainability</Eyebrow>
          <h2 className="font-display mt-5 text-3xl font-bold leading-tight text-app-text sm:text-[2.6rem]">
            See <span className="text-gradient">what the model sees</span>
          </h2>
          <p className="mt-5 text-[15.5px] leading-relaxed text-app-muted">
            A verdict alone is not enough. For every image, SynthScope blends ViT attention rollout with gradient saliency
            into a heatmap. Warm regions pushed the model toward <span className="text-app-accent">synthetic</span>.
            Authentic results are drawn in cool <span className="text-app-real">cyan</span> tones.
          </p>
          <ul className="mt-7 space-y-3 text-sm text-app-muted">
            {['Confidence below 60% is reported as uncertain', 'Heatmaps are saved with every image result', 'Video results list the most suspicious frames'].map(
              (t) => (
                <li key={t} className="flex items-center gap-3">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-app-real" aria-hidden />
                  {t}
                </li>
              )
            )}
          </ul>
          <p className="mt-6 font-mono text-[11px] text-app-muted/80">Drag the handle. Illustration only: run an analysis for real model heatmaps.</p>
        </Reveal>

        <Reveal delay={0.1}>
          <TiltCard max={6} glare={false} className="rounded-3xl">
            <div
              ref={box}
              className="viewfinder relative aspect-[16/10] cursor-ew-resize touch-none select-none overflow-hidden rounded-3xl border border-app-border shadow-[0_40px_90px_-40px_rgba(0,0,0,0.8)]"
              onPointerDown={(e) => {
                setDragging(true);
                (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
                setFromX(e.clientX);
              }}
              onPointerMove={(e) => dragging && setFromX(e.clientX)}
              onPointerUp={() => setDragging(false)}
              onPointerCancel={() => setDragging(false)}
              role="slider"
              aria-label="Compare original and forensic view"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(pos)}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft') setPos((p) => Math.max(0, p - 5));
                if (e.key === 'ArrowRight') setPos((p) => Math.min(100, p + 5));
              }}
            >
              {/* forensic layer (full) */}
              <div className="absolute inset-0">
                <Image src="/banner/edited.jpeg" alt="" fill sizes="(min-width:1024px) 640px, 100vw" className="object-cover [filter:grayscale(1)_contrast(1.35)_brightness(0.75)]" />
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_32%_42%_at_62%_45%,rgba(255,59,92,0.75),rgba(255,140,60,0.35)_45%,transparent_75%)] mix-blend-screen" />
                <div className="grid-flat absolute inset-0 opacity-60 [mask-image:none]" />
                <div className="scan-trail" />
                <div className="scan-beam" />
              </div>
              {/* original layer (clipped) */}
              <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
                <Image src="/banner/edited.jpeg" alt="Sample portrait" fill sizes="(min-width:1024px) 640px, 100vw" className="object-cover" />
              </div>
              {/* labels */}
              <span className="glass absolute left-4 top-4 z-10 rounded-lg px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-app-text">
                Original
              </span>
              <span className="glass absolute right-4 top-4 z-10 rounded-lg px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-app-accent">
                Forensic view
              </span>
              {/* handle */}
              <div className="absolute inset-y-0 z-10 w-px bg-white/90 shadow-[0_0_20px_2px_rgba(255,255,255,0.6)]" style={{ left: `${pos}%` }}>
                <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/60 text-white">
                  <MoveHorizontal className="h-5 w-5" aria-hidden />
                </span>
              </div>
              <span className="vf tl" />
              <span className="vf tr" />
              <span className="vf bl" />
              <span className="vf br" />
            </div>
          </TiltCard>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Specs                                                               */
/* ------------------------------------------------------------------ */
const SPECS = [
  { to: 3, suffix: '', label: 'Modalities', sub: 'image · video · text' },
  { to: 224, suffix: 'px', label: 'ViT input', sub: '16 × 16 patches' },
  { to: 30, suffix: '', label: 'Frames per video', sub: 'sampled at 1 fps' },
  { to: 512, suffix: '', label: 'Text tokens', sub: 'DeBERTa-v3 context' },
];

export function Specs() {
  return (
    <section className="relative py-16">
      <div className="mx-auto max-w-6xl px-5 lg:px-8">
        <Stagger className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {SPECS.map((s) => (
            <StaggerItem key={s.label}>
              <div className="glass interactive-tile rounded-2xl px-6 py-7 text-center">
                <CountUp to={s.to} suffix={s.suffix} className="font-display text-4xl font-bold text-gradient" />
                <div className="mt-2 text-sm font-semibold text-app-text">{s.label}</div>
                <div className="mt-0.5 font-mono text-[11px] text-app-muted">{s.sub}</div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Call to action                                                      */
/* ------------------------------------------------------------------ */
export function CallToAction() {
  return (
    <section className="relative py-20">
      <div className="mx-auto max-w-5xl px-5 lg:px-8">
        <Reveal>
          <div className="beam-frame rounded-[2rem] shadow-[var(--card-shadow)]">
            <span className="beam-spin" aria-hidden />
            <div className="beam-body relative overflow-hidden rounded-[calc(2rem-1px)] px-8 py-16 text-center sm:px-14">
            <div className="grid-flat pointer-events-none absolute inset-0 opacity-70" aria-hidden />
            <div className="glow-spot absolute -left-24 -top-16 h-80 w-80 [--spot:var(--glow-a)]" aria-hidden />
            <div className="glow-spot absolute -bottom-16 -right-24 h-80 w-80 [--spot:var(--glow-b)]" aria-hidden />
            <div className="relative">
              <h2 className="font-display text-3xl font-bold text-app-text sm:text-5xl">
                Don&apos;t trust. <span className="text-gradient">Verify.</span>
              </h2>
              <p className="mx-auto mt-4 max-w-lg text-[15.5px] text-app-muted">
                Create a free account, upload your first file, and get a verdict with an explanation in seconds.
              </p>
              <div className="mt-9 flex flex-wrap justify-center gap-3">
                <Link href="/auth/signup" className="btn-primary-glow inline-flex items-center gap-2 rounded-xl px-7 py-3.5 font-semibold text-white">
                  Create account <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
                <Link
                  href="/upload/image"
                  className="btn-outline-glow inline-flex items-center gap-2 rounded-xl border border-app-border-strong px-7 py-3.5 font-semibold text-app-text"
                >
                  Try a detector
                </Link>
              </div>
            </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
