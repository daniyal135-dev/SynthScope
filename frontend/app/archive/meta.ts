import { Clapperboard, Landmark, Newspaper, Shapes, Star, type LucideIcon } from 'lucide-react';
import type { ArchiveCategory } from '@/lib/api';

// must match archive.models.PDAEntry.CATEGORY_CHOICES on the backend
export const ARCHIVE_CATEGORIES: { id: ArchiveCategory; label: string; icon: LucideIcon }[] = [
  { id: 'political', label: 'Political', icon: Landmark },
  { id: 'celebrity', label: 'Celebrity', icon: Star },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'entertainment', label: 'Entertainment', icon: Clapperboard },
  { id: 'other', label: 'Other', icon: Shapes },
];

export const VERDICT_META = {
  fake: { label: 'Synthetic', color: 'var(--app-accent)' },
  real: { label: 'Authentic', color: 'var(--app-real)' },
  uncertain: { label: 'Uncertain', color: 'var(--app-warn)' },
} as const;

export function verdictMeta(v: string | null | undefined) {
  return VERDICT_META[(v ?? 'uncertain') as keyof typeof VERDICT_META] ?? VERDICT_META.uncertain;
}

/** Backend stores confidence as 0..1; older rows may be 0..100. */
export function confidencePct(c: number | null | undefined): number {
  if (c == null) return 0;
  return Math.round(c <= 1.001 ? c * 100 : c);
}
