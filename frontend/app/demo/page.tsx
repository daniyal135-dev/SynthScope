'use client';

import Image from 'next/image';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileText, Image as ImageIcon, Info, Play, RotateCcw, Video } from 'lucide-react';
import { AppBackground, SiteFooter, SiteHeader } from '@/app/components/AppChrome';
import { ScanOverlay } from '@/app/components/analyze/AnalyzerShell';
import { FilterChips, PageHeader } from '@/app/components/ui/kit';
import { ConfidenceRing, Reveal } from '@/app/components/ui/motion';

type Mode = 'image' | 'video' | 'text';
type Phase = 'idle' | 'scanning' | 'done';

const SCENES: Record<
  Mode,
  { stages: string[]; verdict: 'Synthetic' | 'Authentic'; confidence: number; summary: string; href: string }
> = {
  image: {
    stages: ['Preprocessing to 224 × 224', 'Splitting into 16 × 16 patches', 'Running Vision Transformer', 'Building attention heatmap'],
    verdict: 'Synthetic',
    confidence: 91,
    summary: 'Attention concentrates on the dissolving half of the face and the pixel-block edges, which pushed the score toward synthetic.',
    href: '/upload/image',
  },
  video: {
    stages: ['Extracting 1 frame / second', 'Scoring frames with ViT', 'Flagging suspicious frames', 'Aggregating frame verdicts'],
    verdict: 'Synthetic',
    confidence: 78,
    summary: '6 of 10 sampled frames were classified as synthetic (≥ 50%), so the clip is reported as synthetic. Frames 3, 4 and 7 scored highest.',
    href: '/upload/video',
  },
  text: {
    stages: ['Cleaning text', 'Tokenizing (DeBERTa-v3)', 'Running classifier', 'Scoring human vs AI'],
    verdict: 'Synthetic',
    confidence: 86,
    summary: 'Uniform sentence structure and generic, formal phrasing are typical of model-generated text. Short samples like this one are less reliable.',
    href: '/upload/text',
  },
};

const SAMPLE_TEXT =
  'The meteorological conditions exhibit optimal parameters for outdoor recreational activities. Atmospheric clarity and moderate wind velocity collectively suggest favorable circumstances for pedestrian locomotion within designated green spaces. Consequently, individuals are encouraged to engage in such activities.';

const FRAMES = ['/banner/edited.jpeg', '/banner/onepic.png', '/banner/edited.jpeg', '/banner/onepic.png', '/banner/edited.jpeg'];
const FRAME_SCORES = [0.31, 0.44, 0.83, 0.91, 0.62, 0.38, 0.88, 0.71, 0.66, 0.27];
const STAGE_MS = 850;

export default function Demo() {
  const [mode, setMode] = useState<Mode>('image');
  const [phase, setPhase] = useState<Phase>('idle');
  const [step, setStep] = useState(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const scene = SCENES[mode];

  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clear, []);

  const reset = () => {
    clear();
    setPhase('idle');
    setStep(0);
  };

  const run = () => {
    clear();
    setPhase('scanning');
    setStep(0);
    scene.stages.forEach((_, i) => {
      if (i > 0) timers.current.push(setTimeout(() => setStep(i), i * STAGE_MS));
    });
    timers.current.push(setTimeout(() => setPhase('done'), scene.stages.length * STAGE_MS + 200));
  };

  const switchMode = (m: Mode) => {
    reset();
    setMode(m);
  };

  const scanning = phase === 'scanning';
  const done = phase === 'done';
  const color = scene.verdict === 'Synthetic' ? 'var(--app-accent)' : 'var(--app-real)';

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 lg:px-8">
        <PageHeader
          eyebrow="Interactive demo"
          title="See the"
          accent="pipeline"
          subtitle="Watch how SynthScope processes each kind of media, step by step, on built-in samples. No account needed."
        />

        <div className="mb-8 flex justify-center">
          <FilterChips
            layoutId="demo-mode"
            value={mode}
            onChange={switchMode}
            options={[
              { id: 'image', label: 'Image', icon: ImageIcon },
              { id: 'video', label: 'Video', icon: Video },
              { id: 'text', label: 'Text', icon: FileText },
            ]}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          {/* stage */}
          <Reveal>
            <div className="glass viewfinder relative overflow-hidden rounded-3xl">
              <span className="vf tl" />
              <span className="vf tr" />
              <span className="vf bl" />
              <span className="vf br" />
              <AnimatePresence mode="wait">
                <motion.div
                  key={mode}
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  className="relative aspect-[4/3]"
                >
                  {mode === 'image' ? (
                    <div className="absolute inset-0">
                      <Image src="/banner/edited.jpeg" alt="Sample portrait" fill sizes="(min-width:1024px) 640px, 100vw" className="object-cover" />
                      <motion.div
                        className="absolute inset-0 bg-[radial-gradient(ellipse_30%_40%_at_60%_45%,rgba(255,59,92,0.75),rgba(255,140,60,0.35)_45%,transparent_75%)] mix-blend-screen"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: done ? 1 : 0 }}
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                  ) : mode === 'video' ? (
                    <div className="absolute inset-0 flex flex-col">
                      <div className="relative flex-1">
                        <Image src="/banner/onepic.png" alt="Sample video frame" fill sizes="(min-width:1024px) 640px, 100vw" className="object-cover" />
                      </div>
                      <div className="grid grid-cols-10 gap-1 bg-black/60 p-2">
                        {FRAME_SCORES.map((s, i) => {
                          const revealed = done || (scanning && step >= 1 && i < Math.ceil(((step + 1) / scene.stages.length) * 10));
                          const fake = s >= 0.5;
                          return (
                            <div key={i} className="relative aspect-video overflow-hidden rounded">
                              <Image src={FRAMES[i % FRAMES.length]} alt="" fill sizes="64px" className="object-cover" />
                              <motion.span
                                className="absolute inset-x-0 bottom-0"
                                style={{ background: fake ? 'var(--app-accent)' : 'var(--app-real)' }}
                                initial={{ height: 0 }}
                                animate={{ height: revealed ? `${s * 100}%` : 0, opacity: revealed ? 0.75 : 0 }}
                                transition={{ duration: 0.4 }}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="absolute inset-0 overflow-hidden p-7">
                      <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-app-muted">Sample text</div>
                      <p className="mt-4 text-[17px] leading-[1.9] text-app-text">
                        {SAMPLE_TEXT.split(' ').map((w, i) => (
                          <motion.span
                            key={i}
                            className="rounded px-0.5"
                            animate={{
                              backgroundColor:
                                done && /^(exhibit|optimal|parameters|collectively|favorable|locomotion|designated|Consequently,|engage)/.test(w)
                                  ? 'var(--app-accent-soft)'
                                  : 'rgba(0,0,0,0)',
                            }}
                            transition={{ delay: done ? i * 0.012 : 0 }}
                          >
                            {w}{' '}
                          </motion.span>
                        ))}
                      </p>
                    </div>
                  )}
                  <ScanOverlay active={scanning} stage={scene.stages[step]} step={step} total={scene.stages.length} />
                </motion.div>
              </AnimatePresence>
            </div>
          </Reveal>

          {/* control + result */}
          <div className="flex flex-col gap-6">
            <Reveal delay={0.05} className="glass rounded-3xl p-6">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-app-muted">Pipeline</div>
              <ol className="mt-4 space-y-2.5">
                {scene.stages.map((s, i) => {
                  const state = done || (scanning && i < step) ? 'done' : scanning && i === step ? 'active' : 'todo';
                  return (
                    <li key={s} className="flex items-center gap-3 text-sm">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border font-mono text-[11px] font-bold transition-colors duration-300 ${
                          state === 'done'
                            ? 'border-transparent bg-app-accent text-white'
                            : state === 'active'
                              ? 'animate-pulse border-app-accent text-app-accent'
                              : 'border-app-border text-app-muted'
                        }`}
                      >
                        {i + 1}
                      </span>
                      <span className={state === 'todo' ? 'text-app-muted' : 'text-app-text'}>{s}</span>
                    </li>
                  );
                })}
              </ol>
              <button
                type="button"
                onClick={done ? reset : run}
                disabled={scanning}
                className="btn-primary-glow mt-6 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-white disabled:cursor-wait"
              >
                {done ? <RotateCcw className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {scanning ? 'Scanning…' : done ? 'Reset' : 'Run sample scan'}
              </button>
            </Reveal>

            <AnimatePresence>
              {done ? (
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="glass rounded-3xl p-6"
                >
                  <div className="flex items-center gap-5">
                    <ConfidenceRing value={scene.confidence} color={color} size={120} stroke={9} />
                    <div>
                      <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-app-muted">Example verdict</div>
                      <div className="font-display text-3xl font-bold" style={{ color }}>
                        {scene.verdict}
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-app-muted">{scene.summary}</p>
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-app-border bg-app-bg-mid/50 p-3 text-xs text-app-muted">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Illustrative output for this sample, not a live model result. Run your own file for a real analysis.
                  </div>
                  <Link href={scene.href} className="btn-primary-glow mt-5 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                    Run it for real <ArrowRight className="h-4 w-4" />
                  </Link>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </main>
      <SiteFooter />
    </AppBackground>
  );
}
