import {useMemo, useState} from 'react';
import {
  BookMarked,
  BookOpen,
  Copy,
  Download,
  Image as ImageIcon,
  LayoutGrid,
  LayoutTemplate,
  Link2,
  List,
  Moon,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sun,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {Project} from '../types.ts';
import type {DriveSnapshotInfo} from '../utils/driveSync.ts';
import {
  countCodexTotals,
  countProjectWords,
  formatRelativeDate,
} from '../utils/storage.ts';
import {DriveSyncStatusPopover} from './DriveSyncStatusPopover.tsx';
import {ProjectCover} from './ProjectCover.tsx';

type SortOption = 'updated' | 'title' | 'words' | 'status';
type ViewMode = 'grid' | 'list';

interface DashboardProps {
  projects: Project[];
  isDark: boolean;
  driveSignedIn: boolean;
  driveBusy: boolean;
  driveStatus: string;
  onOpenProject: (id: string) => void;
  onCreateProject: () => void;
  onEditProject: (project: Project) => void;
  onDuplicateProject: (project: Project) => void;
  onShareProject: (project: Project) => void;
  onLinkSeries: (project: Project) => void;
  onTogglePinProject: (id: string) => void;
  onDeleteProject: (project: Project) => void;
  onToggleTheme: () => void;
  onOpenWallpaper: () => void;
  onExportBackup: () => void;
  onTriggerImport: () => void;
  onGoogleAuthClick: () => void;
  onManualDriveSync: () => void;
  onCompareDrive?: () => void;
  onSaveCloudSnapshot?: () => Promise<void>;
  onRestoreCloudSnapshot?: (snapshot: DriveSnapshotInfo) => Promise<void>;
  onOpenTemplates?: () => void;
  onOpenSeriesBible?: () => void;
}

const STATUS_ORDER: Record<string, number> = {
  Drafting: 0,
  Outlining: 1,
  Revising: 2,
  Complete: 3,
};

export function Dashboard({
  projects,
  isDark,
  driveSignedIn,
  driveBusy,
  driveStatus,
  onOpenProject,
  onCreateProject,
  onEditProject,
  onDuplicateProject,
  onShareProject,
  onLinkSeries,
  onTogglePinProject,
  onDeleteProject,
  onToggleTheme,
  onOpenWallpaper,
  onExportBackup,
  onTriggerImport,
  onGoogleAuthClick,
  onManualDriveSync,
  onCompareDrive,
  onSaveCloudSnapshot,
  onRestoreCloudSnapshot,
  onOpenTemplates,
  onOpenSeriesBible,
}: DashboardProps) {
  const [query, setQuery] = useState('');
  const [selectedShelf, setSelectedShelf] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');

  const statsMap = useMemo(() => {
    const map = new Map<string, {notes: number; words: number}>();
    for (const proj of projects) {
      map.set(proj.id, {
        notes: countCodexTotals(proj.nodes).notes,
        words: countProjectWords(proj.nodes),
      });
    }
    return map;
  }, [projects]);

  const totals = useMemo(() => {
    let notes = 0;
    let words = 0;
    for (const stat of statsMap.values()) {
      notes += stat.notes;
      words += stat.words;
    }
    return {books: projects.length, notes, words};
  }, [projects.length, statsMap]);

  const shelves = useMemo(() => {
    const cats = new Set<string>();
    for (const proj of projects) {
      if (proj.category.trim()) cats.add(proj.category.trim());
    }
    const sortedCats = Array.from(cats).sort((a, b) => a.localeCompare(b));
    const hasPinned = projects.some((p) => p.pinned);
    return hasPinned ? ['All', 'Pinned', ...sortedCats] : ['All', ...sortedCats];
  }, [projects]);

  const effectiveShelf = shelves.includes(selectedShelf) ? selectedShelf : 'All';

  const visibleProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = projects.filter((proj) => {
      if (effectiveShelf === 'Pinned' && !proj.pinned) return false;
      if (effectiveShelf !== 'All' && effectiveShelf !== 'Pinned' && proj.category !== effectiveShelf) {
        return false;
      }
      if (!q) return true;
      return (
        proj.title.toLowerCase().includes(q) ||
        (proj.subtitle ?? '').toLowerCase().includes(q) ||
        proj.category.toLowerCase().includes(q) ||
        proj.status.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      // Keep pinned books surfaced first when browsing by recent activity
      if (sortBy === 'updated' && Boolean(a.pinned) !== Boolean(b.pinned)) {
        return a.pinned ? -1 : 1;
      }
      switch (sortBy) {
        case 'title':
          return a.title.localeCompare(b.title);
        case 'words':
          return (statsMap.get(b.id)?.words ?? 0) - (statsMap.get(a.id)?.words ?? 0);
        case 'status':
          return (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9);
        case 'updated':
        default:
          return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
    });
  }, [projects, effectiveShelf, query, sortBy, statsMap]);

  return (
    <div className="animate-glass-panel flex h-full w-full flex-col gap-3">
      {/* Floating Liquid Glass Dashboard Header */}
      <header
        data-lg-surface
        className="glass-panel glass-panel-pill flex h-14 shrink-0 items-center justify-between gap-2 px-3 sm:gap-4 sm:px-5"
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b from-[#1b8fff] to-[#0071e3] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_12px_-3px_rgba(0,113,227,0.55)]">
            <BookOpen className="h-3.5 w-3.5" />
          </span>
          <h1
            className="truncate whitespace-nowrap text-[16px] font-semibold tracking-tight text-zinc-900 sm:text-[18px] dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            Author Hub 2
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            title="Download a JSON backup of your library"
            aria-label="Export backup"
            className="glass-btn px-2.5 py-1.5 text-xs font-medium sm:px-3"
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Export</span>
          </button>
          <button
            type="button"
            onClick={onTriggerImport}
            title="Restore from a JSON backup file"
            aria-label="Import backup"
            className="glass-btn px-2.5 py-1.5 text-xs font-medium sm:px-3"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Import</span>
          </button>
          <button
            type="button"
            onClick={onGoogleAuthClick}
            disabled={driveBusy}
            title={driveStatus}
            className="glass-btn px-2.5 py-1.5 text-xs font-medium sm:px-3"
          >
            {driveBusy ? '...' : driveSignedIn ? 'Sign out' : 'Drive'}
          </button>
          {driveSignedIn && (
            <button
              type="button"
              onClick={onManualDriveSync}
              disabled={driveBusy}
              title="Sync now"
              aria-label="Sync now"
              className="glass-icon-btn h-8 w-8"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${driveBusy ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenWallpaper}
            title="Background & appearance"
            aria-label="Background and appearance"
            className="glass-icon-btn h-8 w-8"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="glass-icon-btn h-8 w-8"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          {onOpenSeriesBible && (
            <button
              type="button"
              onClick={onOpenSeriesBible}
              title="Open Series Bible — auto-sync characters, lore, calendars, maps, and timelines across linked books"
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              <BookMarked className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Series Bible</span>
            </button>
          )}
          {onOpenTemplates && (
            <button
              type="button"
              onClick={onOpenTemplates}
              title="Start from a book, character, or lore template"
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              <LayoutTemplate className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Templates</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateProject}
            className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            New Book
          </button>
        </div>
      </header>

      {/* Main Bookshelf Liquid Glass Canvas */}
      <main
        data-lg-surface
        className="glass-panel flex min-h-0 flex-1 flex-col overflow-hidden"
      >
        {/* Top shelf intro & controls */}
        <div className="shrink-0 border-b border-white/35 px-6 pb-4 pt-6 dark:border-white/10">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2
                  className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  Your Library
                </h2>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-600 tabular-nums dark:text-zinc-300/80">
                  <span>
                    {totals.books} {totals.books === 1 ? 'book' : 'books'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {totals.notes} {totals.notes === 1 ? 'note' : 'notes'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{totals.words.toLocaleString()} words</span>
                  <span aria-hidden="true">·</span>
                  <DriveSyncStatusPopover
                    statusLabel={driveStatus}
                    connected={driveSignedIn}
                    syncing={driveBusy}
                    hasError={/fail|error|couldn't|could not/i.test(driveStatus)}
                    projects={projects}
                    onSyncNow={driveSignedIn ? onManualDriveSync : undefined}
                    onCompareDrive={driveSignedIn ? onCompareDrive : undefined}
                    onSaveCloudSnapshot={driveSignedIn ? onSaveCloudSnapshot : undefined}
                    onRestoreCloudSnapshot={driveSignedIn ? onRestoreCloudSnapshot : undefined}
                    onExportBackup={onExportBackup}
                    placement="bottom"
                    variant="dashboard"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-56 sm:w-64">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter books..."
                    aria-label="Filter books"
                    className="glass-input w-full py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear book filter"
                      className="glass-icon-btn absolute right-1.5 top-1/2 h-5 w-5 -translate-y-1/2"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  aria-label="Sort books"
                  className="glass-input cursor-pointer px-3 py-1.5 text-xs font-medium text-zinc-800 outline-none dark:text-zinc-100"
                >
                  <option value="updated" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    Recent
                  </option>
                  <option value="title" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    Title A–Z
                  </option>
                  <option value="words" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    Word count
                  </option>
                  <option value="status" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    Status
                  </option>
                </select>

                <div className="flex items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.07]">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    title="Grid view"
                    aria-label="Grid view"
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                      viewMode === 'grid'
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                    }`}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    title="List view"
                    aria-label="List view"
                    className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                      viewMode === 'list'
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/18 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                    }`}
                  >
                    <List className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive shelf / genre tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {shelves.map((shelf) => {
                const active = effectiveShelf === shelf;
                return (
                  <button
                    key={shelf}
                    type="button"
                    onClick={() => setSelectedShelf(shelf)}
                    className={`whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-all ${
                      active
                        ? 'bg-white/85 text-zinc-950 shadow-sm dark:bg-white/18 dark:text-white'
                        : 'text-zinc-600 hover:bg-zinc-900/[0.05] hover:text-zinc-900 dark:text-zinc-300/80 dark:hover:bg-white/[0.08] dark:hover:text-white'
                    }`}
                  >
                    {shelf}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Scrollable bookshelf grid or list */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
          <div className="mx-auto w-full max-w-6xl">
            {visibleProjects.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
                  <BookOpen className="h-6 w-6" />
                </span>
                <h3
                  className="mt-4 text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                  style={{fontFamily: 'var(--font-display)'}}
                >
                  {projects.length === 0 ? 'Your shelf is empty' : 'No matching books'}
                </h3>
                <p className="mt-1 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
                  {projects.length === 0
                    ? 'Create your first book or project to organize chapters, characters, and worldbuilding.'
                    : 'Try clearing your search or switching shelf filters.'}
                </p>
                {projects.length === 0 ? (
                  <button
                    type="button"
                    onClick={onCreateProject}
                    className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
                  >
                    <Plus className="h-4 w-4" />
                    New Book
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setSelectedShelf('All');
                    }}
                    className="glass-btn mt-5 px-4 py-2 text-xs font-medium"
                  >
                    Reset filters
                  </button>
                )}
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleProjects.map((project) => {
                  const stat = statsMap.get(project.id) ?? {notes: 0, words: 0};
                  return (
                    <article
                      key={project.id}
                      onClick={() => onOpenProject(project.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenProject(project.id);
                        }
                      }}
                      role="button"
                      tabIndex={0}
                      className="project-card group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-white/48 bg-white/48 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/64 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] dark:border-white/12 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                    >
                      {/* Cover image */}
                      <div className="relative p-3 pb-0">
                        <div className="relative overflow-hidden rounded-xl shadow-[0_12px_24px_-12px_rgba(15,23,42,0.45)]">
                          <ProjectCover
                            title={project.title}
                            coverUrl={project.coverUrl}
                            coverFrame={project.coverFrame}
                            accentColor={project.accentColor}
                            className="aspect-[3/4] w-full group-hover:[&>img]:scale-[1.03]"
                          />

                          {/* Hover actions */}
                          <div
                            className="absolute right-2 top-2 flex items-center gap-1 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => onTogglePinProject(project.id)}
                              title={project.pinned ? 'Unpin book' : 'Pin book'}
                              aria-label={project.pinned ? `Unpin ${project.title}` : `Pin ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/72"
                            >
                              <Pin className={`h-3.5 w-3.5 ${project.pinned ? 'fill-current' : ''}`} />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditProject(project)}
                              title="Edit book details"
                              aria-label={`Edit ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/72"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onShareProject(project)}
                              title="Share reader link or export book JSON"
                              aria-label={`Share ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/72"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onLinkSeries(project)}
                              title="Link books in a series & carry over items"
                              aria-label={`Series links for ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/72"
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateProject(project)}
                              title="Duplicate book"
                              aria-label={`Duplicate ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-black/72"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteProject(project)}
                              title="Delete book"
                              aria-label={`Delete ${project.title}`}
                              className="flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md transition-colors hover:bg-red-600/85"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Clean unboxed metadata */}
                      <div className="flex flex-1 flex-col p-4 pt-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3
                            className="line-clamp-1 text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                            style={{fontFamily: 'var(--font-display)'}}
                          >
                            {project.title}
                          </h3>
                          {project.pinned && (
                            <Pin
                              aria-label="Pinned"
                              className="mt-1 h-3.5 w-3.5 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]"
                            />
                          )}
                        </div>
                        {project.subtitle && (
                          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300/75">
                            {project.subtitle}
                          </p>
                        )}
                        {(project.seriesName || (project.linkedProjectIds?.length ?? 0) > 0) && (
                          <div className="mt-1.5 flex items-center gap-1 text-[10.5px] font-medium text-[#0058B8] dark:text-[#7DD3FC]">
                            <Link2 className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {project.seriesName || `${project.linkedProjectIds!.length} linked`}
                            </span>
                          </div>
                        )}
                        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11.5px] text-zinc-600 tabular-nums dark:text-zinc-300/75">
                          <span>{project.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{project.status}</span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500 tabular-nums dark:text-zinc-400">
                          <span>
                            {stat.notes} {stat.notes === 1 ? 'note' : 'notes'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{stat.words.toLocaleString()} words</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatRelativeDate(project.updatedAt)}</span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-zinc-900/[0.08] overflow-hidden rounded-2xl border border-white/48 bg-white/46 dark:divide-white/[0.08] dark:border-white/12 dark:bg-white/[0.05]">
                {visibleProjects.map((project) => {
                  const stat = statsMap.get(project.id) ?? {notes: 0, words: 0};
                  return (
                    <div
                      key={project.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => onOpenProject(project.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onOpenProject(project.id);
                        }
                      }}
                      className="group flex cursor-pointer items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-white/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF] dark:hover:bg-white/[0.06]"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <ProjectCover
                          title={project.title}
                          coverUrl={project.coverUrl}
                          coverFrame={project.coverFrame}
                          accentColor={project.accentColor}
                          compact
                          className="h-14 w-10 shrink-0 rounded-lg shadow-sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3
                              className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50"
                              style={{fontFamily: 'var(--font-display)'}}
                            >
                              {project.title}
                            </h3>
                            {project.pinned && (
                              <Pin className="h-3 w-3 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
                            )}
                          </div>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 truncate text-xs text-zinc-600 tabular-nums dark:text-zinc-300/75">
                            <span>{project.category}</span>
                            <span aria-hidden="true">·</span>
                            <span>{project.status}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {stat.notes} {stat.notes === 1 ? 'note' : 'notes'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{stat.words.toLocaleString()} words</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeDate(project.updatedAt)}</span>
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex shrink-0 items-center gap-1 opacity-75 transition-opacity group-hover:opacity-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onTogglePinProject(project.id)}
                          title={project.pinned ? 'Unpin book' : 'Pin book'}
                          aria-label={project.pinned ? `Unpin ${project.title}` : `Pin ${project.title}`}
                          className="tree-icon-btn h-7 w-7"
                        >
                          <Pin className={`h-3.5 w-3.5 ${project.pinned ? 'fill-current text-[#007AFF]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditProject(project)}
                          title="Edit book details"
                          aria-label={`Edit ${project.title}`}
                          className="tree-icon-btn h-7 w-7"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareProject(project)}
                          title="Share reader link or export book JSON"
                          aria-label={`Share ${project.title}`}
                          className="tree-icon-btn h-7 w-7"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onLinkSeries(project)}
                          title="Link books in a series & carry over items"
                          aria-label={`Series links for ${project.title}`}
                          className="tree-icon-btn h-7 w-7"
                        >
                          <Link2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(project)}
                          title="Duplicate book"
                          aria-label={`Duplicate ${project.title}`}
                          className="tree-icon-btn h-7 w-7"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteProject(project)}
                          title="Delete book"
                          aria-label={`Delete ${project.title}`}
                          className="tree-icon-btn tree-icon-btn-danger h-7 w-7"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
