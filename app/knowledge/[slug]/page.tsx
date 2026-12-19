'use client';

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { motion, useScroll, useSpring } from 'motion/react';
import { use } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Clock, Info } from 'lucide-react';
import { AppBackground, SiteFooter, SiteHeader } from '@/app/components/AppChrome';
import { Reveal } from '@/app/components/ui/motion';
import { ARTICLES, KNOWLEDGE_CATEGORIES, findArticle, type Block } from '../articles';

function slugify(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

function RenderBlock({ b }: { b: Block }) {
  switch (b.type) {
    case 'p':
      return <p className="text-[16.5px] leading-[1.8] text-app-text/90">{b.text}</p>;
    case 'list':
      return (
        <ul className="space-y-2.5">
          {b.items.map((it) => (
            <li key={it} className="flex gap-3 text-[16px] leading-relaxed text-app-text/90">
              <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-app-accent" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      );
    case 'steps':
      return (
        <ol className="space-y-3">
          {b.items.map((s, i) => (
            <li key={s.title} className="glass flex gap-4 rounded-2xl p-4">
              <span className="font-display flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-app-accent font-bold text-white">{i + 1}</span>
              <div>
                <div className="font-semibold text-app-text">{s.title}</div>
                <div className="mt-0.5 text-[15px] leading-relaxed text-app-muted">{s.text}</div>
              </div>
            </li>
          ))}
        </ol>
      );
    case 'callout': {
      const warn = b.tone === 'warn';
      const Icon = warn ? AlertTriangle : Info;
      return (
        <div
          className="flex gap-3 rounded-2xl border p-4 text-[15px] leading-relaxed text-app-text"
          style={{
            borderColor: warn ? 'var(--app-warn)' : 'var(--app-real)',
            background: warn ? 'color-mix(in srgb, var(--app-warn) 10%, transparent)' : 'var(--app-real-soft)',
          }}
        >
          <Icon className="mt-0.5 h-5 w-5 shrink-0" style={{ color: warn ? 'var(--app-warn)' : 'var(--app-real)' }} aria-hidden />
          {b.text}
        </div>
      );
    }
  }
}

export default function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const article = findArticle(slug);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 140, damping: 30 });
  if (!article) notFound();

  const idx = ARTICLES.findIndex((a) => a.slug === article.slug);
  const prev = ARTICLES[idx - 1];
  const next = ARTICLES[idx + 1];
  const cat = KNOWLEDGE_CATEGORIES.find((c) => c.id === article.category);

  return (
    <AppBackground grid={false}>
      <motion.div className="fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-app-accent to-app-real" style={{ scaleX: progress }} />
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 lg:px-8">
        <Link href="/knowledge" className="mb-8 inline-flex items-center gap-2 text-sm text-app-muted transition-colors hover:text-app-text">
          <ArrowLeft className="h-4 w-4" /> Knowledge base
        </Link>

        <div className="grid gap-10 lg:grid-cols-[1fr_240px]">
          <article>
            <Reveal>
              <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-app-border bg-app-surface text-app-accent">
                <article.icon className="h-7 w-7" aria-hidden />
              </span>
              <div className="mt-5 flex flex-wrap items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em] text-app-muted">
                <span className="text-app-accent">{cat?.label}</span>
                <span>·</span>
                <span>{article.level}</span>
                <span>·</span>
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {article.minutes} min read
                </span>
              </div>
              <h1 className="font-display mt-3 text-4xl font-bold leading-tight text-app-text sm:text-5xl">{article.title}</h1>
              <p className="mt-4 text-lg text-app-muted">{article.excerpt}</p>
            </Reveal>

            <div className="mt-10 space-y-12">
              {article.sections.map((s) => (
                <Reveal key={s.heading} as="section">
                  <h2 id={slugify(s.heading)} className="font-display scroll-mt-28 text-2xl font-bold text-app-text">
                    {s.heading}
                  </h2>
                  <div className="mt-4 space-y-5">
                    {s.blocks.map((b, i) => (
                      <RenderBlock key={i} b={b} />
                    ))}
                  </div>
                </Reveal>
              ))}
            </div>

            <div className="mt-16 grid gap-4 sm:grid-cols-2">
              {prev ? (
                <Link href={`/knowledge/${prev.slug}`} className="glass interactive-tile rounded-2xl p-5">
                  <div className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-app-muted">
                    <ArrowLeft className="h-3 w-3" /> Previous
                  </div>
                  <div className="font-display mt-1 font-bold text-app-text">{prev.title}</div>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link href={`/knowledge/${next.slug}`} className="glass interactive-tile rounded-2xl p-5 text-right">
                  <div className="flex items-center justify-end gap-1 font-mono text-[11px] uppercase tracking-wider text-app-muted">
                    Next <ArrowRight className="h-3 w-3" />
                  </div>
                  <div className="font-display mt-1 font-bold text-app-text">{next.title}</div>
                </Link>
              ) : null}
            </div>
          </article>

          <aside className="hidden lg:block">
            <div className="glass sticky top-28 rounded-2xl p-5">
              <div className="font-mono text-[11px] uppercase tracking-[0.18em] text-app-muted">On this page</div>
              <nav className="mt-3 space-y-1">
                {article.sections.map((s) => (
                  <a
                    key={s.heading}
                    href={`#${slugify(s.heading)}`}
                    className="block rounded-lg px-2.5 py-1.5 text-sm text-app-muted transition-colors hover:bg-app-accent-soft hover:text-app-text"
                  >
                    {s.heading}
                  </a>
                ))}
              </nav>
              <Link href="/upload/image" className="btn-primary-glow mt-5 flex justify-center rounded-xl py-2.5 text-sm font-semibold text-white">
                Try a detector
              </Link>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </AppBackground>
  );
}
