'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ChevronDown, LifeBuoy, Search, X } from 'lucide-react';

/**
 * Help panel: a searchable FAQ about SynthScope.
 * It is deliberately NOT presented as an AI: answers are written by the team.
 */
type Faq = { q: string; a: string; link?: { href: string; label: string }; tags: string };

const FAQ: Faq[] = [
  {
    q: 'How do I check if an image is fake?',
    a: 'Open Image detection, drop a JPG, PNG, BMP or GIF (max 10 MB) and press Analyze. You get a verdict, a confidence score and a heatmap of the regions that influenced the decision.',
    link: { href: '/upload/image', label: 'Open image detection' },
    tags: 'photo picture upload heatmap',
  },
  {
    q: 'How does video detection work?',
    a: 'SynthScope samples one frame per second (up to 30), scores each frame with the image model, and reports the video as synthetic if half or more of the frames are synthetic. The most suspicious frames are listed.',
    link: { href: '/upload/video', label: 'Open video detection' },
    tags: 'clip frames mp4',
  },
  {
    q: 'Can it tell if text was written by AI?',
    a: 'Yes. Paste 10 to 10,000 characters into AI-text detection. A DeBERTa-v3 model estimates whether the text is human-written or AI-generated. Short texts are less reliable.',
    link: { href: '/upload/text', label: 'Open text detection' },
    tags: 'chatgpt essay writing llm',
  },
  {
    q: 'What does “uncertain” mean?',
    a: 'When the model’s top probability is below 60%, SynthScope does not force a real/fake call. Treat it as a signal to investigate further.',
    tags: 'confidence threshold unsure',
  },
  {
    q: 'How accurate is it?',
    a: 'Accuracy depends on how similar your file is to the training data. New generators, heavy compression and edited real photos can all fool a detector, so use the result as one piece of evidence, never as proof.',
    link: { href: '/knowledge/limitations', label: 'Read: limits of detection' },
    tags: 'accuracy reliable wrong false positive',
  },
  {
    q: 'Do I need an account?',
    a: 'Browsing the forum, archive, knowledge base and demo is open to everyone. Running analyses, posting and submitting to the archive require a free account.',
    link: { href: '/auth/signup', label: 'Create an account' },
    tags: 'sign up register login',
  },
  {
    q: 'How do I share a result publicly?',
    a: 'On any of your result pages, choose “Submit to archive” and add context. A moderator reviews it before it appears in the public archive.',
    link: { href: '/archive', label: 'Browse the archive' },
    tags: 'archive publish share',
  },
  {
    q: 'Where can I ask a question?',
    a: 'Start a thread in the forum. Include where the media came from and a link to your SynthScope result.',
    link: { href: '/forum', label: 'Go to the forum' },
    tags: 'community forum question',
  },
];

export default function HelpWidget() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [expanded, setExpanded] = useState<number | null>(0);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return FAQ.map((f, i) => ({ ...f, i })).filter((f) => !s || `${f.q} ${f.a} ${f.tags}`.toLowerCase().includes(s));
  }, [q]);

  return (
    <>
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? 'Close help' : 'Open help'}
        aria-expanded={open}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        className="btn-primary-glow fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-2xl text-white"
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={open ? 'x' : 'help'}
            initial={{ rotate: -90, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            exit={{ rotate: 90, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex"
          >
            {open ? <X className="h-6 w-6" /> : <LifeBuoy className="h-6 w-6" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="dialog"
            aria-label="Help"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 30 }}
            style={{ transformOrigin: 'bottom right' }}
            className="fixed bottom-24 right-6 z-50 flex max-h-[min(560px,75vh)] w-[min(calc(100vw-3rem),24rem)] flex-col overflow-hidden rounded-3xl border border-app-border bg-app-surface shadow-[var(--card-shadow)]"
          >
            <div className="border-b border-app-border p-5">
              <div className="font-display text-lg font-bold text-app-text">How can we help?</div>
              <p className="text-xs text-app-muted">Quick answers from the SynthScope team.</p>
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-app-muted" />
                <input
                  autoFocus
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search help…"
                  aria-label="Search help"
                  className="field !py-2 !pl-9 text-sm"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2">
              {items.length === 0 ? (
                <p className="p-4 text-sm text-app-muted">
                  No answer found. Try the{' '}
                  <Link href="/knowledge" className="text-app-accent">knowledge base</Link> or ask in the{' '}
                  <Link href="/forum" className="text-app-accent">forum</Link>.
                </p>
              ) : (
                items.map((f) => {
                  const isOpen = expanded === f.i;
                  return (
                    <div key={f.q} className="rounded-2xl">
                      <button
                        type="button"
                        onClick={() => setExpanded(isOpen ? null : f.i)}
                        aria-expanded={isOpen}
                        className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-3 text-left text-sm font-semibold text-app-text transition-colors hover:bg-app-accent-soft"
                      >
                        {f.q}
                        <ChevronDown className={`h-4 w-4 shrink-0 text-app-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                          >
                            <div className="px-3 pb-3 text-sm leading-relaxed text-app-muted">
                              {f.a}
                              {f.link ? (
                                <Link
                                  href={f.link.href}
                                  onClick={() => setOpen(false)}
                                  className="mt-2 flex items-center gap-1 font-semibold text-app-accent"
                                >
                                  {f.link.label} <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                              ) : null}
                            </div>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
