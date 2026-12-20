'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Clock, Library } from 'lucide-react';
import { AppBackground, SiteFooter, SiteHeader } from '@/app/components/AppChrome';
import { EmptyState, FilterChips, PageHeader, SearchBox } from '@/app/components/ui/kit';
import { Reveal, Stagger, StaggerItem, TiltCard } from '@/app/components/ui/motion';
import { ARTICLES, KNOWLEDGE_CATEGORIES, type Article, type KnowledgeCategory } from './articles';

const LEVEL_COLOR = {
  Beginner: 'var(--app-real)',
  Intermediate: 'var(--app-warn)',
  Advanced: 'var(--app-accent)',
} as const;

function Meta({ a }: { a: Article }) {
  return (
    <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] uppercase tracking-wider">
      <span className="rounded-md border px-1.5 py-0.5 font-semibold" style={{ color: LEVEL_COLOR[a.level], borderColor: LEVEL_COLOR[a.level] }}>
        {a.level}
      </span>
      <span className="flex items-center gap-1 text-app-muted">
        <Clock className="h-3 w-3" /> {a.minutes} min
      </span>
      <span className="text-app-muted">· {KNOWLEDGE_CATEGORIES.find((c) => c.id === a.category)?.label}</span>
    </div>
  );
}

export default function Knowledge() {
  const [category, setCategory] = useState<'all' | KnowledgeCategory>('all');
  const [search, setSearch] = useState('');

  const featured = ARTICLES.filter((a) => a.featured);
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return ARTICLES.filter(
      (a) =>
        (category === 'all' || a.category === category) &&
        (!q || a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q))
    );
  }, [category, search]);

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-12 lg:px-8">
        <PageHeader
          eyebrow="Learn"
          title="Knowledge"
          accent="base"
          subtitle="Short, practical guides on synthetic media: how it is made, how to spot it, and how SynthScope analyses it."
        />

        {/* featured */}
        <div className="mb-14 grid gap-6 md:grid-cols-2">
          {featured.map((a, i) => (
            <Reveal key={a.slug} delay={i * 0.08}>
              <Link href={`/knowledge/${a.slug}`} className="group block h-full">
                <TiltCard max={7} className="glass h-full overflow-hidden rounded-3xl p-7">
                  <div className="glow-spot absolute -right-16 -top-16 h-64 w-64" style={{ ['--spot' as string]: i === 0 ? 'var(--glow-a)' : 'var(--glow-b)' }} />
                  <div className="relative" style={{ transform: 'translateZ(40px)' }}>
                    <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-app-border bg-app-bg-mid text-app-accent transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                      <a.icon className="h-6 w-6" aria-hidden />
                    </span>
                    <div className="mt-5 font-mono text-[10.5px] font-bold uppercase tracking-[0.2em] text-app-accent">Featured guide</div>
                    <h2 className="font-display mt-1 text-2xl font-bold text-app-text">{a.title}</h2>
                    <p className="mt-2 text-app-muted">{a.excerpt}</p>
                    <div className="mt-5 flex items-center justify-between">
                      <Meta a={a} />
                      <ArrowRight className="h-5 w-5 text-app-accent transition-transform group-hover:translate-x-1.5" aria-hidden />
                    </div>
                  </div>
                </TiltCard>
              </Link>
            </Reveal>
          ))}
        </div>

        {/* library */}
        <Reveal className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display flex items-center gap-2 text-2xl font-bold text-app-text">
            <Library className="h-6 w-6 text-app-accent" /> All guides
          </h2>
          <SearchBox placeholder="Search guides…" onSearch={setSearch} delay={150} />
        </Reveal>
        <div className="mb-6">
          <FilterChips
            layoutId="kb-cat"
            value={category}
            onChange={setCategory}
            options={[
              { id: 'all' as const, label: 'All', count: ARTICLES.length },
              ...KNOWLEDGE_CATEGORIES.map((c) => ({ ...c, count: ARTICLES.filter((a) => a.category === c.id).length })),
            ]}
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={BookOpen} title="No guides found" body="Try another search term or category." />
        ) : (
          <Stagger className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" gap={0.05}>
            <AnimatePresence initial={false}>
              {filtered.map((a) => (
                <StaggerItem key={a.slug}>
                  <motion.div layout>
                    <Link href={`/knowledge/${a.slug}`} className="glass interactive-tile group flex h-full flex-col rounded-2xl p-5">
                      <a.icon className="h-6 w-6 text-app-accent transition-transform duration-500 group-hover:scale-110" aria-hidden />
                      <h3 className="font-display mt-4 text-lg font-bold text-app-text">{a.title}</h3>
                      <p className="mt-1.5 flex-1 text-sm text-app-muted">{a.excerpt}</p>
                      <div className="mt-4">
                        <Meta a={a} />
                      </div>
                    </Link>
                  </motion.div>
                </StaggerItem>
              ))}
            </AnimatePresence>
          </Stagger>
        )}

        <Reveal className="mt-16">
          <div className="glass flex flex-col items-center gap-4 rounded-3xl px-8 py-10 text-center sm:flex-row sm:text-left">
            <div className="flex-1">
              <h3 className="font-display text-2xl font-bold text-app-text">Have a question these guides don’t answer?</h3>
              <p className="mt-1 text-app-muted">Ask the community in the forum, or test a file yourself.</p>
            </div>
            <div className="flex gap-3">
              <Link href="/forum" className="btn-outline-glow rounded-xl border border-app-border px-5 py-2.5 text-sm font-semibold text-app-text">
                Ask the forum
              </Link>
              <Link href="/upload/image" className="btn-primary-glow rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                Analyze a file
              </Link>
            </div>
          </div>
        </Reveal>
      </main>
      <SiteFooter />
    </AppBackground>
  );
}
