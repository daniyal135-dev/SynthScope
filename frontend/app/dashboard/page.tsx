'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  FileText,
  Gauge,
  Image as ImageIcon,
  LogOut,
  ScanSearch,
  ShieldAlert,
  UserRound,
  Video,
} from 'lucide-react';
import { getAllAnalysisResults, getAuthToken, getUserProfile, removeAuthToken, type AnalysisResultRow } from '@/lib/api';
import { AppBackground, SiteFooter, SiteHeader } from '@/app/components/AppChrome';
import { CountUp, Reveal, Stagger, StaggerItem, TiltCard } from '@/app/components/ui/motion';

function localYmd(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function last7DaysActivity(analyses: AnalysisResultRow[]) {
  const dayKeys: { label: string; key: string }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    dayKeys.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), key: localYmd(d) });
  }
  const map = new Map<string, number>();
  for (const { key } of dayKeys) map.set(key, 0);
  for (const a of analyses) {
    const key = localYmd(new Date(a.created_at));
    if (map.has(key)) map.set(key, (map.get(key) ?? 0) + 1);
  }
  return dayKeys.map(({ label, key }) => ({ day: label, analyses: map.get(key) ?? 0 }));
}

function analysesThisMonth(analyses: AnalysisResultRow[]): number {
  const now = new Date();
  return analyses.filter((a) => {
    const d = new Date(a.created_at);
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }).length;
}

/** Confidence as a 0..100 percentage; backend stores 0..1 but older rows may be 0..100. */
function pct(c: number): number {
  return c <= 1.001 ? c * 100 : c;
}

function avgConfidencePct(analyses: AnalysisResultRow[]): number | null {
  if (analyses.length === 0) return null;
  return analyses.reduce((s, a) => s + pct(a.confidence), 0) / analyses.length;
}

function formatRelativeLogin(iso: string | null | undefined): string {
  if (iso == null || iso === '') return 'Just now';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return 'Just now';
  const sec = Math.round((Date.now() - t) / 1000);
  if (sec < 60) return 'Just now';
  if (sec < 3600) return `${Math.floor(sec / 60)} min ago`;
  if (sec < 86400) return `${Math.floor(sec / 3600)} hours ago`;
  if (sec < 604800) return `${Math.floor(sec / 86400)} days ago`;
  return new Date(iso).toLocaleDateString();
}

function basenamePath(p: string): string {
  const s = (p || '').replace(/\\/g, '/');
  const i = s.lastIndexOf('/');
  return i >= 0 ? s.slice(i + 1) || s : s || 'Analysis';
}

const VERDICT = {
  fake: { label: 'Synthetic', color: 'var(--app-accent)' },
  real: { label: 'Authentic', color: 'var(--app-real)' },
  uncertain: { label: 'Uncertain', color: 'var(--app-warn)' },
} as const;

function verdictOf(v: string) {
  return VERDICT[v?.toLowerCase() as keyof typeof VERDICT] ?? { label: (v || 'Unknown').toUpperCase(), color: 'var(--app-muted)' };
}

const TYPE_ICON = { image: ImageIcon, video: Video, text: FileText } as const;

/* ------------------------------------------------------------------ */
function Donut({ rows }: { rows: AnalysisResultRow[] }) {
  const counts = (['real', 'fake', 'uncertain'] as const).map((k) => ({
    key: k,
    n: rows.filter((r) => r.verdict?.toLowerCase() === k).length,
  }));
  const total = Math.max(1, counts.reduce((s, c) => s + c.n, 0));
  const R = 62;
  const C = 2 * Math.PI * R;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative h-44 w-44 shrink-0">
        <svg viewBox="0 0 160 160" className="-rotate-90">
          <circle cx="80" cy="80" r={R} fill="none" stroke="var(--app-border)" strokeWidth="16" />
          {counts.map((c, i) => {
            const len = (c.n / total) * C;
            const el = (
              <motion.circle
                key={c.key}
                cx="80"
                cy="80"
                r={R}
                fill="none"
                stroke={VERDICT[c.key].color}
                strokeWidth="16"
                strokeDasharray={`${len} ${C - len}`}
                initial={{ strokeDashoffset: C, opacity: 0 }}
                whileInView={{ strokeDashoffset: -offset, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.2, delay: 0.15 * i, ease: [0.22, 1, 0.36, 1] }}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <CountUp to={rows.length} className="font-display text-3xl font-bold text-app-text" />
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-app-muted">total</span>
        </div>
      </div>
      <ul className="w-full space-y-3">
        {counts.map((c) => (
          <li key={c.key} className="flex items-center justify-between gap-4 text-sm">
            <span className="flex items-center gap-2.5 text-app-muted">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: VERDICT[c.key].color }} />
              {VERDICT[c.key].label}
            </span>
            <span className="font-mono font-semibold text-app-text">
              {c.n} <span className="text-app-muted">· {Math.round((c.n / total) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
export default function Dashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'overview' | 'analyses' | 'account'>('overview');
  const [statsLoading, setStatsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<{ username: string; email: string; last_login?: string | null } | null>(null);
  const [analysisRows, setAnalysisRows] = useState<AnalysisResultRow[]>([]);

  useEffect(() => {
    if (!getAuthToken()) {
      router.replace('/auth/signin');
      return;
    }
    const load = async () => {
      setStatsLoading(true);
      try {
        const [profile, rows] = await Promise.all([getUserProfile(), getAllAnalysisResults()]);
        setUserProfile(profile);
        setAnalysisRows([...rows].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()));
      } catch (e) {
        const msg = e instanceof Error ? e.message : '';
        setLoadError(
          /failed to fetch|networkerror/i.test(msg)
            ? 'Could not reach the SynthScope server. Make sure the backend is running.'
            : msg || 'Could not load your dashboard data.'
        );
      } finally {
        setStatsLoading(false);
      }
    };
    load();
  }, [router]);

  const totalAnalyses = analysisRows.length;
  const thisMonth = useMemo(() => analysesThisMonth(analysisRows), [analysisRows]);
  const avgConf = useMemo(() => avgConfidencePct(analysisRows), [analysisRows]);
  const fakeCount = useMemo(() => analysisRows.filter((a) => a.verdict?.toLowerCase() === 'fake').length, [analysisRows]);
  const activityData = useMemo(() => last7DaysActivity(analysisRows), [analysisRows]);
  const activityMax = Math.max(1, ...activityData.map((d) => d.analyses));

  const stats = [
    { label: 'Total analyses', value: totalAnalyses, decimals: 0, suffix: '', icon: ScanSearch, color: 'var(--app-real)' },
    { label: 'This month', value: thisMonth, decimals: 0, suffix: '', icon: CalendarDays, color: '#a78bfa' },
    { label: 'Avg. confidence', value: avgConf ?? 0, decimals: 1, suffix: '%', icon: Gauge, color: 'var(--app-warn)', empty: avgConf == null },
    { label: 'Synthetic found', value: fakeCount, decimals: 0, suffix: '', icon: ShieldAlert, color: 'var(--app-accent)' },
  ];

  const signOut = () => {
    removeAuthToken();
    router.push('/auth/signin');
  };

  const TABS = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'analyses', label: 'My analyses', icon: Activity },
    { id: 'account', label: 'Account', icon: UserRound },
  ] as const;

  const initials = userProfile?.username ? userProfile.username.substring(0, 2).toUpperCase() : '··';

  return (
    <AppBackground>
      <SiteHeader />
      <main className="relative mx-auto max-w-6xl px-5 pb-10 pt-10 lg:px-8">
        {/* greeting */}
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="relative">
              <span className="absolute -inset-1 animate-spin-slow rounded-2xl bg-[conic-gradient(from_0deg,var(--app-accent),transparent,var(--app-real),transparent,var(--app-accent))] opacity-70" />
              <span className="font-display relative flex h-14 w-14 items-center justify-center rounded-2xl bg-app-surface text-lg font-bold text-app-text">
                {initials}
              </span>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-app-muted">Welcome back</p>
              <h1 className="font-display text-3xl font-bold text-app-text sm:text-4xl">{userProfile?.username ?? '…'}</h1>
            </div>
          </div>
          <div className="glass rounded-2xl px-4 py-2.5 text-right">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-app-muted">Last login</p>
            <p className="text-sm font-semibold text-app-text">{formatRelativeLogin(userProfile?.last_login)}</p>
          </div>
        </Reveal>

        {loadError ? (
          <div role="alert" className="mt-6 rounded-xl border border-app-accent/40 bg-app-accent-soft p-4 text-sm text-app-text">
            {loadError}{' '}
            <Link href="/auth/signin" className="font-semibold text-app-accent underline-offset-4 hover:underline">
              Sign in again
            </Link>
          </div>
        ) : null}

        {/* tabs */}
        <div role="tablist" aria-label="Dashboard sections" className="glass mt-8 inline-flex rounded-2xl p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`relative flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                activeTab === t.id ? 'text-white' : 'text-app-muted hover:text-app-text'
              }`}
            >
              {activeTab === t.id ? (
                <motion.span layoutId="dash-tab" className="btn-primary-glow absolute inset-0 rounded-xl" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
              ) : null}
              <t.icon className="relative h-4 w-4" aria-hidden />
              <span className="relative">{t.label}</span>
            </button>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="mt-6"
          >
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <Stagger className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {stats.map((s) => (
                    <StaggerItem key={s.label}>
                      <TiltCard className="glass overflow-hidden rounded-2xl p-5">
                        <div className="glow-spot absolute -right-12 -top-12 h-36 w-36 opacity-40" style={{ ['--spot' as string]: s.color }} />
                        <div className="relative flex items-center justify-between" style={{ transform: 'translateZ(30px)' }}>
                          <span className="text-sm text-app-muted">{s.label}</span>
                          <s.icon className="h-4 w-4" style={{ color: s.color }} aria-hidden />
                        </div>
                        <div className="font-display relative mt-3 text-3xl font-bold text-app-text" style={{ transform: 'translateZ(40px)' }}>
                          {statsLoading ? '…' : s.empty ? '—' : <CountUp to={s.value} decimals={s.decimals} suffix={s.suffix} />}
                        </div>
                      </TiltCard>
                    </StaggerItem>
                  ))}
                </Stagger>

                {/* quick actions */}
                <Stagger className="grid gap-4 md:grid-cols-3" gap={0.1}>
                  {[
                    { href: '/upload/image', label: 'Analyze image', sub: 'ViT · heatmap', icon: ImageIcon, tone: 'from-app-accent/30' },
                    { href: '/upload/video', label: 'Analyze video', sub: 'Frame-by-frame', icon: Video, tone: 'from-app-real/30' },
                    { href: '/upload/text', label: 'Analyze text', sub: 'DeBERTa-v3', icon: FileText, tone: 'from-violet-500/30' },
                  ].map((a) => (
                    <StaggerItem key={a.href}>
                      <Link href={a.href} className="group block h-full">
                        <TiltCard className={`glass overflow-hidden rounded-2xl bg-gradient-to-br ${a.tone} to-transparent p-6`}>
                          <div className="flex items-center justify-between" style={{ transform: 'translateZ(40px)' }}>
                            <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-app-border bg-app-surface/60 text-app-text transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110">
                              <a.icon className="h-5 w-5" aria-hidden />
                            </span>
                            <ArrowRight className="h-5 w-5 text-app-muted transition-all group-hover:translate-x-1 group-hover:text-app-accent" aria-hidden />
                          </div>
                          <div className="font-display mt-5 text-lg font-bold text-app-text" style={{ transform: 'translateZ(25px)' }}>
                            {a.label}
                          </div>
                          <div className="font-mono text-xs text-app-muted">{a.sub}</div>
                        </TiltCard>
                      </Link>
                    </StaggerItem>
                  ))}
                </Stagger>

                <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
                  <Reveal className="glass rounded-3xl p-6">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold text-app-text">Last 7 days</h3>
                      <span className="font-mono text-[11px] text-app-muted">analyses / day</span>
                    </div>
                    <div className="mt-6 flex h-52 items-end gap-3">
                      {activityData.map((d, i) => (
                        <div key={i} className="group flex h-full flex-1 flex-col items-center justify-end">
                          <span className="mb-1.5 font-mono text-xs text-app-text opacity-0 transition-opacity group-hover:opacity-100">{d.analyses}</span>
                          <motion.div
                            className="relative w-full overflow-hidden rounded-t-lg bg-gradient-to-t from-app-accent/90 to-app-real/80"
                            style={{ minHeight: 4 }}
                            initial={{ height: 0 }}
                            whileInView={{ height: `${(d.analyses / activityMax) * 100}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.9, delay: i * 0.07, ease: [0.22, 1, 0.36, 1] }}
                            title={`${d.analyses} analyses`}
                          >
                            <span className="absolute inset-x-0 top-0 h-px bg-white/70" />
                          </motion.div>
                          <span className="mt-2 font-mono text-[11px] text-app-muted">{d.day}</span>
                        </div>
                      ))}
                    </div>
                  </Reveal>
                  <Reveal delay={0.1} className="glass rounded-3xl p-6">
                    <h3 className="font-display mb-5 text-lg font-bold text-app-text">Verdict breakdown</h3>
                    <Donut rows={analysisRows} />
                  </Reveal>
                </div>
              </div>
            )}

            {activeTab === 'analyses' && (
              <div className="glass rounded-3xl p-3 sm:p-4">
                {statsLoading ? (
                  <div className="space-y-2 p-2">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-16 animate-pulse rounded-xl bg-app-bg-mid/60" />
                    ))}
                  </div>
                ) : analysisRows.length === 0 ? (
                  <div className="py-16 text-center">
                    <ScanSearch className="mx-auto h-10 w-10 text-app-muted" aria-hidden />
                    <p className="mt-3 text-app-muted">No analyses yet.</p>
                    <Link href="/upload/image" className="btn-primary-glow mt-5 inline-flex rounded-xl px-5 py-2.5 text-sm font-semibold text-white">
                      Run your first analysis
                    </Link>
                  </div>
                ) : (
                  <Stagger className="divide-y divide-app-border" gap={0.03}>
                    {analysisRows.slice(0, 50).map((a) => {
                      const v = verdictOf(a.verdict);
                      const Icon = TYPE_ICON[a.file_type as keyof typeof TYPE_ICON] ?? ImageIcon;
                      return (
                        <StaggerItem key={a.id}>
                          <Link
                            href={`/results/${a.id}`}
                            className="group flex items-center gap-4 rounded-xl px-3 py-3.5 transition-colors hover:bg-app-accent-soft"
                          >
                            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-app-border bg-app-bg-mid text-app-muted">
                              <Icon className="h-5 w-5" aria-hidden />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-app-text">
                                {a.file_type === 'text'
                                  ? (a.metadata?.text_content?.slice(0, 60) || `Text sample #${a.id}`)
                                  : a.metadata?.file_name || basenamePath(a.file_path)}
                              </div>
                              <div className="font-mono text-[11px] text-app-muted">
                                {a.file_type.toUpperCase()} · {new Date(a.created_at).toLocaleString()}
                              </div>
                            </div>
                            <span
                              className="hidden rounded-full border px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider sm:inline-block"
                              style={{ color: v.color, borderColor: v.color }}
                            >
                              {v.label}
                            </span>
                            <span className="w-14 text-right font-mono text-sm font-semibold text-app-text">{pct(a.confidence).toFixed(0)}%</span>
                            <ChevronRight className="h-4 w-4 text-app-muted transition-transform group-hover:translate-x-1 group-hover:text-app-accent" aria-hidden />
                          </Link>
                        </StaggerItem>
                      );
                    })}
                  </Stagger>
                )}
              </div>
            )}

            {activeTab === 'account' && (
              <div className="glass max-w-xl rounded-3xl p-6">
                <h3 className="font-display text-lg font-bold text-app-text">Account</h3>
                <dl className="mt-4 divide-y divide-app-border border-y border-app-border text-sm">
                  {[
                    ['Username', userProfile?.username ?? '—'],
                    ['Email', userProfile?.email || '—'],
                    ['Last login', formatRelativeLogin(userProfile?.last_login)],
                    ['Analyses run', String(totalAnalyses)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-3">
                      <dt className="text-app-muted">{k}</dt>
                      <dd className="font-medium text-app-text">{v}</dd>
                    </div>
                  ))}
                </dl>
                <button
                  type="button"
                  onClick={signOut}
                  className="mt-6 inline-flex items-center gap-2 rounded-xl border border-app-accent/40 px-4 py-2.5 text-sm font-semibold text-app-accent transition-colors hover:bg-app-accent-soft"
                >
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </button>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
      <SiteFooter />
    </AppBackground>
  );
}
