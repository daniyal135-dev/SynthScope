'use client';

import Link from 'next/link';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Archive, CheckCircle2, Clock } from 'lucide-react';
import { submitToArchive, type ArchiveCategory, type ArchiveEntry } from '@/lib/api';
import { ARCHIVE_CATEGORIES } from '@/app/archive/meta';
import { ErrorNote } from '../analyze/AnalyzerShell';
import { FilterChips, Modal } from '../ui/kit';

/** "Submit to archive" button + dialog, used on the results page. */
export default function SubmitToArchive({ analysisId, defaultTitle }: { analysisId: string | number; defaultTitle: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState(defaultTitle);
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ArchiveCategory>('other');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<ArchiveEntry | null>(null);

  const valid = title.trim().length >= 4 && description.trim().length >= 10;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      setDone(await submitToArchive({ analysis_id: analysisId, title: title.trim(), description: description.trim(), category }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-outline-glow inline-flex items-center gap-2 rounded-xl border border-app-border px-4 py-2.5 text-sm font-semibold text-app-text"
      >
        <Archive className="h-4 w-4" aria-hidden /> Submit to archive
      </button>

      <Modal open={open} onClose={() => setOpen(false)} title={done ? 'Submitted' : 'Submit to the public archive'}>
        {done ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
            <motion.span
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 260, damping: 16 }}
              className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-app-real-soft text-app-real"
            >
              {done.approved ? <CheckCircle2 className="h-8 w-8" /> : <Clock className="h-8 w-8" />}
            </motion.span>
            <p className="mt-5 text-app-text">
              {done.approved
                ? 'Your entry is published in the archive.'
                : 'Thanks! Your entry is waiting for a moderator to review it before it appears publicly.'}
            </p>
            <Link href="/archive?tab=mine" className="btn-primary-glow mt-6 inline-flex rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
              View my submissions
            </Link>
          </motion.div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <p className="text-sm text-app-muted">
              The verdict, confidence and heatmap from this analysis are attached automatically. Only add context: what
              it is and where it was found.
            </p>
            <div>
              <label htmlFor="a-title" className="mb-2 block text-sm font-medium text-app-text">Title</label>
              <input id="a-title" className="field" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div>
              <span className="mb-2 block text-sm font-medium text-app-text">Category</span>
              <FilterChips layoutId="archive-submit-cat" value={category} onChange={setCategory} options={ARCHIVE_CATEGORIES} />
            </div>
            <div>
              <label htmlFor="a-desc" className="mb-2 block text-sm font-medium text-app-text">Context</label>
              <textarea
                id="a-desc"
                className="field h-32 resize-none"
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Circulated on social media on 12 Dec claiming to show…"
              />
            </div>
            <ErrorNote message={error} />
            <button
              type="submit"
              disabled={!valid || busy}
              className="btn-primary-glow flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-semibold text-white disabled:cursor-not-allowed"
            >
              {busy ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" /> : <Archive className="h-4 w-4" />}
              Submit for review
            </button>
          </form>
        )}
      </Modal>
    </>
  );
}
