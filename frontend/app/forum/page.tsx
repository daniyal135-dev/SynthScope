'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { Eye, Lock, MessageSquare, MessagesSquare, Pin, Plus } from 'lucide-react';
import { FORUM_CATEGORIES, categoryMeta } from './categories';
import { createThread, listThreads, type ForumCategory, type ForumThread, type Paginated } from '@/lib/api';
import { AppBackground, SiteFooter, SiteHeader, useIsAuthed } from '@/app/components/AppChrome';
import { ErrorNote } from '@/app/components/analyze/AnalyzerShell';
import { Avatar, EmptyState, FilterChips, Modal, PageHeader, SearchBox, Skeleton, timeAgo } from '@/app/components/ui/kit';
import { Reveal } from '@/app/components/ui/motion';

type Sort = 'active' | 'new' | 'popular';

function ThreadCard({ t }: { t: ForumThread }) {
  const cat = categoryMeta(t.category);
  return (
    <Link
      href={`/forum/${t.id}`}
      className="glass interactive-tile group flex gap-4 rounded-2xl p-5 outline-none focus-visible:ring-2 focus-visible:ring-app-accent/50"
    >
      <Avatar name={t.author} size={44} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          {t.is_pinned ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-app-accent-soft px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-app-accent">
              <Pin className="h-3 w-3" aria-hidden /> Pinned
            </span>
          ) : null}
          <span
            className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
            style={{ color: cat.color, borderColor: cat.color }}
          >
            <cat.icon className="h-3 w-3" aria-hidden /> {cat.label}
          </span>
          {t.is_locked ? <Lock className="h-3.5 w-3.5 text-app-muted" aria-label="Locked" /> : null}
        </div>
        <h3 className="font-display mt-2 truncate text-lg font-bold text-app-text transition-colors group-hover:text-app-accent">
          {t.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-app-muted">{t.content}</p>
        <div className="mt-3 font-mono text-[11px] text-app-muted">
          {t.author} · {timeAgo(t.created_at)}
          {t.last_activity && t.post_count > 0 ? ` · last reply ${timeAgo(t.last_activity)}` : ''}
        </div>
      </div>
      <div className="hidden shrink-0 flex-col items-end justify-center gap-2 text-sm sm:flex">
        <span className="flex items-center gap-1.5 font-semibold text-app-text">
          <MessageSquare className="h-4 w-4 text-app-accent" aria-hidden /> {t.post_count}
        </span>
        <span className="flex items-center gap-1.5 text-app-muted">
          <Eye className="h-4 w-4" aria-hidden /> {t.view_count}
        </span>
      </div>
    </Link>
  );
}

function NewThreadForm({ onDone }: { onDone: (t: ForumThread) => void }) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<ForumCategory>('general');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = title.trim().length >= 5 && content.trim().length >= 10;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await createThread({ title: title.trim(), content: content.trim(), category }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create thread.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="t-title" className="mb-2 block text-sm font-medium text-app-text">Title</label>
        <input id="t-title" className="field" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Is this viral video a deepfake?" />
      </div>
      <div>
        <span className="mb-2 block text-sm font-medium text-app-text">Category</span>
        <FilterChips
          layoutId="new-thread-cat"
          value={category}
          onChange={setCategory}
          options={FORUM_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.icon }))}
        />
      </div>
      <div>
        <label htmlFor="t-content" className="mb-2 block text-sm font-medium text-app-text">Details</label>
        <textarea
          id="t-content"
          className="field h-40 resize-none"
          maxLength={10000}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Describe what you are seeing, what you already tried, and links to results if any."
        />
        <div className="mt-1 text-right font-mono text-[11px] text-app-muted">{content.length.toLocaleString()} / 10,000</div>
      </div>
      <ErrorNote message={error} />
      <button
        type="submit"
        disabled={!valid || busy}
        className="btn-primary-glow flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-white disabled:cursor-not-allowed"
      >
        {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Plus className="h-4 w-4" />}
        Post thread
      </button>
    </form>
  );
}

export default function Forum() {
  const router = useRouter();
  const authed = useIsAuthed();
  const [category, setCategory] = useState<'all' | ForumCategory>('all');
  const [sort, setSort] = useState<Sort>('active');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<Paginated<ForumThread> | null>(null);
  const [threads, setThreads] = useState<ForumThread[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [composer, setComposer] = useState(false);

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listThreads({ category, search, sort, page: p });
        setData(res);
        setThreads((prev) => (p === 1 ? res.results : [...prev, ...res.results]));
        setPage(p);
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        setError(/failed to fetch/i.test(msg) ? 'Could not reach the SynthScope server. Make sure the backend is running.' : msg);
      } finally {
        setLoading(false);
      }
    },
    [category, search, sort]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const newThreadButton = authed ? (
    <button type="button" onClick={() => setComposer(true)} className="btn-primary-glow inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-white">
      <Plus className="h-4 w-4" /> New thread
    </button>
  ) : (
    <Link href="/auth/signin" className="btn-primary-glow inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold text-white">
      Sign in to post
    </Link>
  );

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 lg:px-8">
        <PageHeader
          eyebrow="Community"
          title="Forensics"
          accent="forum"
          subtitle="Ask about suspicious media, share findings and discuss detection methods with other investigators."
          actions={newThreadButton}
        />

        <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
          <div>
            <Reveal className="glass mb-5 flex flex-col gap-4 rounded-2xl p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <SearchBox placeholder="Search threads…" onSearch={setSearch} />
                <FilterChips
                  layoutId="forum-sort"
                  value={sort}
                  onChange={setSort}
                  options={[
                    { id: 'active', label: 'Active' },
                    { id: 'new', label: 'Newest' },
                    { id: 'popular', label: 'Most viewed' },
                  ]}
                />
              </div>
              <FilterChips
                layoutId="forum-cat"
                value={category}
                onChange={setCategory}
                options={[{ id: 'all' as const, label: 'All', icon: MessagesSquare }, ...FORUM_CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.icon }))]}
              />
            </Reveal>

            {error ? <ErrorNote message={error} /> : null}

            {loading && page === 1 && threads.length === 0 ? (
              <div className="space-y-3">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-32" />
                ))}
              </div>
            ) : !error && threads.length === 0 ? (
              <EmptyState
                icon={MessagesSquare}
                title={search || category !== 'all' ? 'No threads match' : 'No threads yet'}
                body={search || category !== 'all' ? 'Try another search or category.' : 'Start the first discussion: ask about a suspicious image, video or text.'}
                action={!search && category === 'all' ? newThreadButton : undefined}
              />
            ) : (
              <motion.div layout className="space-y-3">
                <AnimatePresence initial={false}>
                  {threads.map((t, i) => (
                    <motion.div
                      key={t.id}
                      layout
                      initial={{ opacity: 0, y: 16 }}
                      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                      exit={{ opacity: 0, scale: 0.97 }}
                    >
                      <ThreadCard t={t} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}

            {data?.next ? (
              <div className="mt-6 flex justify-center">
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
          </div>

          <aside className="space-y-5">
            <Reveal delay={0.05} className="glass rounded-2xl p-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-app-muted">Threads</div>
              <div className="font-display mt-1 text-4xl font-bold text-app-text">{data ? data.count : '…'}</div>
              <div className="text-xs text-app-muted">{category === 'all' && !search ? 'in the forum' : 'matching your filters'}</div>
            </Reveal>
            <Reveal delay={0.1} className="glass rounded-2xl p-5">
              <h3 className="font-display font-bold text-app-text">Posting guidelines</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-app-muted">
                {[
                  'Link your SynthScope result when asking about a verdict.',
                  'Describe where the media came from.',
                  'No harassment, and never share non-consensual content.',
                  'A model score is evidence, not proof.',
                ].map((g) => (
                  <li key={g} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-app-accent" />
                    {g}
                  </li>
                ))}
              </ul>
            </Reveal>
          </aside>
        </div>
      </main>
      <SiteFooter />

      <Modal open={composer} onClose={() => setComposer(false)} title="Start a thread">
        <NewThreadForm onDone={(t) => router.push(`/forum/${t.id}`)} />
      </Modal>
    </AppBackground>
  );
}
