import {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowRightLeft,
  BookMarked,
  BookOpen,
  CalendarDays,
  Check,
  ExternalLink,
  FlaskConical,
  GitBranch,
  Link2,
  Map as MapIcon,
  Pencil,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Unlink,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterRole,
  Project,
  WorkspaceSection,
} from '../types.ts';
import {
  buildSeriesClusters,
  countSeriesSharedItems,
  type SeriesDomain,
} from '../utils/seriesBible.ts';
import {ProjectCover} from './ProjectCover.tsx';

export interface SeriesBibleQuickEditPayload {
  name: string;
  secondary?: string; // role (char), subtype (world), description (cal/map/tl)
  tertiary?: string; // faction (char), summary (world)
  extra?: string; // status (char), origin/notes (world)
}

export interface SeriesBibleModalProps {
  open: boolean;
  projects: Project[];
  initialProjectId?: string | null;
  activeProjectId?: string | null;
  onUpdateSeriesName: (projectId: string, seriesName: string) => void;
  onToggleLinkProject: (projectAId: string, projectBId: string) => void;
  onShareItem: (sourceProjectId: string, domain: SeriesDomain, itemId: string) => void;
  onShareAllInTab: (sourceProjectId: string, domain: SeriesDomain, itemIds: string[]) => void;
  onUnshareItem: (seedProjectId: string, domain: SeriesDomain, sharedKey: string) => void;
  onRemoveSharedItem: (seedProjectId: string, domain: SeriesDomain, sharedKey: string) => void;
  onQuickEditItem: (
    sourceProjectId: string,
    domain: SeriesDomain,
    itemId: string,
    patch: SeriesBibleQuickEditPayload
  ) => void;
  onReconcileSeries: (seedProjectId: string) => void;
  onSyncCustomCategories: (seedProjectId: string) => void;
  onOpenCarryOver?: (projectId: string) => void;
  onJumpToSection?: (projectId: string, section: WorkspaceSection) => void;
  onClose: () => void;
}

const DOMAIN_META: Array<{
  id: SeriesDomain;
  label: string;
  section: WorkspaceSection;
  accent: string;
  Icon: typeof Users;
}> = [
  {id: 'characters', label: 'Characters', section: 'characters', accent: '#007AFF', Icon: Users},
  {id: 'world', label: 'World DB', section: 'codex', accent: '#10B981', Icon: FlaskConical},
  {id: 'calendars', label: 'Calendars', section: 'calendar', accent: '#F59E0B', Icon: CalendarDays},
  {id: 'maps', label: 'Maps', section: 'maps', accent: '#EA580C', Icon: MapIcon},
  {id: 'timelines', label: 'Timelines', section: 'timelines', accent: '#E11D48', Icon: GitBranch},
];

const CHAR_ROLES: CharacterRole[] = [
  'Protagonist',
  'Deuteragonist',
  'Antagonist',
  'Supporting',
  'Mentor',
  'Minor',
  'Other',
];

interface UnifiedBibleRow {
  key: string;
  domain: SeriesDomain;
  itemId: string;
  sourceProjectId: string;
  sourceTitle: string;
  name: string;
  subtitle: string;
  meta: string;
  color: string;
  sharedKey?: string;
  presentInCount: number;
  secondary?: string;
  tertiary?: string;
  extra?: string;
  isCustomCategory?: boolean;
}

export function SeriesBibleModal({
  open,
  projects,
  initialProjectId,
  activeProjectId,
  onUpdateSeriesName,
  onToggleLinkProject,
  onShareItem,
  onShareAllInTab,
  onUnshareItem,
  onRemoveSharedItem,
  onQuickEditItem,
  onReconcileSeries,
  onSyncCustomCategories,
  onOpenCarryOver,
  onJumpToSection,
  onClose,
}: SeriesBibleModalProps) {
  const clusters = useMemo(() => buildSeriesClusters(projects), [projects]);

  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [activeDomain, setActiveDomain] = useState<SeriesDomain>('characters');
  const [filterMode, setFilterMode] = useState<'all' | 'shared' | 'local'>('all');
  const [query, setQuery] = useState('');
  const [sourceFilterId, setSourceFilterId] = useState<string>('all');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<SeriesBibleQuickEditPayload>({name: ''});
  const [confirmRemoveKey, setConfirmRemoveKey] = useState<string | null>(null);
  const [seriesNameDraft, setSeriesNameDraft] = useState('');

  // Pick initial cluster/book when opened
  useEffect(() => {
    if (!open) return;
    const preferred =
      (initialProjectId && projects.some((p) => p.id === initialProjectId) && initialProjectId) ||
      (activeProjectId && projects.some((p) => p.id === activeProjectId) && activeProjectId) ||
      clusters[0]?.bookIds[0] ||
      projects[0]?.id ||
      null;
    setSelectedBookId(preferred);
    setSourceFilterId('all');
    setEditingKey(null);
    setConfirmRemoveKey(null);
    setQuery('');
  }, [open, initialProjectId, activeProjectId]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeCluster = useMemo(() => {
    if (selectedBookId) {
      const found = clusters.find((c) => c.bookIds.includes(selectedBookId));
      if (found) return found;
    }
    return clusters[0] ?? null;
  }, [clusters, selectedBookId]);

  const seedBook = activeCluster?.books[0] ?? null;

  useEffect(() => {
    if (!open || !seedBook) return;
    setSeriesNameDraft(seedBook.seriesName ?? '');
  }, [open, seedBook?.id, seedBook?.seriesName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingKey) setEditingKey(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editingKey, onClose]);

  const sharedCounts = useMemo(
    () => (activeCluster ? countSeriesSharedItems(activeCluster.books) : null),
    [activeCluster]
  );

  const customCategoriesAcrossCluster = useMemo(() => {
    if (!activeCluster) return [];
    const seen = new Map<string, {id: string; label: string; color: string; bookCount: number}>();
    for (const book of activeCluster.books) {
      for (const cat of book.worldCategories ?? []) {
        const prev = seen.get(cat.id);
        if (prev) prev.bookCount += 1;
        else seen.set(cat.id, {id: cat.id, label: cat.label, color: cat.color, bookCount: 1});
      }
    }
    return Array.from(seen.values());
  }, [activeCluster]);

  const otherBooksOutsideCluster = useMemo(() => {
    if (!activeCluster) return [];
    const inCluster = new Set(activeCluster.bookIds);
    return projects.filter((p) => !inCluster.has(p.id));
  }, [projects, activeCluster]);

  const nameMatchSuggestions = useMemo(() => {
    if (!activeCluster) return [];
    const names = new Set(
      activeCluster.books
        .map((b) => b.seriesName?.trim().toLowerCase())
        .filter((s): s is string => Boolean(s))
    );
    if (names.size === 0) return [];
    return otherBooksOutsideCluster.filter(
      (b) => b.seriesName?.trim() && names.has(b.seriesName.trim().toLowerCase())
    );
  }, [activeCluster, otherBooksOutsideCluster]);

  // Build unified rows for the selected domain across the entire cluster
  const domainRows = useMemo<UnifiedBibleRow[]>(() => {
    if (!activeCluster) return [];
    const sharedMap = new Map<string, UnifiedBibleRow>();
    const localRows: UnifiedBibleRow[] = [];

    const orderedBooks = [...activeCluster.books].sort((a, b) => {
      if (a.id === activeProjectId) return -1;
      if (b.id === activeProjectId) return 1;
      return a.title.localeCompare(b.title);
    });

    const catLabelFor = (book: Project, kind: string): {label: string; color?: string; isCustom: boolean} => {
      const custom = book.worldCategories?.find((c) => c.id === kind);
      if (custom) return {label: custom.label, color: custom.color, isCustom: true};
      return {label: kind.charAt(0).toUpperCase() + kind.slice(1), isCustom: false};
    };

    for (const book of orderedBooks) {
      if (activeDomain === 'characters') {
        for (const c of book.characters ?? []) {
          const subtitle = [c.role, c.faction, c.status].filter(Boolean).join(' · ');
          const metaParts = [];
          if ((c.links?.length ?? 0) > 0) metaParts.push(`${c.links!.length} link${c.links!.length === 1 ? '' : 's'}`);
          if (c.birthCalendarDate || c.birthDate) metaParts.push('Birthday set');
          if (c.seriesSharedKey) {
            const existing = sharedMap.get(c.seriesSharedKey);
            if (existing) {
              existing.presentInCount += 1;
            } else {
              sharedMap.set(c.seriesSharedKey, {
                key: `shared:${c.seriesSharedKey}`,
                domain: 'characters',
                itemId: c.id,
                sourceProjectId: book.id,
                sourceTitle: book.title,
                name: c.name,
                subtitle: subtitle || 'Character profile',
                meta: metaParts.join(' · ') || 'Synced profile',
                color: c.accentColor || '#007AFF',
                sharedKey: c.seriesSharedKey,
                presentInCount: 1,
                secondary: c.role,
                tertiary: c.faction ?? '',
                extra: c.status ?? 'Alive',
              });
            }
          } else {
            localRows.push({
              key: `local:${book.id}:${c.id}`,
              domain: 'characters',
              itemId: c.id,
              sourceProjectId: book.id,
              sourceTitle: book.title,
              name: c.name,
              subtitle: subtitle || 'Character profile',
              meta: metaParts.join(' · ') || `Only in ${book.title}`,
              color: c.accentColor || '#007AFF',
              presentInCount: 1,
              secondary: c.role,
              tertiary: c.faction ?? '',
              extra: c.status ?? 'Alive',
            });
          }
        }
      } else if (activeDomain === 'world') {
        for (const w of book.worldEntries ?? []) {
          const cat = catLabelFor(book, w.kind);
          const subtitle = [cat.label, w.subtype, w.rarity].filter(Boolean).join(' · ');
          const meta = w.summary?.trim() || (w.tags.length ? w.tags.slice(0, 3).join(', ') : `Entry in ${book.title}`);
          if (w.seriesSharedKey) {
            const existing = sharedMap.get(w.seriesSharedKey);
            if (existing) {
              existing.presentInCount += 1;
            } else {
              sharedMap.set(w.seriesSharedKey, {
                key: `shared:${w.seriesSharedKey}`,
                domain: 'world',
                itemId: w.id,
                sourceProjectId: book.id,
                sourceTitle: book.title,
                name: w.name,
                subtitle,
                meta,
                color: w.color || cat.color || '#10B981',
                sharedKey: w.seriesSharedKey,
                presentInCount: 1,
                secondary: w.subtype ?? '',
                tertiary: w.summary ?? '',
                extra: w.origin ?? '',
                isCustomCategory: cat.isCustom,
              });
            }
          } else {
            localRows.push({
              key: `local:${book.id}:${w.id}`,
              domain: 'world',
              itemId: w.id,
              sourceProjectId: book.id,
              sourceTitle: book.title,
              name: w.name,
              subtitle,
              meta,
              color: w.color || cat.color || '#10B981',
              presentInCount: 1,
              secondary: w.subtype ?? '',
              tertiary: w.summary ?? '',
              extra: w.origin ?? '',
              isCustomCategory: cat.isCustom,
            });
          }
        }
      } else if (activeDomain === 'calendars') {
        for (const cal of book.calendars ?? []) {
          const monthCount = cal.eras.reduce((sum, e) => sum + e.months.length, 0);
          const subtitle = `${cal.eras.length} era${cal.eras.length === 1 ? '' : 's'} · ${monthCount} month${monthCount === 1 ? '' : 's'}`;
          const meta = cal.description?.trim() || 'Custom calendar system';
          if (cal.seriesSharedKey) {
            const existing = sharedMap.get(cal.seriesSharedKey);
            if (existing) {
              existing.presentInCount += 1;
            } else {
              sharedMap.set(cal.seriesSharedKey, {
                key: `shared:${cal.seriesSharedKey}`,
                domain: 'calendars',
                itemId: cal.id,
                sourceProjectId: book.id,
                sourceTitle: book.title,
                name: cal.name,
                subtitle,
                meta,
                color: '#F59E0B',
                sharedKey: cal.seriesSharedKey,
                presentInCount: 1,
                secondary: cal.description ?? '',
              });
            }
          } else {
            localRows.push({
              key: `local:${book.id}:${cal.id}`,
              domain: 'calendars',
              itemId: cal.id,
              sourceProjectId: book.id,
              sourceTitle: book.title,
              name: cal.name,
              subtitle,
              meta,
              color: '#F59E0B',
              presentInCount: 1,
              secondary: cal.description ?? '',
            });
          }
        }
      } else if (activeDomain === 'maps') {
        for (const m of book.maps ?? []) {
          const subtitle = `${m.locations.length} pin${m.locations.length === 1 ? '' : 's'} · ${m.events?.length ?? 0} event${(m.events?.length ?? 0) === 1 ? '' : 's'} · ${m.paths.length} journey${m.paths.length === 1 ? '' : 's'}`;
          const meta = m.description?.trim() || (m.calendarId ? 'Linked to custom calendar' : `Map in ${book.title}`);
          if (m.seriesSharedKey) {
            const existing = sharedMap.get(m.seriesSharedKey);
            if (existing) {
              existing.presentInCount += 1;
            } else {
              sharedMap.set(m.seriesSharedKey, {
                key: `shared:${m.seriesSharedKey}`,
                domain: 'maps',
                itemId: m.id,
                sourceProjectId: book.id,
                sourceTitle: book.title,
                name: m.name,
                subtitle,
                meta,
                color: '#EA580C',
                sharedKey: m.seriesSharedKey,
                presentInCount: 1,
                secondary: m.description ?? '',
              });
            }
          } else {
            localRows.push({
              key: `local:${book.id}:${m.id}`,
              domain: 'maps',
              itemId: m.id,
              sourceProjectId: book.id,
              sourceTitle: book.title,
              name: m.name,
              subtitle,
              meta,
              color: '#EA580C',
              presentInCount: 1,
              secondary: m.description ?? '',
            });
          }
        }
      } else {
        for (const tl of book.timelines ?? []) {
          const subtitle = `${tl.events.length} event${tl.events.length === 1 ? '' : 's'} · ${tl.periods.length} period${tl.periods.length === 1 ? '' : 's'}`;
          const meta = tl.description?.trim() || `Timeline in ${book.title}`;
          if (tl.seriesSharedKey) {
            const existing = sharedMap.get(tl.seriesSharedKey);
            if (existing) {
              existing.presentInCount += 1;
            } else {
              sharedMap.set(tl.seriesSharedKey, {
                key: `shared:${tl.seriesSharedKey}`,
                domain: 'timelines',
                itemId: tl.id,
                sourceProjectId: book.id,
                sourceTitle: book.title,
                name: tl.name,
                subtitle,
                meta,
                color: '#E11D48',
                sharedKey: tl.seriesSharedKey,
                presentInCount: 1,
                secondary: tl.description ?? '',
              });
            }
          } else {
            localRows.push({
              key: `local:${book.id}:${tl.id}`,
              domain: 'timelines',
              itemId: tl.id,
              sourceProjectId: book.id,
              sourceTitle: book.title,
              name: tl.name,
              subtitle,
              meta,
              color: '#E11D48',
              presentInCount: 1,
              secondary: tl.description ?? '',
            });
          }
        }
      }
    }

    return [...Array.from(sharedMap.values()), ...localRows];
  }, [activeCluster, activeDomain, activeProjectId]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return domainRows.filter((row) => {
      if (filterMode === 'shared' && !row.sharedKey) return false;
      if (filterMode === 'local' && row.sharedKey) return false;
      if (!row.sharedKey && sourceFilterId !== 'all' && row.sourceProjectId !== sourceFilterId) {
        return false;
      }
      if (q && !`${row.name} ${row.subtitle} ${row.meta} ${row.sourceTitle}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [domainRows, filterMode, query, sourceFilterId]);

  const shareableLocalInTab = useMemo(
    () =>
      filteredRows.filter(
        (r) => !r.sharedKey && (sourceFilterId === 'all' || r.sourceProjectId === sourceFilterId)
      ),
    [filteredRows, sourceFilterId]
  );

  if (!open || typeof document === 'undefined') return null;

  const currentDomainMeta = DOMAIN_META.find((d) => d.id === activeDomain)!;
  const isMultiBook = (activeCluster?.books.length ?? 0) > 1;

  const handleApplySeriesName = (nextName: string) => {
    setSeriesNameDraft(nextName);
    if (!activeCluster) return;
    for (const book of activeCluster.books) {
      onUpdateSeriesName(book.id, nextName);
    }
  };

  const startQuickEdit = (row: UnifiedBibleRow) => {
    setConfirmRemoveKey(null);
    setEditingKey(row.key);
    setEditDraft({
      name: row.name,
      secondary: row.secondary ?? '',
      tertiary: row.tertiary ?? '',
      extra: row.extra ?? '',
    });
  };

  const submitQuickEdit = (row: UnifiedBibleRow) => {
    const trimmed = editDraft.name.trim();
    if (!trimmed) return;
    onQuickEditItem(row.sourceProjectId, row.domain, row.itemId, {
      ...editDraft,
      name: trimmed,
    });
    setEditingKey(null);
  };

  const handleShareAllVisible = () => {
    if (!activeCluster || shareableLocalInTab.length === 0) return;
    // Group by source project so each book shares its own items cleanly
    const byBook = new Map<string, string[]>();
    for (const row of shareableLocalInTab) {
      const list = byBook.get(row.sourceProjectId) ?? [];
      list.push(row.itemId);
      byBook.set(row.sourceProjectId, list);
    }
    for (const [sourceId, ids] of byBook.entries()) {
      onShareAllInTab(sourceId, activeDomain, ids);
    }
  };

  return createPortal(
    <div
      className="animate-glass-backdrop fixed inset-0 z-[80] flex items-center justify-center bg-black/45 p-3 sm:p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-bible-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-[28px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#5AC8FA]/15 dark:text-[#5AC8FA]">
              <BookMarked className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="series-bible-title"
                  className="truncate text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  Series Bible
                </h2>
                {isMultiBook && sharedCounts && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <RefreshCw className="h-2.5 w-2.5" />
                    Auto-sync active · {sharedCounts.total} shared
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                Keep characters, World DB lore, custom calendars, maps, and timelines automatically in sync across linked books.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {isMultiBook && seedBook && (
              <button
                type="button"
                onClick={() => onReconcileSeries(seedBook.id)}
                title="Re-sync all shared items across every book in this series"
                className="glass-btn px-3 py-1.5 text-xs font-medium"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync all</span>
              </button>
            )}
            {onOpenCarryOver && seedBook && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCarryOver(activeProjectId ?? seedBook.id);
                }}
                title="Do a one-time copy of chapter drafts or generator ideas"
                className="glass-btn px-3 py-1.5 text-xs font-medium"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Carry over notes</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Series Bible"
              className="glass-icon-btn h-8 w-8 shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-900/10 overflow-hidden dark:divide-white/10 lg:grid-cols-[290px_minmax(0,1fr)] lg:divide-x lg:divide-y-0">
          {/* Left Rail: Series selector + books in series + link more books */}
          <div className="flex max-h-56 min-h-0 flex-col overflow-y-auto p-4 lg:max-h-none">
            {clusters.length > 1 && (
              <div className="mb-4">
                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Your Series & Books
                </div>
                <div className="space-y-1">
                  {clusters.map((cluster) => {
                    const selected = activeCluster?.id === cluster.id;
                    const count = countSeriesSharedItems(cluster.books).total;
                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        onClick={() => {
                          setSelectedBookId(cluster.bookIds[0]);
                          setSourceFilterId('all');
                          setEditingKey(null);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition ${
                          selected
                            ? 'bg-[#007AFF]/12 text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#5AC8FA]'
                            : 'text-zinc-700 hover:bg-zinc-900/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.06]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold">{cluster.name}</div>
                          <div className="truncate text-[10px] opacity-75">
                            {cluster.books.length} {cluster.books.length === 1 ? 'book' : 'books'}
                            {count > 0 ? ` · ${count} shared` : ''}
                          </div>
                        </div>
                        {cluster.books.length > 1 && (
                          <Link2 className="h-3.5 w-3.5 shrink-0 opacity-75" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeCluster && seedBook && (
              <>
                <label className="mb-3 block text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Series Name
                  <input
                    type="text"
                    value={seriesNameDraft}
                    onChange={(e) => handleApplySeriesName(e.target.value)}
                    placeholder="e.g. The Saltwind Trilogy"
                    maxLength={80}
                    className="glass-input mt-1.5 w-full px-3 py-1.5 text-xs font-normal normal-case tracking-normal text-zinc-900 outline-none dark:text-zinc-100"
                  />
                </label>

                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Books in Series
                  </span>
                  <span className="text-[10.5px] text-zinc-400 tabular-nums">
                    {activeCluster.books.length}
                  </span>
                </div>

                <div className="mb-4 space-y-1.5">
                  {activeCluster.books.map((book) => (
                    <div
                      key={book.id}
                      className="flex items-center gap-2 rounded-xl border border-zinc-900/10 bg-white/60 p-2 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <ProjectCover
                        title={book.title}
                        coverUrl={book.coverUrl}
                        coverFrame={book.coverFrame}
                        accentColor={book.accentColor}
                        compact
                        className="h-9 w-6 shrink-0 rounded"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {book.title}
                        </div>
                        <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                          {book.id === activeProjectId ? 'Currently open' : book.status}
                        </div>
                      </div>
                      {activeCluster.books.length > 1 && book.id !== seedBook.id && (
                        <button
                          type="button"
                          onClick={() => onToggleLinkProject(seedBook.id, book.id)}
                          title={`Unlink ${book.title} from this series`}
                          aria-label={`Unlink ${book.title}`}
                          className="rounded-lg p-1 text-zinc-400 transition hover:bg-red-500/12 hover:text-red-600 dark:hover:text-red-400"
                        >
                          <Unlink className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {nameMatchSuggestions.length > 0 && (
                  <div className="mb-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-900 dark:text-amber-200">
                    <div className="mb-1.5 flex items-center gap-1 font-semibold">
                      <Sparkles className="h-3 w-3" />
                      Matching series name found
                    </div>
                    <div className="space-y-1">
                      {nameMatchSuggestions.map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => onToggleLinkProject(seedBook.id, b.id)}
                          className="flex w-full items-center justify-between rounded-lg bg-white/70 px-2 py-1 text-left font-medium transition hover:bg-white dark:bg-white/10 dark:hover:bg-white/15"
                        >
                          <span className="truncate">{b.title}</span>
                          <span className="shrink-0 text-[10px] font-semibold text-[#0058B8] dark:text-[#5AC8FA]">
                            Link
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {otherBooksOutsideCluster.length > 0 && (
                  <div>
                    <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Link Another Book
                    </div>
                    <div className="space-y-1">
                      {otherBooksOutsideCluster.map((book) => (
                        <div
                          key={book.id}
                          className="flex items-center gap-2 rounded-xl bg-zinc-900/[0.03] px-2 py-1.5 dark:bg-white/[0.03]"
                        >
                          <BookOpen className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                          <span className="min-w-0 flex-1 truncate text-xs text-zinc-700 dark:text-zinc-300">
                            {book.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => onToggleLinkProject(seedBook.id, book.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#007AFF] px-2 py-1 text-[10.5px] font-medium text-white transition hover:bg-[#0066D6]"
                          >
                            <Link2 className="h-3 w-3" />
                            Link
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Pane: Domain tabs + shared/book-only items */}
          <div className="flex min-h-0 flex-col overflow-hidden">
            {!activeCluster || projects.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
                <BookMarked className="mb-3 h-10 w-10 text-zinc-400" />
                <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                  No books yet
                </p>
                <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
                  Create at least two books in your library to link them into a shared Series Bible.
                </p>
              </div>
            ) : (
              <>
                {/* Top Controls */}
                <div className="shrink-0 space-y-2.5 border-b border-zinc-900/10 px-4 py-3 dark:border-white/10">
                  <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                    {DOMAIN_META.map(({id, label, Icon}) => {
                      const count = sharedCounts ? sharedCounts[id] : 0;
                      const active = activeDomain === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => {
                            setActiveDomain(id);
                            setEditingKey(null);
                            setConfirmRemoveKey(null);
                          }}
                          className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-[11.5px] font-medium transition ${
                            active
                              ? 'bg-[#007AFF] text-white shadow-sm'
                              : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1] dark:bg-white/[0.08] dark:text-zinc-300 dark:hover:bg-white/[0.14]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                          {count > 0 && (
                            <span
                              className={`rounded-full px-1.5 py-0 text-[10px] tabular-nums ${
                                active ? 'bg-white/25 text-white' : 'bg-zinc-900/10 dark:bg-white/15'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {!isMultiBook && (
                    <div className="flex items-center gap-2 rounded-xl border border-[#007AFF]/25 bg-[#007AFF]/8 px-3 py-2 text-xs text-zinc-700 dark:border-[#5AC8FA]/25 dark:bg-[#5AC8FA]/10 dark:text-zinc-200">
                      <Link2 className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                      <span>
                        Link another book on the left to enable live auto-sync across your series. You can still mark items below as ready to share now.
                      </span>
                    </div>
                  )}

                  {activeDomain === 'world' && customCategoriesAcrossCluster.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/8 px-3 py-2">
                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          Custom Categories:
                        </span>
                        {customCategoriesAcrossCluster.map((cat) => (
                          <span
                            key={cat.id}
                            className="inline-flex items-center gap-1 rounded-full bg-white/75 px-2 py-0.5 text-[10.5px] font-medium text-zinc-800 dark:bg-white/10 dark:text-zinc-100"
                          >
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{backgroundColor: cat.color}}
                            />
                            {cat.label}
                          </span>
                        ))}
                      </div>
                      {isMultiBook && seedBook && (
                        <button
                          type="button"
                          onClick={() => onSyncCustomCategories(seedBook.id)}
                          className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1 text-[10.5px] font-semibold text-white transition hover:bg-emerald-700"
                        >
                          Sync categories
                        </button>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative min-w-[180px] flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={`Search ${currentDomainMeta.label.toLowerCase()}...`}
                        className="glass-input w-full py-1.5 pl-8 pr-3 text-xs outline-none"
                      />
                    </div>

                    <div className="inline-flex rounded-xl bg-zinc-900/[0.06] p-0.5 text-[11px] font-medium dark:bg-white/[0.08]">
                      {(
                        [
                          {id: 'all', label: 'All'},
                          {id: 'shared', label: 'Auto-synced'},
                          {id: 'local', label: 'Book-only'},
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFilterMode(opt.id)}
                          className={`rounded-lg px-2.5 py-1 transition ${
                            filterMode === opt.id
                              ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                              : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {isMultiBook && filterMode !== 'shared' && (
                      <select
                        value={sourceFilterId}
                        onChange={(e) => setSourceFilterId(e.target.value)}
                        aria-label="Filter by book"
                        className="glass-input py-1.5 pl-2.5 pr-6 text-[11px] font-medium outline-none"
                      >
                        <option value="all">All books</option>
                        {activeCluster.books.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {shareableLocalInTab.length > 0 && (
                      <button
                        type="button"
                        onClick={handleShareAllVisible}
                        className="glass-btn px-2.5 py-1.5 text-[11px] font-semibold text-[#0058B8] dark:text-[#5AC8FA]"
                      >
                        Share all ({shareableLocalInTab.length})
                      </button>
                    )}
                  </div>
                </div>

                {/* Items List */}
                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                  {filteredRows.length === 0 ? (
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-900/15 py-12 text-center dark:border-white/15">
                      <currentDomainMeta.Icon className="mb-2 h-7 w-7 text-zinc-400" />
                      <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                        No matching {currentDomainMeta.label.toLowerCase()}
                      </p>
                      <p className="mt-1 max-w-xs text-[11px] text-zinc-500 dark:text-zinc-400">
                        {filterMode === 'shared'
                          ? `Switch to “All” or “Book-only” to share ${currentDomainMeta.label.toLowerCase()} into your Series Bible.`
                          : `Create ${currentDomainMeta.label.toLowerCase()} in any linked book and they will appear here to share.`}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredRows.map((row) => {
                        const isShared = Boolean(row.sharedKey);
                        const isEditing = editingKey === row.key;
                        const isConfirmingRemove = confirmRemoveKey === row.key;
                        return (
                          <div
                            key={row.key}
                            className={`rounded-2xl border p-3 transition ${
                              isShared
                                ? 'border-[#007AFF]/30 bg-[#007AFF]/[0.04] dark:border-[#5AC8FA]/25 dark:bg-[#5AC8FA]/[0.05]'
                                : 'border-zinc-900/10 bg-white/70 dark:border-white/10 dark:bg-white/[0.03]'
                            }`}
                          >
                            {isEditing ? (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0058B8] dark:text-[#5AC8FA]">
                                    Quick Edit {isShared ? '· Auto-syncs to all linked books' : ''}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setEditingKey(null)}
                                    className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-100"
                                  >
                                    <X className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={editDraft.name}
                                    onChange={(e) => setEditDraft((d) => ({...d, name: e.target.value}))}
                                    placeholder="Name"
                                    className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                  />
                                  {row.domain === 'characters' ? (
                                    <select
                                      value={editDraft.secondary || 'Supporting'}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({...d, secondary: e.target.value}))
                                      }
                                      className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                    >
                                      {CHAR_ROLES.map((role) => (
                                        <option key={role} value={role}>
                                          {role}
                                        </option>
                                      ))}
                                    </select>
                                  ) : row.domain === 'world' ? (
                                    <input
                                      type="text"
                                      value={editDraft.secondary ?? ''}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({...d, secondary: e.target.value}))
                                      }
                                      placeholder="Subtype"
                                      className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                    />
                                  ) : (
                                    <input
                                      type="text"
                                      value={editDraft.secondary ?? ''}
                                      onChange={(e) =>
                                        setEditDraft((d) => ({...d, secondary: e.target.value}))
                                      }
                                      placeholder="Description"
                                      className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                    />
                                  )}
                                  {row.domain === 'characters' && (
                                    <>
                                      <input
                                        type="text"
                                        value={editDraft.tertiary ?? ''}
                                        onChange={(e) =>
                                          setEditDraft((d) => ({...d, tertiary: e.target.value}))
                                        }
                                        placeholder="Faction"
                                        className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                      />
                                      <input
                                        type="text"
                                        value={editDraft.extra ?? ''}
                                        onChange={(e) =>
                                          setEditDraft((d) => ({...d, extra: e.target.value}))
                                        }
                                        placeholder="Status (e.g. Alive, Missing)"
                                        className="glass-input px-2.5 py-1.5 text-xs outline-none"
                                      />
                                    </>
                                  )}
                                  {row.domain === 'world' && (
                                    <>
                                      <input
                                        type="text"
                                        value={editDraft.tertiary ?? ''}
                                        onChange={(e) =>
                                          setEditDraft((d) => ({...d, tertiary: e.target.value}))
                                        }
                                        placeholder="Short summary"
                                        className="glass-input px-2.5 py-1.5 text-xs outline-none sm:col-span-2"
                                      />
                                      <input
                                        type="text"
                                        value={editDraft.extra ?? ''}
                                        onChange={(e) =>
                                          setEditDraft((d) => ({...d, extra: e.target.value}))
                                        }
                                        placeholder="Origin"
                                        className="glass-input px-2.5 py-1.5 text-xs outline-none sm:col-span-2"
                                      />
                                    </>
                                  )}
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingKey(null)}
                                    className="glass-btn px-3 py-1 text-[11px] font-medium"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => submitQuickEdit(row)}
                                    className="glass-btn-primary inline-flex items-center gap-1 px-3 py-1 text-[11px] font-medium"
                                  >
                                    <Check className="h-3 w-3" />
                                    Save {isShared ? '& Sync' : ''}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center gap-3">
                                <span
                                  className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/60 dark:ring-zinc-900"
                                  style={{backgroundColor: row.color}}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                                      {row.name}
                                    </span>
                                    {isShared ? (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                        <RefreshCw className="h-2.5 w-2.5" />
                                        Synced {row.presentInCount}/{activeCluster.books.length}
                                      </span>
                                    ) : (
                                      <span className="rounded-full bg-zinc-900/[0.07] px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:bg-white/[0.1] dark:text-zinc-300">
                                        {row.sourceTitle}
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-0.5 truncate text-[11px] text-zinc-600 dark:text-zinc-300">
                                    {row.subtitle}
                                  </div>
                                  {row.meta && (
                                    <div className="mt-0.5 truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                                      {row.meta}
                                    </div>
                                  )}
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => startQuickEdit(row)}
                                    title="Quick edit"
                                    aria-label={`Quick edit ${row.name}`}
                                    className="glass-icon-btn h-7 w-7"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  {onJumpToSection && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onClose();
                                        onJumpToSection(row.sourceProjectId, currentDomainMeta.section);
                                      }}
                                      title={`Open in ${row.sourceTitle}`}
                                      aria-label={`Open ${row.name} in ${row.sourceTitle}`}
                                      className="glass-icon-btn h-7 w-7"
                                    >
                                      <ExternalLink className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                  {isShared && row.sharedKey && seedBook ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUnshareItem(seedBook.id, row.domain, row.sharedKey!)
                                        }
                                        title="Stop auto-syncing (keeps each book's copy intact)"
                                        className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                                      >
                                        <Unlink className="h-3 w-3" />
                                        Unshare
                                      </button>
                                      {isConfirmingRemove ? (
                                        <div className="inline-flex items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              onRemoveSharedItem(seedBook.id, row.domain, row.sharedKey!);
                                              setConfirmRemoveKey(null);
                                            }}
                                            className="rounded-lg bg-red-600 px-2 py-1 text-[10.5px] font-semibold text-white hover:bg-red-700"
                                          >
                                            Remove all
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setConfirmRemoveKey(null)}
                                            className="rounded-lg bg-zinc-900/[0.08] px-2 py-1 text-[10.5px] font-medium text-zinc-700 dark:bg-white/10 dark:text-zinc-200"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => setConfirmRemoveKey(row.key)}
                                          title="Remove shared item from all linked books"
                                          aria-label={`Remove ${row.name} from series`}
                                          className="glass-icon-btn h-7 w-7 hover:!text-red-600 dark:hover:!text-red-400"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      )}
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onShareItem(row.sourceProjectId, row.domain, row.itemId)
                                      }
                                      className="glass-btn-primary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                                    >
                                      <Link2 className="h-3 w-3" />
                                      Share to Series
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Footer */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-900/10 px-5 py-3 text-[11px] text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                  <span>
                    Edits to auto-synced items update across every linked book automatically. Each book stays 100% self-contained for exports and old saves.
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="glass-btn px-3.5 py-1.5 text-xs font-medium"
                  >
                    Done
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
