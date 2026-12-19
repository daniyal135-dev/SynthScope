'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, FileCheck2, RefreshCw, UploadCloud, type LucideIcon } from 'lucide-react';
import { TiltCard } from '../ui/motion';
import { ErrorNote, InfoPanel, ScanOverlay, useStages } from './AnalyzerShell';

export type MediaKind = 'image' | 'video';

export type MediaAnalyzerConfig = {
  kind: MediaKind;
  icon: LucideIcon;
  /** e.g. ".jpg,.jpeg,.png" */
  accept: string;
  /** lower-case extensions incl. dot, must match the backend allow-list */
  extensions: string[];
  maxMB: number;
  model: string;
  infoRows: { k: string; v: string }[];
  stages: string[];
  analyze: (file: File) => Promise<{ result?: { id?: string | number } }>;
};

function extOf(name: string) {
  const i = name.lastIndexOf('.');
  return i >= 0 ? name.slice(i).toLowerCase() : '';
}

export default function MediaAnalyzer({ config }: { config: MediaAnalyzerConfig }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stage = useStages(busy, config.stages);

  // object URL for local preview; revoked on change/unmount
  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f: File) => {
    const ext = extOf(f.name);
    if (!config.extensions.includes(ext)) {
      setError(`Unsupported file type "${ext || f.type || 'unknown'}". Allowed: ${config.extensions.join(', ')}`);
      return;
    }
    if (f.size > config.maxMB * 1024 * 1024) {
      setError(`File is too large (${(f.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${config.maxMB} MB.`);
      return;
    }
    setError(null);
    setFile(f);
  };

  const run = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await config.analyze(file);
      const id = res?.result?.id;
      if (id === undefined || id === null) throw new Error('The server did not return a result id.');
      router.push(`/results/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed. Please make sure you are signed in and try again.');
      setBusy(false);
    }
  };

  const Icon = config.icon;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
      {/* viewer / dropzone */}
      <TiltCard max={5} glare={!file} className="rounded-3xl">
        <div
          className={`viewfinder glass relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-3xl transition-colors duration-300 ${
            drag ? 'border-app-accent bg-app-accent-soft' : ''
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            if (!busy) setDrag(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setDrag(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            if (!busy && e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]);
          }}
        >
          <span className="vf tl" />
          <span className="vf tr" />
          <span className="vf bl" />
          <span className="vf br" />

          <AnimatePresence mode="wait">
            {preview && file ? (
              <motion.div
                key="preview"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                className="absolute inset-0"
              >
                {config.kind === 'image' ? (
                  // eslint-disable-next-line @next/next/no-img-element -- local blob preview
                  <img src={preview} alt={`Preview of ${file.name}`} className="h-full w-full object-contain p-6" />
                ) : (
                  <video src={preview} className="h-full w-full object-contain p-6" controls={!busy} muted playsInline />
                )}
                <ScanOverlay active={busy} stage={stage.label} step={stage.index} total={config.stages.length} />
              </motion.div>
            ) : (
              <motion.button
                key="empty"
                type="button"
                onClick={() => inputRef.current?.click()}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex h-full w-full flex-col items-center justify-center gap-5 p-8 text-center outline-none focus-visible:ring-2 focus-visible:ring-app-accent/50"
              >
                <motion.span
                  animate={drag ? { scale: 1.15, rotate: -6 } : { scale: 1, rotate: 0 }}
                  className="relative flex h-24 w-24 items-center justify-center"
                  style={{ transform: 'translateZ(60px)' }}
                >
                  <span className="absolute inset-0 animate-spin-slow rounded-[1.75rem] border border-dashed border-app-accent/50" />
                  <span className="absolute inset-3 rounded-2xl bg-app-accent-soft" />
                  <UploadCloud className="relative h-10 w-10 text-app-accent" strokeWidth={1.6} aria-hidden />
                </motion.span>
                <span>
                  <span className="font-display block text-2xl font-bold text-app-text">
                    {drag ? 'Release to drop' : `Drop your ${config.kind} here`}
                  </span>
                  <span className="mt-2 block text-sm text-app-muted">
                    or <span className="font-semibold text-app-accent underline-offset-4 hover:underline">browse files</span> ·{' '}
                    {config.extensions.map((e) => e.slice(1).toUpperCase()).join(', ')} · max {config.maxMB} MB
                  </span>
                </span>
              </motion.button>
            )}
          </AnimatePresence>

          <input
            ref={inputRef}
            type="file"
            accept={config.accept}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) pick(f);
              e.target.value = '';
            }}
          />
        </div>
      </TiltCard>

      {/* side panel */}
      <div className="flex flex-col gap-6">
        <InfoPanel model={config.model} rows={config.infoRows} />

        <div className="glass rounded-3xl p-6">
          <AnimatePresence mode="wait" initial={false}>
            {file ? (
              <motion.div key="file" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-app-real-soft text-app-real">
                    <FileCheck2 className="h-5 w-5" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-app-text" title={file.name}>
                      {file.name}
                    </div>
                    <div className="font-mono text-xs text-app-muted">{(file.size / 1024 / 1024).toFixed(2)} MB</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={run}
                  disabled={busy}
                  className="btn-primary-glow mt-5 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-[15px] font-semibold text-white disabled:cursor-wait disabled:bg-app-muted/40"
                >
                  {busy ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                      Analyzing…
                    </>
                  ) : (
                    <>
                      <Icon className="h-4 w-4" aria-hidden />
                      Analyze {config.kind}
                      <ArrowRight className="h-4 w-4" aria-hidden />
                    </>
                  )}
                </button>
                {!busy ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setError(null);
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm text-app-muted transition-colors hover:text-app-text"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                    Choose a different file
                  </button>
                ) : (
                  <p className="mt-3 text-center font-mono text-[11px] text-app-muted">
                    {config.kind === 'video' ? 'Video analysis can take 1–2 minutes.' : 'This usually takes a few seconds.'}
                  </p>
                )}
              </motion.div>
            ) : (
              <motion.div key="nofile" initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}>
                <div className="font-display text-lg font-bold text-app-text">No file selected</div>
                <p className="mt-1.5 text-sm text-app-muted">
                  Drag a file onto the viewer or click it to browse. You must be signed in to run an analysis.
                </p>
              </motion.div>
            )}
          </AnimatePresence>
          <ErrorNote message={error} />
        </div>
      </div>
    </div>
  );
}
