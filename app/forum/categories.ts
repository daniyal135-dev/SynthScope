import { FlaskConical, Globe, Megaphone, ScanSearch, Wrench, type LucideIcon } from 'lucide-react';
import type { ForumCategory } from '@/lib/api';

export const FORUM_CATEGORIES: { id: ForumCategory; label: string; icon: LucideIcon; color: string }[] = [
  { id: 'general', label: 'General', icon: Globe, color: 'var(--app-real)' },
  { id: 'detection', label: 'Detection help', icon: ScanSearch, color: 'var(--app-accent)' },
  { id: 'research', label: 'Research', icon: FlaskConical, color: '#8b5cf6' },
  { id: 'support', label: 'Tech support', icon: Wrench, color: 'var(--app-warn)' },
  { id: 'news', label: 'News', icon: Megaphone, color: '#10b981' },
];

export function categoryMeta(id: string) {
  return FORUM_CATEGORIES.find((c) => c.id === id) ?? FORUM_CATEGORIES[0];
}
