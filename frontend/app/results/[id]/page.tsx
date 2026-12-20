'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { use, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  FileText,
  Flame,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Link2,
  ListTree,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { getAnalysisResult, mediaFileUrl } from '@/lib/api';
import { AppBackground, SiteFooter, SiteHeader } from '@/app/components/AppChrome';
import { ConfidenceRing, Reveal, Stagger, StaggerItem, TiltCard } from '@/app/components/ui/motion';
import SubmitToArchive from '@/app/components/archive/SubmitToArchive';

interface ResultShape {
  id?: string;
  verdict?: string;
  confidence?: number;
  explanation?: string;
  metadata?: Record<string, unknown>;
  heatmap_path?: string;
  file_type?: string;
  created_at?: string;
}

interface ApiAnalysisResponse {
  result?: ResultShape;
}

function normalizePayload(raw: unknown): ResultShape | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const inner = o.result;
  if (inner && typeof inner === 'object') return inner as ResultShape;
  return o as ResultShape;
}

const VERDICT_STYLE = {
  FAKE: { color: 'var(--app-accent)', label: 'Synthetic', sub: 'Likely manipulated or AI-generated', icon: ShieldAlert },
  REAL: { color: 'var(--app-real)', label: 'Authentic', sub: 'No strong signs of manipulation', icon: ShieldCheck },
  UNCERTAIN: { color: 'var(--app-warn)', label: 'Uncertain', sub: 'Confidence too low for a firm call', icon: HelpCircle },
} as const;

const TYPE_META: Record<string, { href: string; label: string; icon: typeof ImageIcon }> = {
  image: { href: '/upload/image', label: 'Analyze another image', icon: ImageIcon },
  video: { href: '/upload/video', label: 'Analyze another video', icon: Video },
  text: { href: '/upload/text', label: 'Analyze more text', icon: FileText },
};

function prettyKey(k: string) {
  return k
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, (s) => s.toUpperCase());
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <AppBackground>
      <SiteHeader />
      {children}
    </AppBackground>
  );
}

export default function Results({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [result, setResult] = useState<ResultShape | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [heatmapLoadError, setHeatmapLoadError] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const fetchResult = async () => {
      try {
        const data = (await getAnalysisResult(resolvedParams.id)) as ApiAnalysisResponse | ResultShape;
        const normalized = 'result' in data && data.result ? data.result : normalizePayload(data);
        setResult(normalized);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Failed to load analysis results';
        setError(message);
      } finally {
        setLoading(false);
      }
    };

    fetchResult();
  }, [resolvedParams.id]);

  useEffect(() => {
    setHeatmapLoadError(false);
  }, [result?.id, result?.heatmap_path]);

  if (loading) {
    return (
      <Shell>
        <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
          <div className="relative h-28 w-28">
            <span className="absolute inset-0 rounded-full border border-app-border" />
            <span className="absolute inset-3 rounded-full border border-dashed border-app-accent/40 animate-spin-slow" />
            <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-app-accent [animation-duration:1.2s]" />
            <span className="absolute inset-[38%] rounded-full bg-app-accent shadow-[0_0_30px_6px_var(--app-accent-ring)]" />
          </div>
          <h2 className="font-display mt-8 text-2xl font-bold text-app-text">Loading result</h2>
          <p className="mt-1 font-mono text-xs text-app-muted">case #{resolvedParams.id}</p>
        </div>
      </Shell>
    );
  }

  if (error || !result) {
    return (
      <Shell>
        <div className="flex min-h-[70vh] items-center justify-center px-4">
          <Reveal className="glass max-w-md rounded-3xl p-10 text-center">
            <AlertTriangle className="mx-auto h-10 w-10 text-app-accent" aria-hidden />
            <h2 className="font-display mt-4 text-2xl font-bold text-app-text">Could not load this result</h2>
            <p className="mt-2 text-sm text-app-muted">{error || 'Analysis result not found.'}</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link href="/dashboard" className="btn-outline-glow rounded-xl border border-app-border px-5 py-2.5 text-sm font-semibold">
                Dashboard
              </Link>
              <Link href="/upload/image" className="btn-primary-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                New analysis
              </Link>
            </div>
          </Reveal>
        </div>
      </Shell>
    );
  }

  const resultData = result;
  const verdictKey = (resultData.verdict?.toUpperCase() || 'UNCERTAIN') as keyof typeof VERDICT_STYLE;
  const v = VERDICT_STYLE[verdictKey] ?? VERDICT_STYLE.UNCERTAIN;
  const rawConfidence = resultData.confidence ?? 0;
  const confidence = rawConfidence > 1 ? Math.round(rawConfidence) : Math.round(rawConfidence * 100);
  const explanation = resultData.explanation || 'No explanation available.';
  const metadata = resultData.metadata || {};
  const heatmapPath = resultData.heatmap_path;
  const fileType = (resultData.file_type || 'image').toLowerCase();
  const typeMeta = TYPE_META[fileType] ?? TYPE_META.image;
  const created = resultData.created_at ? new Date(resultData.created_at) : null;
  const VerdictIcon = v.icon;

  type Frame = { frame_number: number; timestamp_s?: number | null; confidence: number; heatmap_path?: string };
  const suspiciousFrames: Frame[] = Array.isArray(metadata.suspicious_frames) ? (metadata.suspicious_frames as Frame[]) : [];

  const primitives = Object.entries(metadata).filter(([, val]) => val === null || typeof val !== 'object');
  const HIDDEN = new Set(['suspicious_frames', 'timeline', 'text_content']);
  const complex = Object.entries(metadata).filter(([k, val]) => val !== null && typeof val === 'object' && !HIDDEN.has(k));

  const downloadReport = () => {
    const report = {
      generated_by: 'DMI+ Deepfake Media Intelligence',
      generated_at: new Date().toISOString(),
      analysis_id: resultData.id,
      file_type: fileType,
      verdict: resultData.verdict,
      confidence_percent: confidence,
      explanation,
      created_at: resultData.created_at,
      metadata,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dmi-report-${resultData.id ?? resolvedParams.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <Shell>
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 lg:px-8">
        <Reveal className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-app-muted transition-colors hover:text-app-text">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to dashboard
          </Link>
          <span className="font-mono text-xs text-app-muted">
            case #{resultData.id} · {fileType.toUpperCase()} · {created ? created.toLocaleString() : '—'}
          </span>
        </Reveal>

        {/* Verdict */}
        <Reveal>
          <div
            className="glass relative overflow-hidden rounded-[2rem] p-8 sm:p-10"
            style={{ boxShadow: `0 40px 120px -60px ${v.color}` }}
          >
            <div className="grid-flat pointer-events-none absolute inset-0 opacity-60" aria-hidden />
            <div
              className="glow-spot absolute -right-32 -top-32 h-[28rem] w-[28rem] opacity-40"
              style={{ ['--spot' as string]: v.color }}
              aria-hidden
            />
            <div className="relative grid items-center gap-10 md:grid-cols-[auto_1fr]">
              <div className="mx-auto">
                <ConfidenceRing value={confidence} color={v.color} size={200} />
              </div>
              <div className="text-center md:text-left">
                <motion.span
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: v.color, borderColor: v.color }}
                >
                  <VerdictIcon className="h-3.5 w-3.5" aria-hidden />
                  Verdict
                </motion.span>
                <motion.h1
                  initial={{ opacity: 0, scale: 0.9, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.8, delay: 0.15 }}
                  className="font-display mt-4 text-5xl font-bold sm:text-7xl dark:[text-shadow:0_0_36px_var(--vc)]"
                  style={{ color: v.color, ['--vc' as string]: v.color }}
                >
                  {verdictKey === 'FAKE' ? (
                    <span className="glitch" data-text={v.label}>
                      {v.label}
                    </span>
                  ) : (
                    v.label
                  )}
                </motion.h1>
                <p className="mt-3 text-lg text-app-muted">{v.sub}</p>
                <div className="mt-6 flex flex-wrap justify-center gap-2 md:justify-start">
                  <Link
                    href={typeMeta.href}
                    className="btn-primary-glow inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden />
                    {typeMeta.label}
                  </Link>
                  <button
                    type="button"
                    onClick={downloadReport}
                    className="btn-outline-glow inline-flex items-center gap-2 rounded-xl border border-app-border px-4 py-2.5 text-sm font-semibold text-app-text"
                  >
                    <Download className="h-4 w-4" aria-hidden /> Download report
                  </button>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="btn-outline-glow inline-flex items-center gap-2 rounded-xl border border-app-border px-4 py-2.5 text-sm font-semibold text-app-text"
                  >
                    <AnimatePresence mode="wait" initial={false}>
                      {copied ? (
                        <motion.span key="ok" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="flex">
                          <Check className="h-4 w-4 text-app-real" aria-hidden />
                        </motion.span>
                      ) : (
                        <motion.span key="link" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="flex">
                          <Link2 className="h-4 w-4" aria-hidden />
                        </motion.span>
                      )}
                    </AnimatePresence>
                    {copied ? 'Copied' : 'Copy link'}
                  </button>
                  <SubmitToArchive
                    analysisId={resultData.id ?? resolvedParams.id}
                    defaultTitle={`${v.label} ${fileType} · case #${resultData.id ?? resolvedParams.id}`}
                  />
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div className={`mt-6 grid items-start gap-6 ${heatmapPath ? 'lg:grid-cols-[1.2fr_1fr]' : ''}`}>
          {/* Heatmap */}
          {heatmapPath ? (
            <Reveal delay={0.05}>
              <TiltCard max={5} glare={false} className="rounded-3xl">
                <div className="glass h-full rounded-3xl p-6">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-app-accent" aria-hidden />
                    <h2 className="font-display text-lg font-bold text-app-text">Attention heatmap</h2>
                  </div>
                  <p className="mt-1.5 text-sm text-app-muted">
                    {verdictKey === 'REAL'
                      ? 'Authentic results use cool tones. Brighter areas are where the model looked most.'
                      : 'Warm regions pushed the model toward synthetic. It is a guide, not a pixel-perfect mask.'}
                  </p>
                  <div className="viewfinder group relative mt-5 overflow-hidden rounded-2xl border border-app-border bg-black/40">
                    <span className="vf tl" />
                    <span className="vf tr" />
                    <span className="vf bl" />
                    <span className="vf br" />
                    {heatmapLoadError ? (
                      <p className="p-8 text-sm text-app-text">
                        The heatmap image could not be loaded. Check that <code className="rounded bg-app-bg-mid px-1">BACKEND_API_BASE_URL</code> or{' '}
                        <code className="rounded bg-app-bg-mid px-1">NEXT_PUBLIC_API_URL</code> points to the backend API (ending in{' '}
                        <code className="rounded bg-app-bg-mid px-1">/api</code>) and that the backend serves <code>/media/</code>.
                      </p>
                    ) : (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element -- dynamic backend media URL */}
                        <img
                          src={mediaFileUrl(heatmapPath)}
                          alt={verdictKey === 'REAL' ? 'Heatmap overlay (authentic styling)' : 'Heatmap overlay'}
                          className="mx-auto h-auto max-h-[460px] w-full object-contain transition-transform duration-700 group-hover:scale-[1.03]"
                          onError={() => {
                            console.error('Heatmap image failed to load:', heatmapPath);
                            setHeatmapLoadError(true);
                          }}
                        />
                        <div className="pointer-events-none opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                          <div className="scan-beam" />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </TiltCard>
            </Reveal>
          ) : null}

          {/* Explanation + details */}
          <div className="flex flex-col gap-6">
            <Reveal delay={0.1}>
              <div className="glass rounded-3xl p-6">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-app-text">
                  <FileText className="h-4 w-4 text-app-real" aria-hidden /> Explanation
                </h2>
                <p className="mt-3 leading-relaxed text-app-muted">{explanation}</p>
              </div>
            </Reveal>

            {suspiciousFrames.length > 0 ? (
              <Reveal delay={0.12}>
                <div className="glass rounded-3xl p-6">
                  <h2 className="font-display flex items-center gap-2 text-lg font-bold text-app-text">
                    <Video className="h-4 w-4 text-app-accent" aria-hidden /> Most suspicious frames
                  </h2>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {suspiciousFrames.map((f) => (
                      <figure key={f.frame_number} className="overflow-hidden rounded-xl border border-app-border bg-black/30">
                        {f.heatmap_path ? (
                          // eslint-disable-next-line @next/next/no-img-element -- dynamic backend media URL
                          <img src={mediaFileUrl(f.heatmap_path)} alt={`Frame ${f.frame_number} heatmap`} loading="lazy" className="aspect-video w-full object-cover" />
                        ) : (
                          <div className="aspect-video" />
                        )}
                        <figcaption className="flex items-center justify-between px-2.5 py-1.5 font-mono text-[11px] text-app-muted">
                          <span>
                            #{f.frame_number}
                            {f.timestamp_s != null ? ` · ${f.timestamp_s}s` : ''}
                          </span>
                          <span className="font-semibold text-app-accent">{Math.round(f.confidence * 100)}%</span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                </div>
              </Reveal>
            ) : null}

            <Reveal delay={0.15}>
              <div className="glass rounded-3xl p-6">
                <h2 className="font-display flex items-center gap-2 text-lg font-bold text-app-text">
                  <ListTree className="h-4 w-4 text-app-accent" aria-hidden /> Details
                </h2>
                <Stagger className="mt-4 grid gap-3 sm:grid-cols-2" gap={0.04}>
                  {[
                    ['File type', fileType.toUpperCase()],
                    ['Confidence', `${confidence}%`],
                    ['Analyzed', created ? created.toLocaleDateString() : '—'],
                    ...primitives.map(([k, val]) => [prettyKey(k), String(val)]),
                  ].map(([k, val]) => (
                    <StaggerItem key={k}>
                      <div className="rounded-xl border border-app-border bg-app-bg-mid/50 px-4 py-3">
                        <div className="font-mono text-[10.5px] uppercase tracking-[0.15em] text-app-muted">{k}</div>
                        <div className="mt-1 break-words font-semibold text-app-text">{val}</div>
                      </div>
                    </StaggerItem>
                  ))}
                </Stagger>
                {complex.length > 0 ? (
                  <div className="mt-4 space-y-2">
                    {complex.map(([k, val]) => (
                      <details key={k} className="group rounded-xl border border-app-border bg-app-bg-mid/50 px-4 py-3">
                        <summary className="cursor-pointer list-none font-mono text-[11px] uppercase tracking-[0.15em] text-app-muted transition-colors hover:text-app-text">
                          <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
                          {prettyKey(k)}
                        </summary>
                        <pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-black/30 p-3 font-mono text-xs text-app-muted">
                          {JSON.stringify(val, null, 2)}
                        </pre>
                      </details>
                    ))}
                  </div>
                ) : null}
              </div>
            </Reveal>
          </div>
        </div>

        <Reveal className="mt-8 flex justify-center">
          <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-app-muted transition-colors hover:text-app-text">
            <LayoutDashboard className="h-4 w-4" aria-hidden /> View all analyses
          </Link>
        </Reveal>
      </main>
      <SiteFooter />
    </Shell>
  );
}
