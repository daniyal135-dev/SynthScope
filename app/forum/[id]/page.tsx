'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { use, useEffect, useState } from 'react';
import { ArrowLeft, Eye, Lock, MessageSquare, Pin, Send, Trash2 } from 'lucide-react';
import { createPost, deletePost, deleteThread, getThread, listPosts, type ForumPost, type ForumThread } from '@/lib/api';
import { AppBackground, SiteFooter, SiteHeader, useIsAuthed } from '@/app/components/AppChrome';
import { ErrorNote } from '@/app/components/analyze/AnalyzerShell';
import { Avatar, Skeleton, timeAgo } from '@/app/components/ui/kit';
import { Reveal } from '@/app/components/ui/motion';
import { categoryMeta } from '../categories';

export default function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const authed = useIsAuthed();
  const [thread, setThread] = useState<ForumThread | null>(null);
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState('');
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [t, p] = await Promise.all([getThread(id), listPosts(id)]);
        if (!alive) return;
        setThread(t);
        setPosts(p);
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : 'Could not load this thread.');
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reply.trim().length < 2 || sending) return;
    setSending(true);
    setReplyError(null);
    try {
      const p = await createPost(id, reply.trim());
      setPosts((prev) => [...prev, p]);
      setReply('');
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Could not post reply.');
    } finally {
      setSending(false);
    }
  };

  const removeThread = async () => {
    if (!thread || !window.confirm('Delete this thread and all its replies?')) return;
    try {
      await deleteThread(thread.id);
      router.push('/forum');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete thread.');
    }
  };

  const removePost = async (pid: number) => {
    if (!window.confirm('Delete this reply?')) return;
    try {
      await deletePost(pid);
      setPosts((prev) => prev.filter((p) => p.id !== pid));
    } catch (err) {
      setReplyError(err instanceof Error ? err.message : 'Could not delete reply.');
    }
  };

  const cat = thread ? categoryMeta(thread.category) : null;

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-4xl px-5 pb-10 pt-10 lg:px-8">
        <Link href="/forum" className="mb-6 inline-flex items-center gap-2 text-sm text-app-muted transition-colors hover:text-app-text">
          <ArrowLeft className="h-4 w-4" /> All threads
        </Link>

        {loading ? (
          <div className="space-y-4">
            <Skeleton className="h-56" />
            <Skeleton className="h-24" />
            <Skeleton className="h-24" />
          </div>
        ) : error || !thread ? (
          <ErrorNote message={error || 'Thread not found.'} />
        ) : (
          <>
            <Reveal>
              <article className="glass relative overflow-hidden rounded-3xl p-6 sm:p-8">
                <div className="glow-spot absolute -right-24 -top-24 h-72 w-72 opacity-60" style={{ ['--spot' as string]: cat?.color }} aria-hidden />
                <div className="relative">
                  <div className="flex flex-wrap items-center gap-2">
                    {cat ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-wider"
                        style={{ color: cat.color, borderColor: cat.color }}
                      >
                        <cat.icon className="h-3 w-3" aria-hidden /> {cat.label}
                      </span>
                    ) : null}
                    {thread.is_pinned ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase text-app-accent">
                        <Pin className="h-3 w-3" /> Pinned
                      </span>
                    ) : null}
                    {thread.is_locked ? (
                      <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-bold uppercase text-app-muted">
                        <Lock className="h-3 w-3" /> Locked
                      </span>
                    ) : null}
                  </div>
                  <h1 className="font-display mt-4 text-3xl font-bold leading-tight text-app-text sm:text-4xl">{thread.title}</h1>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <Avatar name={thread.author} size={36} />
                    <div className="text-sm">
                      <div className="font-semibold text-app-text">{thread.author}</div>
                      <div className="font-mono text-[11px] text-app-muted">
                        {new Date(thread.created_at).toLocaleString()} · <Eye className="inline h-3 w-3" /> {thread.view_count}
                      </div>
                    </div>
                    {thread.is_mine ? (
                      <button
                        type="button"
                        onClick={removeThread}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-app-border px-3 py-1.5 text-xs text-app-muted transition-colors hover:border-app-accent/50 hover:text-app-accent"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-6 whitespace-pre-wrap break-words text-[15.5px] leading-relaxed text-app-text/90">{thread.content}</div>
                </div>
              </article>
            </Reveal>

            <h2 className="font-display mb-4 mt-10 flex items-center gap-2 text-xl font-bold text-app-text">
              <MessageSquare className="h-5 w-5 text-app-accent" /> {posts.length} {posts.length === 1 ? 'reply' : 'replies'}
            </h2>

            <div className="relative space-y-3 pl-5 before:absolute before:bottom-2 before:left-[7px] before:top-2 before:w-px before:bg-app-border">
              <AnimatePresence initial={false}>
                {posts.map((p, i) => (
                  <motion.div
                    key={p.id}
                    layout
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 10) * 0.04 } }}
                    exit={{ opacity: 0, x: 12 }}
                    className="relative"
                  >
                    <span className="absolute -left-[18px] top-6 h-2.5 w-2.5 rounded-full border-2 border-app-accent bg-app-bg" />
                    <div className="glass rounded-2xl p-5">
                      <div className="flex items-center gap-3">
                        <Avatar name={p.author} size={32} />
                        <div className="text-sm font-semibold text-app-text">{p.author}</div>
                        <div className="font-mono text-[11px] text-app-muted">{timeAgo(p.created_at)}</div>
                        {p.is_mine ? (
                          <button
                            type="button"
                            onClick={() => removePost(p.id)}
                            aria-label="Delete reply"
                            className="ml-auto text-app-muted transition-colors hover:text-app-accent"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                      <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed text-app-text/90">{p.content}</p>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {posts.length === 0 ? <p className="py-4 text-sm text-app-muted">No replies yet. Be the first to help.</p> : null}
            </div>

            <div className="mt-8">
              {thread.is_locked ? (
                <div className="glass flex items-center gap-2 rounded-2xl p-5 text-sm text-app-muted">
                  <Lock className="h-4 w-4" /> This thread is locked, so new replies are closed.
                </div>
              ) : authed ? (
                <form onSubmit={send} className="glass rounded-2xl p-5">
                  <label htmlFor="reply" className="mb-2 block text-sm font-medium text-app-text">Your reply</label>
                  <textarea
                    id="reply"
                    className="field h-28 resize-none"
                    maxLength={5000}
                    value={reply}
                    onChange={(e) => setReply(e.target.value)}
                    placeholder="Share what you found…"
                  />
                  <ErrorNote message={replyError} />
                  <div className="mt-3 flex items-center justify-between">
                    <span className="font-mono text-[11px] text-app-muted">{reply.length} / 5,000</span>
                    <button
                      type="submit"
                      disabled={reply.trim().length < 2 || sending}
                      className="btn-primary-glow inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:cursor-not-allowed"
                    >
                      {sending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Send className="h-4 w-4" />}
                      Reply
                    </button>
                  </div>
                </form>
              ) : (
                <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-2xl p-5">
                  <span className="text-sm text-app-muted">Sign in to join the discussion.</span>
                  <Link href="/auth/signin" className="btn-primary-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                    Sign in
                  </Link>
                </div>
              )}
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </AppBackground>
  );
}
