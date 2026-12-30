import {useEffect, useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowUpFromLine,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  FileText,
  Laptop,
  Pause,
  X,
} from 'lucide-react';
import type {CodexState, Project} from '../types.ts';
import {collectNotesWithPath, countProjectWords, countWordStats, stripHtml} from '../utils/storage.ts';

export interface DriveSyncConflictModalProps {
  open: boolean;
  localState: CodexState;
  localDictionaries?: unknown[];
  remoteState: CodexState;
  remoteDictionaries?: unknown[];
  localMs: number;
  remoteMs: number;
  remoteModifiedMs: number;
  remoteIsNewer: boolean;
  onLoadRemote: () => void;
  onOverwriteRemote: () => void;
  onDecideLater: () => void;
  onExportLocalBackup: () => void;
}

interface ChapterDiff {
  id: string;
  name: string;
  status: 'added-remote' | 'added-local' | 'modified';
  localWords: number;
  remoteWords: number;
  deltaRemote: number;
}

interface ProjectDiffRow {
  id: string;
  title: string;
  accentColor: string;
  status: 'only-remote' | 'only-local' | 'remote-newer' | 'local-newer' | 'different' | 'same';
  localWords: number;
  remoteWords: number;
  localNotes: number;
  remoteNotes: number;
  localChars: number;
  remoteChars: number;
  localMaps: number;
  remoteMaps: number;
  localWorld: number;
  remoteWorld: number;
  localUpdatedMs: number;
  remoteUpdatedMs: number;
  chapterDiffs: ChapterDiff[];
}

function formatWhen(ms: number): string {
  if (!ms || ms <= 0) return 'Unknown time';
  return new Date(ms).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatDeltaTime(diffMs: number): string {
  const abs = Math.abs(diffMs);
  const mins = Math.round(abs / 60_000);
  if (mins < 1) return 'moments';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `${days}d ${hrs % 24}h`;
}

function summarizeDictionaries(dicts: unknown[] | undefined): {langs: number; words: number} {
  if (!Array.isArray(dicts)) return {langs: 0, words: 0};
  let words = 0;
  for (const d of dicts) {
    if (d && typeof d === 'object' && Array.isArray((d as {words?: unknown}).words)) {
      words += ((d as {words: unknown[]}).words).length;
    }
  }
  return {langs: dicts.length, words};
}

function buildChapterDiffs(localProj: Project, remoteProj: Project): ChapterDiff[] {
  const localNotes = collectNotesWithPath(localProj.nodes);
  const remoteNotes = collectNotesWithPath(remoteProj.nodes);
  const localMap = new Map(localNotes.map((n) => [n.node.id, n]));
  const remoteMap = new Map(remoteNotes.map((n) => [n.node.id, n]));
  const allIds = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);
  const diffs: ChapterDiff[] = [];

  for (const id of allIds) {
    const l = localMap.get(id);
    const r = remoteMap.get(id);
    if (r && !l) {
      const rw = countWordStats(stripHtml(r.node.content || '')).words;
      diffs.push({
        id,
        name: r.node.name || 'Untitled',
        status: 'added-remote',
        localWords: 0,
        remoteWords: rw,
        deltaRemote: rw,
      });
    } else if (l && !r) {
      const lw = countWordStats(stripHtml(l.node.content || '')).words;
      diffs.push({
        id,
        name: l.node.name || 'Untitled',
        status: 'added-local',
        localWords: lw,
        remoteWords: 0,
        deltaRemote: -lw,
      });
    } else if (l && r) {
      const lc = l.node.content || '';
      const rc = r.node.content || '';
      if (lc !== rc || (l.node.name || '') !== (r.node.name || '')) {
        const lw = countWordStats(stripHtml(lc)).words;
        const rw = countWordStats(stripHtml(rc)).words;
        diffs.push({
          id,
          name: r.node.name || l.node.name || 'Untitled',
          status: 'modified',
          localWords: lw,
          remoteWords: rw,
          deltaRemote: rw - lw,
        });
      }
    }
  }

  return diffs.sort((a, b) => Math.abs(b.deltaRemote) - Math.abs(a.deltaRemote)).slice(0, 12);
}

function parseMs(iso?: string): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function DriveSyncConflictModal({
  open,
  localState,
  localDictionaries,
  remoteState,
  remoteDictionaries,
  localMs,
  remoteMs,
  remoteModifiedMs,
  remoteIsNewer,
  onLoadRemote,
  onOverwriteRemote,
  onDecideLater,
  onExportLocalBackup,
}: DriveSyncConflictModalProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [showIdentical, setShowIdentical] = useState(false);

  const summary = useMemo(() => {
    const localMap = new Map(localState.projects.map((p) => [p.id, p]));
    const remoteMap = new Map(remoteState.projects.map((p) => [p.id, p]));
    const allIds = new Set<string>([...localMap.keys(), ...remoteMap.keys()]);

    let localTotalWords = 0;
    let remoteTotalWords = 0;
    let localTotalNotes = 0;
    let remoteTotalNotes = 0;
    let localTotalChars = 0;
    let remoteTotalChars = 0;
    let localTotalWorld = 0;
    let remoteTotalWorld = 0;

    const rows: ProjectDiffRow[] = [];

    for (const id of allIds) {
      const lp = localMap.get(id);
      const rp = remoteMap.get(id);

      const lw = lp ? countProjectWords(lp.nodes) : 0;
      const rw = rp ? countProjectWords(rp.nodes) : 0;
      const ln = lp ? collectNotesWithPath(lp.nodes).length : 0;
      const rn = rp ? collectNotesWithPath(rp.nodes).length : 0;
      const lc = lp?.characters?.length ?? 0;
      const rc = rp?.characters?.length ?? 0;
      const lm = lp?.maps?.length ?? 0;
      const rm = rp?.maps?.length ?? 0;
      const lwe = lp?.worldEntries?.length ?? 0;
      const rwe = rp?.worldEntries?.length ?? 0;
      const lMs = parseMs(lp?.updatedAt);
      const rMs = parseMs(rp?.updatedAt);

      localTotalWords += lw;
      remoteTotalWords += rw;
      localTotalNotes += ln;
      remoteTotalNotes += rn;
      localTotalChars += lc;
      remoteTotalChars += rc;
      localTotalWorld += lwe;
      remoteTotalWorld += rwe;

      if (rp && !lp) {
        rows.push({
          id,
          title: rp.title,
          accentColor: rp.accentColor,
          status: 'only-remote',
          localWords: 0,
          remoteWords: rw,
          localNotes: 0,
          remoteNotes: rn,
          localChars: 0,
          remoteChars: rc,
          localMaps: 0,
          remoteMaps: rm,
          localWorld: 0,
          remoteWorld: rwe,
          localUpdatedMs: 0,
          remoteUpdatedMs: rMs,
          chapterDiffs: [],
        });
      } else if (lp && !rp) {
        rows.push({
          id,
          title: lp.title,
          accentColor: lp.accentColor,
          status: 'only-local',
          localWords: lw,
          remoteWords: 0,
          localNotes: ln,
          remoteNotes: 0,
          localChars: lc,
          remoteChars: 0,
          localMaps: lm,
          remoteMaps: 0,
          localWorld: lwe,
          remoteWorld: 0,
          localUpdatedMs: lMs,
          remoteUpdatedMs: 0,
          chapterDiffs: [],
        });
      } else if (lp && rp) {
        const chapterDiffs = buildChapterDiffs(lp, rp);
        const metaChanged =
          lp.title !== rp.title ||
          lc !== rc ||
          lm !== rm ||
          lwe !== rwe ||
          (lp.timelines?.length ?? 0) !== (rp.timelines?.length ?? 0) ||
          (lp.mindMaps?.length ?? 0) !== (rp.mindMaps?.length ?? 0);
        const hasDiff = chapterDiffs.length > 0 || metaChanged;

        let status: ProjectDiffRow['status'] = 'same';
        if (hasDiff) {
          if (rMs > lMs + 2000) status = 'remote-newer';
          else if (lMs > rMs + 2000) status = 'local-newer';
          else status = 'different';
        }

        rows.push({
          id,
          title: rp.title || lp.title,
          accentColor: rp.accentColor || lp.accentColor,
          status,
          localWords: lw,
          remoteWords: rw,
          localNotes: ln,
          remoteNotes: rn,
          localChars: lc,
          remoteChars: rc,
          localMaps: lm,
          remoteMaps: rm,
          localWorld: lwe,
          remoteWorld: rwe,
          localUpdatedMs: lMs,
          remoteUpdatedMs: rMs,
          chapterDiffs,
        });
      }
    }

    const order: Record<ProjectDiffRow['status'], number> = {
      'only-remote': 0,
      'only-local': 1,
      'remote-newer': 2,
      'local-newer': 3,
      different: 4,
      same: 5,
    };
    rows.sort((a, b) => order[a.status] - order[b.status] || a.title.localeCompare(b.title));

    const localDict = summarizeDictionaries(localDictionaries);
    const remoteDict = summarizeDictionaries(remoteDictionaries);

    return {
      rows,
      changedRows: rows.filter((r) => r.status !== 'same'),
      identicalCount: rows.filter((r) => r.status === 'same').length,
      localTotalWords,
      remoteTotalWords,
      localTotalNotes,
      remoteTotalNotes,
      localTotalChars,
      remoteTotalChars,
      localTotalWorld,
      remoteTotalWorld,
      localDict,
      remoteDict,
      dictChanged:
        localDict.langs !== remoteDict.langs || localDict.words !== remoteDict.words,
    };
  }, [localState, remoteState, localDictionaries, remoteDictionaries]);

  // Auto-expand changed books if there are only 1–3 of them
  useEffect(() => {
    if (!open) return;
    if (summary.changedRows.length > 0 && summary.changedRows.length <= 3) {
      setExpandedIds(
        new Set(summary.changedRows.filter((r) => r.chapterDiffs.length > 0).map((r) => r.id))
      );
    } else {
      setExpandedIds(new Set());
    }
    setShowIdentical(false);
  }, [open, summary.changedRows.length]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDecideLater();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onDecideLater]);

  if (!open || typeof document === 'undefined') return null;

  const effectiveRemoteMs = Math.max(remoteMs, remoteModifiedMs);
  const timeDelta = effectiveRemoteMs - localMs;
  const bothSidesHaveEdits =
    summary.changedRows.some((r) => r.status === 'only-local' || r.status === 'local-newer') &&
    summary.changedRows.some((r) => r.status === 'only-remote' || r.status === 'remote-newer');

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const statusMeta: Record<
    ProjectDiffRow['status'],
    {label: string; cls: string}
  > = {
    'only-remote': {
      label: 'New in Drive',
      cls: 'border-emerald-500/30 bg-emerald-500/12 text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200',
    },
    'only-local': {
      label: 'Only on this device',
      cls: 'border-sky-500/30 bg-sky-500/12 text-sky-800 dark:border-sky-400/30 dark:bg-sky-400/15 dark:text-sky-200',
    },
    'remote-newer': {
      label: 'Newer in Drive',
      cls: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:border-emerald-400/25 dark:bg-emerald-400/12 dark:text-emerald-300',
    },
    'local-newer': {
      label: 'Newer here',
      cls: 'border-amber-500/30 bg-amber-500/12 text-amber-800 dark:border-amber-400/30 dark:bg-amber-400/14 dark:text-amber-300',
    },
    different: {
      label: 'Content differs',
      cls: 'border-violet-500/25 bg-violet-500/10 text-violet-700 dark:border-violet-400/25 dark:bg-violet-400/14 dark:text-violet-300',
    },
    same: {
      label: 'In sync',
      cls: 'border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:border-zinc-400/20 dark:bg-zinc-400/10 dark:text-zinc-300',
    },
  };

  const visibleRows = showIdentical ? summary.rows : summary.changedRows;

  const modal = (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[125] flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={onDecideLater}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Review Google Drive sync differences"
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/20 bg-white/95 shadow-2xl dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h3
                className="text-base font-bold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {bothSidesHaveEdits
                  ? 'Changes on both devices'
                  : remoteIsNewer
                    ? 'Newer save found in Google Drive'
                    : 'Compare Google Drive & this device'}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {bothSidesHaveEdits
                  ? 'Both Google Drive and this device have unique edits. Review the differences before choosing.'
                  : remoteIsNewer && Math.abs(timeDelta) > 60_000
                    ? `Drive appears newer by ${formatDeltaTime(timeDelta)}. Auto-sync is paused until you choose.`
                    : 'Auto-sync is paused so nothing gets overwritten by accident.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDecideLater}
            aria-label="Pause sync and close"
            className="glass-icon-btn h-8 w-8 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Diff Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Side-by-side summary cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div
              className={`rounded-2xl border p-3.5 ${
                remoteIsNewer && !bothSidesHaveEdits
                  ? 'border-emerald-500/35 bg-emerald-500/[0.07] dark:border-emerald-400/30 dark:bg-emerald-400/[0.09]'
                  : 'border-zinc-900/10 bg-zinc-900/[0.03] dark:border-white/10 dark:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-50">
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Google Drive
                </span>
                {remoteIsNewer && !bothSidesHaveEdits && (
                  <span className="rounded-full bg-emerald-500/18 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:bg-emerald-400/20 dark:text-emerald-200">
                    Newer
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {formatWhen(effectiveRemoteMs)}
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {remoteState.projects.length}
                  </div>
                  <div className="text-[10px] text-zinc-500">books</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.remoteTotalNotes}
                  </div>
                  <div className="text-[10px] text-zinc-500">chapters</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.remoteTotalWords.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-zinc-500">words</div>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {summary.remoteTotalChars} characters · {summary.remoteTotalWorld} lore · {summary.remoteDict.langs} dict ({summary.remoteDict.words}w)
              </div>
            </div>

            <div
              className={`rounded-2xl border p-3.5 ${
                !remoteIsNewer && !bothSidesHaveEdits
                  ? 'border-sky-500/35 bg-sky-500/[0.07] dark:border-sky-400/30 dark:bg-sky-400/[0.09]'
                  : 'border-zinc-900/10 bg-zinc-900/[0.03] dark:border-white/10 dark:bg-white/[0.04]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-zinc-900 dark:text-zinc-50">
                  <Laptop className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  This Device
                </span>
                {!remoteIsNewer && !bothSidesHaveEdits && localMs > effectiveRemoteMs + 2000 && (
                  <span className="rounded-full bg-sky-500/18 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-400/20 dark:text-sky-200">
                    Newer
                  </span>
                )}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {formatWhen(localMs)}
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2 text-center text-[11px]">
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {localState.projects.length}
                  </div>
                  <div className="text-[10px] text-zinc-500">books</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.localTotalNotes}
                  </div>
                  <div className="text-[10px] text-zinc-500">chapters</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.localTotalWords.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-zinc-500">words</div>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {summary.localTotalChars} characters · {summary.localTotalWorld} lore · {summary.localDict.langs} dict ({summary.localDict.words}w)
              </div>
            </div>
          </div>

          {/* Per-book differences */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <BookOpen className="h-3.5 w-3.5" />
                Differences by Book ({summary.changedRows.length})
              </h4>
              {summary.identicalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowIdentical((v) => !v)}
                  className="text-[11px] font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
                >
                  {showIdentical
                    ? 'Hide in-sync books'
                    : `Show ${summary.identicalCount} in-sync`}
                </button>
              )}
            </div>

            {visibleRows.length === 0 ? (
              <div className="rounded-2xl border border-zinc-900/8 bg-zinc-900/[0.025] px-4 py-4 text-center text-xs text-zinc-500 dark:border-white/10 dark:bg-white/[0.03] dark:text-zinc-400">
                {summary.dictChanged
                  ? 'All books match — only World Dictionaries differ between Drive and this device.'
                  : 'Both copies currently contain identical book content.'}
              </div>
            ) : (
              <div className="space-y-2">
                {visibleRows.map((row) => {
                  const meta = statusMeta[row.status];
                  const wordDelta = row.remoteWords - row.localWords;
                  const noteDelta = row.remoteNotes - row.localNotes;
                  const isExpanded = expandedIds.has(row.id);
                  const canExpand = row.chapterDiffs.length > 0;

                  return (
                    <div
                      key={row.id}
                      className="overflow-hidden rounded-2xl border border-zinc-900/10 bg-white/75 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <button
                        type="button"
                        onClick={() => canExpand && toggleExpand(row.id)}
                        className={`flex w-full items-start justify-between gap-3 px-3.5 py-2.5 text-left ${
                          canExpand ? 'cursor-pointer hover:bg-zinc-900/[0.025] dark:hover:bg-white/[0.04]' : 'cursor-default'
                        }`}
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{backgroundColor: row.accentColor}}
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                                {row.title}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.cls}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px] tabular-nums text-zinc-500 dark:text-zinc-400">
                              <span>
                                Drive {row.remoteWords.toLocaleString()}w · Here{' '}
                                {row.localWords.toLocaleString()}w
                                {wordDelta !== 0 && (
                                  <strong
                                    className={`ml-1 ${
                                      wordDelta > 0
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    ({wordDelta > 0 ? `+${wordDelta.toLocaleString()}` : wordDelta.toLocaleString()} on Drive)
                                  </strong>
                                )}
                              </span>
                              {noteDelta !== 0 && (
                                <span>
                                  {noteDelta > 0 ? `+${noteDelta}` : noteDelta} chapters
                                </span>
                              )}
                              {(row.localChars !== row.remoteChars ||
                                row.localWorld !== row.remoteWorld ||
                                row.localMaps !== row.remoteMaps) && (
                                <span>
                                  {row.remoteChars - row.localChars !== 0 &&
                                    `${row.remoteChars - row.localChars > 0 ? '+' : ''}${row.remoteChars - row.localChars} chars `}
                                  {row.remoteWorld - row.localWorld !== 0 &&
                                    `${row.remoteWorld - row.localWorld > 0 ? '+' : ''}${row.remoteWorld - row.localWorld} lore `}
                                  {row.remoteMaps - row.localMaps !== 0 &&
                                    `${row.remoteMaps - row.localMaps > 0 ? '+' : ''}${row.remoteMaps - row.localMaps} maps`}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        {canExpand && (
                          <span className="mt-1 shrink-0 text-zinc-400">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </span>
                        )}
                      </button>

                      {isExpanded && row.chapterDiffs.length > 0 && (
                        <div className="space-y-1 border-t border-zinc-900/8 bg-zinc-900/[0.02] px-4 py-2.5 dark:border-white/8 dark:bg-black/20">
                          {row.chapterDiffs.map((ch) => (
                            <div
                              key={ch.id}
                              className="flex items-center justify-between gap-2 text-[11px]"
                            >
                              <span className="flex min-w-0 items-center gap-1.5 text-zinc-700 dark:text-zinc-200">
                                <FileText className="h-3 w-3 shrink-0 text-zinc-400" />
                                <span className="truncate font-medium">{ch.name}</span>
                              </span>
                              <span className="shrink-0 tabular-nums text-[10.5px]">
                                {ch.status === 'added-remote' ? (
                                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                                    New in Drive (+{ch.remoteWords.toLocaleString()}w)
                                  </span>
                                ) : ch.status === 'added-local' ? (
                                  <span className="font-semibold text-sky-700 dark:text-sky-300">
                                    Only here ({ch.localWords.toLocaleString()}w)
                                  </span>
                                ) : ch.deltaRemote !== 0 ? (
                                  <span
                                    className={`font-semibold ${
                                      ch.deltaRemote > 0
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    {ch.deltaRemote > 0
                                      ? `+${ch.deltaRemote.toLocaleString()}w on Drive`
                                      : `${Math.abs(ch.deltaRemote).toLocaleString()}w more here`}
                                  </span>
                                ) : (
                                  <span className="text-zinc-500">Text edited</span>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex shrink-0 flex-col gap-2 border-t border-zinc-900/10 bg-zinc-900/[0.02] px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[0.02]">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onExportLocalBackup}
              className="glass-btn px-3 py-1.5 text-[11.5px] font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              Backup this device
            </button>
            <button
              type="button"
              onClick={onDecideLater}
              className="glass-btn px-3 py-1.5 text-[11.5px] font-medium"
            >
              <Pause className="h-3.5 w-3.5" />
              Decide later
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onOverwriteRemote}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                remoteIsNewer
                  ? 'border-amber-500/35 bg-amber-500/10 text-amber-800 hover:bg-amber-500/18 dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-200 dark:hover:bg-amber-400/20'
                  : 'glass-btn-primary border-transparent'
              }`}
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" />
              Keep local & overwrite
            </button>
            <button
              type="button"
              onClick={onLoadRemote}
              className={`inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                remoteIsNewer
                  ? 'glass-btn-primary'
                  : 'glass-btn'
              }`}
            >
              <ArrowDownToLine className="h-3.5 w-3.5" />
              Load from Drive
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
