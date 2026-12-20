'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import {
  Archive as ArchiveIcon,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  LayoutGrid,
  ShieldAlert,
  ShieldCheck,
  User,
  Video,
} from 'lucide-react';
import { listArchive, listMyArchive, mediaFileUrl, type ArchiveEntry, type Paginated } from '@/lib/api';
import { AppBackground, SiteFooter, SiteHeader, useIsAuthed } from '@/app/components/AppChrome';
import { ErrorNote } from '@/app/components/analyze/AnalyzerShell';
import { EmptyState, FilterChips, Modal, PageHeader, SearchBox, Skeleton, timeAgo } from '@/app/components/ui/kit';
import { Reveal, TiltCard } from '@/app/components/ui/motion';
import { ARCHIVE_CATEGORIES, confidencePct, verdictMeta } from './meta';

const TYPE_ICON = { image: ImageIcon, video: Video, text: FileText } as const;

/** Visual preview: heatmap/image for images, quote for text, icon panel for video. */
function Preview({ e, tall = false }: { e: ArchiveEntry; tall?: boolean }) {
  const [broken, setBroken] = useState(false);
  const v = verdictMeta(e.verdict);
  const src = e.file_type === 'image' ? e.heatmap_path || e.file_path : null;
  const Icon = TYPE_ICON[(e.file_type ?? 'image') as keyof typeof TYPE_ICON] ?? ImageIcon;
  return (
    <div className={`viewfinder relative overflow-hidden rounded-2xl border border-app-border bg-app-bg-mid ${tall ? 'aspect-video' : 'aspect-[16/10]'}`}>
      {src && !broken ? (
        // eslint-disable-next-line @next/next/no-img-element -- dynamic backend media URL
        <img
          src={mediaFileUrl(src)}
          alt=""
          loading="lazy"
          onError={() => setBroken(true)}
          className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
        />
      ) : e.file_type === 'text' && e.text_excerpt ? (
        <div className="flex h-full items-center p-5">
          <p className="line-clamp-5 font-mono text-[12.5px] leading-relaxed text-app-muted">“{e.text_excerpt}”</p>
        </div>
      ) : (
        <div className="grid-flat flex h-full items-center justify-center [mask-image:none]">
          <Icon className="h-10 w-10" style={{ color: v.color }} aria-hidden />
        </div>
      )}
      <span className="vf tl" />
      <span className="vf br" />
      <span
        className="absolute left-3 top-3 rounded-md px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-wider text-white"
        style={{ background: v.color }}
      >
        {v.label}
      </span>
    </div>
  );
}

function ConfidenceBar({ value, color }: { value: number; color: string }) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-app-border">
        <motion.div
          className="h-full rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          whileInView={{ width: `${value}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
        />
      </div>
      <span className="w-10 text-right font-mono text-xs font-semibold text-app-text">{value}%</span>
    </div>
  );
}

function EntryCard({ e, onOpen }: { e: ArchiveEntry; onOpen: () => void }) {
  const v = verdictMeta(e.verdict);
  const cat = ARCHIVE_CATEGORIES.find((c) => c.id === e.category);
  return (
    <TiltCard max={6} className="h-full rounded-3xl">
      <button
        type="button"
        onClick={onOpen}
        className="glass group flex h-full w-full flex-col rounded-3xl p-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-app-accent/50"
      >
        <Preview e={e} />
        <div className="flex flex-1 flex-col px-1 pt-4" style={{ transform: 'translateZ(25px)' }}>
          <div className="flex items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider text-app-muted">
            {cat ? <cat.icon className="h-3 w-3" aria-hidden /> : null}
            {cat?.label ?? e.category} · {e.file_type ?? 'media'}
          </div>
          <h3 className="font-display mt-1.5 line-clamp-1 text-lg font-bold text-app-text">{e.title}</h3>
          <p className="mt-1 line-clamp-2 flex-1 text-sm text-app-muted">{e.description}</p>
          <div className="mt-4">
            <ConfidenceBar value={confidencePct(e.confidence)} color={v.color} />
          </div>
          <div className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-app-muted">
            <User className="h-3 w-3" /> {e.submitted_by} · {timeAgo(e.created_at)}
          </div>
        </div>
      </button>
    </TiltCard>
  );
}

type Tab = 'browse' | 'mine';

export default function Archive() {
  const authed = useIsAuthed();
  const [tab, setTab] = useState<Tab>('browse');
  const [category, setCategory] = useState<string>('all');
  const [verdict, setVerdict] = useState<string>('all');
  const [fileType, setFileType] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<Paginated<ArchiveEntry> | null>(null);
  const [entries, setEntries] = useState<ArchiveEntry[]>([]);
  const [mine, setMine] = useState<ArchiveEntry[] | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<ArchiveEntry | null>(null);

  // deep link: /archive?tab=mine (from the results page)
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'mine') setTab('mine');
  }, []);

  const friendly = (e: unknown) => {
    const msg = e instanceof Error ? e.message : '';
    return /failed to fetch/i.test(msg) ? 'Could not reach the SynthScope server. Make sure the backend is running.' : msg || 'Something went wrong.';
  };

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listArchive({ category, verdict, file_type: fileType, search, page: p });
        setData(res);
        setEntries((prev) => (p === 1 ? res.results : [...prev, ...res.results]));
        setPage(p);
      } catch (e) {
        setError(friendly(e));
      } finally {
        setLoading(false);
      }
    },
    [category, verdict, fileType, search]
  );

  useEffect(() => {
    if (tab === 'browse') load(1);
  }, [load, tab]);

  useEffect(() => {
    if (tab !== 'mine' || !authed) return;
    setMine(null);
    listMyArchive()
      .then(setMine)
      .catch((e) => {
        setError(friendly(e));
        setMine([]);
      });
  }, [tab, authed]);

  const filtersActive = category !== 'all' || verdict !== 'all' || fileType !== 'all' || !!search;

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 lg:px-8">
        <PageHeader
          eyebrow="Public archive"
          title="Deepfake"
          accent="archive"
          subtitle="A reviewed collection of analyses shared by the community. Every entry links a real SynthScope verdict to its context."
        />

        {authed ? (
          <div className="mb-6 flex justify-center">
            <FilterChips
              layoutId="archive-tab"
              value={tab}
              onChange={setTab}
              options={[
                { id: 'browse', label: 'Browse', icon: LayoutGrid },
                { id: 'mine', label: 'My submissions', icon: User },
              ]}
            />
          </div>
        ) : null}

        <AnimatePresence mode="wait">
          {tab === 'browse' ? (
            <motion.div key="browse" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              <Reveal className="glass mb-6 flex flex-col gap-4 rounded-2xl p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <SearchBox placeholder="Search the archive…" onSearch={setSearch} />
                  <div className="flex flex-wrap gap-3">
                    <FilterChips
                      layoutId="archive-verdict"
                      value={verdict}
                      onChange={setVerdict}
                      options={[
                        { id: 'all', label: 'Any verdict' },
                        { id: 'fake', label: 'Synthetic', icon: ShieldAlert },
                        { id: 'real', label: 'Authentic', icon: ShieldCheck },
                      ]}
                    />
                    <FilterChips
                      layoutId="archive-type"
                      value={fileType}
                      onChange={setFileType}
                      options={[
                        { id: 'all', label: 'All types' },
                        { id: 'image', label: 'Image', icon: ImageIcon },
                        { id: 'video', label: 'Video', icon: Video },
                        { id: 'text', label: 'Text', icon: FileText },
                      ]}
                    />
                  </div>
                </div>
                <FilterChips
                  layoutId="archive-cat"
                  value={category}
                  onChange={setCategory}
                  options={[{ id: 'all', label: 'All categories', icon: ArchiveIcon }, ...ARCHIVE_CATEGORIES]}
                />
              </Reveal>

              {error ? <ErrorNote message={error} /> : null}

              {loading && entries.length === 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <Skeleton key={i} className="h-80" />
                  ))}
                </div>
              ) : !error && entries.length === 0 ? (
                <EmptyState
                  icon={ArchiveIcon}
                  title={filtersActive ? 'Nothing matches these filters' : 'The archive is empty so far'}
                  body={
                    filtersActive
                      ? 'Try clearing a filter or searching for something else.'
                      : 'Run an analysis, then use “Submit to archive” on the result page. Entries appear here once a moderator approves them.'
                  }
                  action={
                    !filtersActive ? (
                      <Link href="/upload/image" className="btn-primary-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                        Run an analysis
                      </Link>
                    ) : undefined
                  }
                />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {entries.map((e, i) => (
                    <motion.div
                      key={e.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 9) * 0.05 } }}
                    >
                      <EntryCard e={e} onOpen={() => setOpen(e)} />
                    </motion.div>
                  ))}
                </div>
              )}

              {data?.next ? (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => load(page + 1)}
                    className="btn-outline-glow rounded-xl border border-app-border px-6 py-2.5 text-sm font-semibold text-app-text disabled:opacity-60"
                  >
                    {loading ? 'Loading…' : 'Load more'}
                  </button>
                </div>
              ) : null}
            </motion.div>
          ) : (
            <motion.div key="mine" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
              {error ? <ErrorNote message={error} /> : null}
              {mine === null ? (
                <div className="space-y-3">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-20" />
                  ))}
                </div>
              ) : mine.length === 0 ? (
                <EmptyState
                  icon={ArchiveIcon}
                  title="No submissions yet"
                  body="Open any of your analysis results and choose “Submit to archive” to share it."
                  action={
                    <Link href="/dashboard" className="btn-primary-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                      Go to my analyses
                    </Link>
                  }
                />
              ) : (
                <div className="glass divide-y divide-app-border rounded-3xl p-2">
                  {mine.map((e) => {
                    const v = verdictMeta(e.verdict);
                    return (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => setOpen(e)}
                        className="flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left transition-colors hover:bg-app-accent-soft"
                      >
                        <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: v.color }} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-app-text">{e.title}</div>
                          <div className="font-mono text-[11px] text-app-muted">
                            {v.label} · {confidencePct(e.confidence)}% · {new Date(e.created_at).toLocaleDateString()}
                          </div>
                        </div>
                        {e.approved ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-app-real-soft px-3 py-1 text-xs font-semibold text-app-real">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-app-border px-3 py-1 text-xs font-semibold text-app-muted">
                            <Clock className="h-3.5 w-3.5" /> Pending review
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
      <SiteFooter />

      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} wide>
        {open ? (
          <div className="space-y-5">
            <Preview e={open} tall />
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ['Verdict', verdictMeta(open.verdict).label],
                ['Confidence', `${confidencePct(open.confidence)}%`],
                ['Type', (open.file_type ?? '—').toUpperCase()],
              ].map(([k, val]) => (
                <div key={k} className="rounded-xl border border-app-border bg-app-bg-mid/50 px-4 py-3">
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.15em] text-app-muted">{k}</div>
                  <div className="mt-1 font-semibold text-app-text">{val}</div>
                </div>
              ))}
            </div>
            <p className="whitespace-pre-wrap leading-relaxed text-app-text/90">{open.description}</p>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-app-border pt-4 font-mono text-[11px] text-app-muted">
              <span>
                Submitted by {open.submitted_by} · {new Date(open.created_at).toLocaleString()}
              </span>
              <span>{open.approved ? 'Reviewed by a moderator' : 'Pending moderator review'}</span>
            </div>
          </div>
        ) : null}
      </Modal>
    </AppBackground>
  );
}
