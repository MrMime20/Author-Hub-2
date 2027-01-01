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
  GitMerge,
  Laptop,
  Pause,
  X,
} from 'lucide-react';
import type {CodexNode, CodexState, Project} from '../types.ts';
import {collectNotesWithPath, countProjectWords, countWordStats, stripHtml} from '../utils/storage.ts';

type SyncChoice = 'local' | 'remote';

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
  onApplyMerged?: (mergedState: CodexState, mergedDictionaries?: unknown[]) => void;
  onDecideLater: () => void;
  onExportLocalBackup: () => void;
}

interface SentenceDiffChunk {
  kind: 'same' | 'added' | 'removed';
  text: string;
}

interface ChapterDiff {
  id: string;
  name: string;
  status: 'added-remote' | 'added-local' | 'modified';
  localWords: number;
  remoteWords: number;
  deltaRemote: number;
  chunks: SentenceDiffChunk[];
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
  localCalendars: number;
  remoteCalendars: number;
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

function parseMs(iso?: string): number {
  if (!iso) return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function splitSentences(html: string): string[] {
  const clean = stripHtml(html)
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (!clean) return [];
  const raw = clean
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  return raw.slice(0, 120); // cap for super fast diffing on massive chapters
}

/**
 * Compute exact added/removed sentence highlights comparing local (here) vs remote (Drive).
 * Uses a compact LCS algorithm over sentences so unchanged prose stays quiet.
 */
function diffSentences(localHtml: string, remoteHtml: string): SentenceDiffChunk[] {
  const a = splitSentences(localHtml);
  const b = splitSentences(remoteHtml);
  if (a.length === 0 && b.length === 0) return [];
  if (a.length === 0) return b.slice(0, 6).map((text) => ({kind: 'added', text}));
  if (b.length === 0) return a.slice(0, 6).map((text) => ({kind: 'removed', text}));

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({length: m + 1}, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const out: SentenceDiffChunk[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({kind: 'same', text: a[i]});
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({kind: 'removed', text: a[i]});
      i += 1;
    } else {
      out.push({kind: 'added', text: b[j]});
      j += 1;
    }
  }
  while (i < m) {
    out.push({kind: 'removed', text: a[i]});
    i += 1;
  }
  while (j < n) {
    out.push({kind: 'added', text: b[j]});
    j += 1;
  }

  // Keep changed sentences plus 1 sentence of nearby context
  const keep = new Set<number>();
  out.forEach((chunk, idx) => {
    if (chunk.kind !== 'same') {
      keep.add(idx);
      if (idx > 0) keep.add(idx - 1);
      if (idx + 1 < out.length) keep.add(idx + 1);
    }
  });
  return out.filter((_, idx) => keep.has(idx)).slice(0, 12);
}

function summarizeDictionaries(dicts: unknown[] | undefined): {langs: number; words: number} {
  if (!Array.isArray(dicts)) return {langs: 0, words: 0};
  let words = 0;
  for (const d of dicts) {
    if (d && typeof d === 'object' && Array.isArray((d as {words?: unknown}).words)) {
      words += (d as {words: unknown[]}).words.length;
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
        chunks: diffSentences('', r.node.content || ''),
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
        chunks: diffSentences(l.node.content || '', ''),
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
          chunks: diffSentences(lc, rc),
        });
      }
    }
  }

  return diffs.sort((a, b) => Math.abs(b.deltaRemote) - Math.abs(a.deltaRemote)).slice(0, 12);
}

/** Replace/insert chosen file nodes inside a project tree without corrupting folders. */
function applyChapterOverrides(
  baseNodes: CodexNode[],
  remoteProj: Project,
  useRemoteChapterIds: Set<string>
): CodexNode[] {
  const remoteFiles = new Map(
    collectNotesWithPath(remoteProj.nodes).map((n) => [n.node.id, n.node])
  );
  const visited = new Set<string>();

  const replaceTree = (nodes: CodexNode[]): CodexNode[] =>
    nodes.map((node) => {
      if (node.type === 'folder') {
        return {...node, children: replaceTree(node.children)};
      }
      visited.add(node.id);
      if (useRemoteChapterIds.has(node.id)) {
        const replacement = remoteFiles.get(node.id);
        if (replacement) return JSON.parse(JSON.stringify(replacement)) as CodexNode;
      }
      return node;
    });

  const updated = replaceTree(baseNodes);

  // Append any brand-new Drive-only chapters checked by the user
  const additions: CodexNode[] = [];
  for (const id of useRemoteChapterIds) {
    if (!visited.has(id)) {
      const rNode = remoteFiles.get(id);
      if (rNode) {
        additions.push(JSON.parse(JSON.stringify(rNode)) as CodexNode);
      }
    }
  }
  return additions.length > 0 ? [...updated, ...additions] : updated;
}

function mergeDictionaries(
  localDicts: unknown[] | undefined,
  remoteDicts: unknown[] | undefined
): unknown[] | undefined {
  const hasL = Array.isArray(localDicts) && localDicts.length > 0;
  const hasR = Array.isArray(remoteDicts) && remoteDicts.length > 0;
  if (!hasL && !hasR) return undefined;
  if (!hasL) return remoteDicts;
  if (!hasR) return localDicts;

  const byId = new Map<string, unknown>();
  for (const item of remoteDicts!) {
    const id = item && typeof item === 'object' ? (item as {id?: string}).id : undefined;
    if (id) byId.set(id, item);
  }
  for (const item of localDicts!) {
    const id = item && typeof item === 'object' ? (item as {id?: string}).id : undefined;
    if (id && !byId.has(id)) byId.set(id, item);
    else if (id) byId.set(id, item); // keep local version if both have same dictionary ID
  }
  return Array.from(byId.values());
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
  onApplyMerged,
  onDecideLater,
  onExportLocalBackup,
}: DriveSyncConflictModalProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [showIdentical, setShowIdentical] = useState(false);
  // Per-book selection ('local' = keep this device, 'remote' = pull from Drive)
  const [bookChoices, setBookChoices] = useState<Record<string, SyncChoice>>({});
  // Per-chapter overrides keyed by `${projectId}:${chapterId}`
  const [chapterChoices, setChapterChoices] = useState<Record<string, SyncChoice>>({});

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
    let localTotalCals = 0;
    let remoteTotalCals = 0;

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
      const lcal = lp?.calendars?.length ?? 0;
      const rcal = rp?.calendars?.length ?? 0;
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
      localTotalCals += lcal;
      remoteTotalCals += rcal;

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
          localCalendars: 0,
          remoteCalendars: rcal,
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
          localCalendars: lcal,
          remoteCalendars: 0,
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
          lcal !== rcal ||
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
          localCalendars: lcal,
          remoteCalendars: rcal,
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
      localTotalCals,
      remoteTotalCals,
      localDict,
      remoteDict,
      dictChanged:
        localDict.langs !== remoteDict.langs || localDict.words !== remoteDict.words,
    };
  }, [localState, remoteState, localDictionaries, remoteDictionaries]);

  // Initialize Smart Merge defaults every time the dialog opens
  useEffect(() => {
    if (!open) return;
    const defaults: Record<string, SyncChoice> = {};
    for (const row of summary.rows) {
      if (row.status === 'only-remote' || row.status === 'remote-newer') {
        defaults[row.id] = 'remote';
      } else if (row.status === 'only-local' || row.status === 'local-newer') {
        defaults[row.id] = 'local';
      } else if (row.status === 'different') {
        defaults[row.id] = remoteIsNewer ? 'remote' : 'local';
      } else {
        defaults[row.id] = 'local';
      }
    }
    setBookChoices(defaults);
    setChapterChoices({});
    if (summary.changedRows.length > 0 && summary.changedRows.length <= 3) {
      setExpandedIds(
        new Set(summary.changedRows.filter((r) => r.chapterDiffs.length > 0).map((r) => r.id))
      );
    } else {
      setExpandedIds(new Set());
    }
    setShowIdentical(false);
  }, [open, remoteIsNewer, summary.rows, summary.changedRows]);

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

  const setBookChoice = (projectId: string, choice: SyncChoice) => {
    setBookChoices((prev) => ({...prev, [projectId]: choice}));
    // Clear chapter-level overrides for that book so the book-level switch feels crisp
    setChapterChoices((prev) => {
      const next: Record<string, SyncChoice> = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith(`${projectId}:`)) next[k] = v;
      }
      return next;
    });
  };

  const handleSmartMerge = () => {
    if (!onApplyMerged) return;
    const localMap = new Map(localState.projects.map((p) => [p.id, p]));
    const remoteMap = new Map(remoteState.projects.map((p) => [p.id, p]));
    const mergedProjects: Project[] = [];

    for (const row of summary.rows) {
      const choice: SyncChoice = bookChoices[row.id] ?? (row.status === 'only-remote' || row.status === 'remote-newer' ? 'remote' : 'local');
      const lp = localMap.get(row.id);
      const rp = remoteMap.get(row.id);

      if (rp && !lp) {
        if (choice === 'remote') {
          mergedProjects.push(JSON.parse(JSON.stringify(rp)) as Project);
        }
        continue;
      }
      if (lp && !rp) {
        if (choice === 'local') {
          mergedProjects.push(lp);
        }
        continue;
      }
      if (!lp || !rp) continue;

      // Both exist: start with chosen book base, then apply any per-chapter checkmarks
      const baseProj = JSON.parse(JSON.stringify(choice === 'remote' ? rp : lp)) as Project;
      const otherProj = choice === 'remote' ? lp : rp;
      const remoteChIds = new Set<string>();
      const localChIds = new Set<string>();

      for (const ch of row.chapterDiffs) {
        const key = `${row.id}:${ch.id}`;
        const chChoice = chapterChoices[key];
        if (chChoice === 'remote') remoteChIds.add(ch.id);
        else if (chChoice === 'local') localChIds.add(ch.id);
      }

      if (choice === 'local' && remoteChIds.size > 0) {
        baseProj.nodes = applyChapterOverrides(baseProj.nodes, rp, remoteChIds);
        baseProj.updatedAt = new Date().toISOString();
      } else if (choice === 'remote' && localChIds.size > 0) {
        baseProj.nodes = applyChapterOverrides(baseProj.nodes, otherProj, localChIds);
        baseProj.updatedAt = new Date().toISOString();
      }

      mergedProjects.push(baseProj);
    }

    const activeProjectId =
      mergedProjects.some((p) => p.id === localState.activeProjectId)
        ? localState.activeProjectId
        : mergedProjects[0]?.id ?? null;
    const activeProj = mergedProjects.find((p) => p.id === activeProjectId) ?? null;

    const mergedState: CodexState = {
      ...localState,
      activeProjectId,
      activeFile: activeProj?.activeFile ?? null,
      nodes: activeProj?.nodes ?? [],
      projects: mergedProjects,
    };
    const mergedDicts = mergeDictionaries(localDictionaries, remoteDictionaries);
    onApplyMerged(mergedState, mergedDicts);
  };

  const remotePickCount = summary.changedRows.filter((r) => bookChoices[r.id] === 'remote').length;
  const localPickCount = summary.changedRows.filter((r) => bookChoices[r.id] === 'local').length;

  const statusMeta: Record<ProjectDiffRow['status'], {label: string; cls: string}> = {
    'only-remote': {
      label: 'Only in Drive',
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
      label: 'Differs',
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
        aria-label="Compare Google Drive and this device"
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-white/20 bg-white/97 shadow-2xl dark:bg-zinc-900/97"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex min-w-0 items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300">
              {bothSidesHaveEdits ? <GitMerge className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <h3
                className="text-base font-bold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {bothSidesHaveEdits
                  ? 'Edits on both devices — pick what to keep'
                  : remoteIsNewer
                    ? 'Newer save found in Google Drive'
                    : 'Compare Google Drive & this device'}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-400">
                {bothSidesHaveEdits
                  ? 'Smart Merge pre-selected the newest copy of each book. Adjust any book or chapter below.'
                  : remoteIsNewer && Math.abs(timeDelta) > 60_000
                    ? `Drive appears newer by ${formatDeltaTime(timeDelta)}. Choose per book or take one whole copy.`
                    : 'Auto-sync is paused until you choose what to keep.'}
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

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Summary cards */}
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
                  <div className="text-[10px] text-zinc-500">notes</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.remoteTotalWords.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-zinc-500">words</div>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {summary.remoteTotalChars} characters · {summary.remoteTotalCals} calendars · {summary.remoteTotalWorld} lore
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
                  <div className="text-[10px] text-zinc-500">notes</div>
                </div>
                <div className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-black/25">
                  <div className="font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {summary.localTotalWords.toLocaleString()}
                  </div>
                  <div className="text-[10px] text-zinc-500">words</div>
                </div>
              </div>
              <div className="mt-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {summary.localTotalChars} characters · {summary.localTotalCals} calendars · {summary.localTotalWorld} lore
              </div>
            </div>
          </div>

          {/* Per-book choices & inline sentence highlight diff */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h4 className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                <BookOpen className="h-3.5 w-3.5" />
                Books that differ ({summary.changedRows.length})
              </h4>
              {summary.identicalCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowIdentical((v) => !v)}
                  className="cursor-pointer text-[11px] font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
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
                  : 'Both copies contain identical book content.'}
              </div>
            ) : (
              <div className="space-y-2">
                {visibleRows.map((row) => {
                  const meta = statusMeta[row.status];
                  const wordDelta = row.remoteWords - row.localWords;
                  const noteDelta = row.remoteNotes - row.localNotes;
                  const isExpanded = expandedIds.has(row.id);
                  const canExpand = row.chapterDiffs.length > 0;
                  const chosen = bookChoices[row.id] ?? 'local';

                  return (
                    <div
                      key={row.id}
                      className="overflow-hidden rounded-2xl border border-zinc-900/10 bg-white/80 dark:border-white/10 dark:bg-white/[0.04]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                        <button
                          type="button"
                          onClick={() => canExpand && toggleExpand(row.id)}
                          className={`flex min-w-0 flex-1 items-start gap-2.5 text-left ${
                            canExpand ? 'cursor-pointer' : 'cursor-default'
                          }`}
                        >
                          <span
                            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                            style={{backgroundColor: row.accentColor}}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                                {row.title}
                              </span>
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.cls}`}>
                                {meta.label}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10.5px] tabular-nums text-zinc-500 dark:text-zinc-400">
                              <span>
                                Drive {row.remoteWords.toLocaleString()}w · Here {row.localWords.toLocaleString()}w
                                {wordDelta !== 0 && (
                                  <strong
                                    className={`ml-1 ${
                                      wordDelta > 0
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-amber-700 dark:text-amber-300'
                                    }`}
                                  >
                                    ({wordDelta > 0 ? `+${wordDelta.toLocaleString()}` : wordDelta.toLocaleString()} in Drive)
                                  </strong>
                                )}
                              </span>
                              {noteDelta !== 0 && (
                                <span>{noteDelta > 0 ? `+${noteDelta}` : noteDelta} notes</span>
                              )}
                            </div>
                          </div>
                          {canExpand && (
                            <span className="mt-0.5 shrink-0 text-zinc-400">
                              {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </span>
                          )}
                        </button>

                        {/* Per-book sync choice */}
                        {row.status !== 'same' && (
                          <div className="flex shrink-0 rounded-xl bg-zinc-900/[0.06] p-0.5 text-[10.5px] dark:bg-white/[0.08]">
                            <button
                              type="button"
                              onClick={() => setBookChoice(row.id, 'local')}
                              className={`cursor-pointer rounded-lg px-2 py-1 font-medium transition ${
                                chosen === 'local'
                                  ? 'bg-sky-500 text-white shadow-sm'
                                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                              }`}
                            >
                              {row.status === 'only-remote' ? 'Skip' : 'Here'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setBookChoice(row.id, 'remote')}
                              className={`cursor-pointer rounded-lg px-2 py-1 font-medium transition ${
                                chosen === 'remote'
                                  ? 'bg-emerald-600 text-white shadow-sm'
                                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                              }`}
                            >
                              {row.status === 'only-local' ? 'Drop' : 'Drive'}
                            </button>
                          </div>
                        )}
                      </div>

                      {isExpanded && row.chapterDiffs.length > 0 && (
                        <div className="space-y-2.5 border-t border-zinc-900/8 bg-zinc-900/[0.02] px-4 py-3 dark:border-white/8 dark:bg-black/20">
                          {row.chapterDiffs.map((ch) => {
                            const chKey = `${row.id}:${ch.id}`;
                            const chEffective: SyncChoice = chapterChoices[chKey] ?? chosen;
                            return (
                              <div key={ch.id} className="space-y-1.5 text-[11px]">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex min-w-0 items-center gap-1.5 text-zinc-800 dark:text-zinc-100">
                                    <FileText className="h-3 w-3 shrink-0 text-zinc-400" />
                                    <span className="truncate font-semibold">{ch.name}</span>
                                    <span className="text-[10px] tabular-nums text-zinc-500">
                                      {ch.status === 'added-remote'
                                        ? `Only in Drive (${ch.remoteWords.toLocaleString()}w)`
                                        : ch.status === 'added-local'
                                          ? `Only here (${ch.localWords.toLocaleString()}w)`
                                          : ch.deltaRemote > 0
                                            ? `+${ch.deltaRemote.toLocaleString()}w in Drive`
                                            : ch.deltaRemote < 0
                                              ? `+${Math.abs(ch.deltaRemote).toLocaleString()}w here`
                                              : 'Edited'}
                                    </span>
                                  </span>

                                  <div className="flex shrink-0 items-center gap-1 text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setChapterChoices((prev) => ({...prev, [chKey]: 'local'}))
                                      }
                                      className={`cursor-pointer rounded-md px-1.5 py-0.5 font-medium transition ${
                                        chEffective === 'local'
                                          ? 'bg-sky-500/20 text-sky-800 ring-1 ring-sky-500/40 dark:text-sky-200'
                                          : 'text-zinc-500 hover:bg-zinc-900/[0.06] dark:hover:bg-white/10'
                                      }`}
                                    >
                                      Keep here
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setChapterChoices((prev) => ({...prev, [chKey]: 'remote'}))
                                      }
                                      className={`cursor-pointer rounded-md px-1.5 py-0.5 font-medium transition ${
                                        chEffective === 'remote'
                                          ? 'bg-emerald-500/20 text-emerald-800 ring-1 ring-emerald-500/40 dark:text-emerald-200'
                                          : 'text-zinc-500 hover:bg-zinc-900/[0.06] dark:hover:bg-white/10'
                                      }`}
                                    >
                                      Use Drive
                                    </button>
                                  </div>
                                </div>

                                {/* Inline sentence highlight diff */}
                                {ch.chunks.length > 0 && (
                                  <div className="space-y-1 rounded-xl border border-zinc-900/8 bg-white/80 p-2 text-[10.5px] leading-relaxed dark:border-white/8 dark:bg-zinc-900/60">
                                    {ch.chunks.map((chunk, cIdx) => (
                                      <div
                                        key={cIdx}
                                        className={
                                          chunk.kind === 'added'
                                            ? 'rounded-md bg-emerald-500/14 px-2 py-0.5 text-emerald-950 dark:bg-emerald-400/16 dark:text-emerald-100'
                                            : chunk.kind === 'removed'
                                              ? 'rounded-md bg-sky-500/12 px-2 py-0.5 text-sky-950 line-through decoration-sky-500/60 dark:bg-sky-400/14 dark:text-sky-100'
                                              : 'px-2 py-0.5 text-zinc-500 dark:text-zinc-400'
                                        }
                                      >
                                        <span className="mr-1.5 font-mono text-[9.5px] font-bold opacity-70">
                                          {chunk.kind === 'added' ? '+' : chunk.kind === 'removed' ? '−' : ' '}
                                        </span>
                                        {chunk.text}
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
              className="glass-btn px-3 py-1.5 text-[11px] font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              Safety copy
            </button>
            <button
              type="button"
              onClick={onDecideLater}
              className="glass-btn px-3 py-1.5 text-[11px] font-medium"
            >
              <Pause className="h-3.5 w-3.5" />
              Later
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onOverwriteRemote}
              title="Replace Google Drive with everything on this device"
              className="glass-btn px-3 py-1.5 text-[11px] font-medium"
            >
              <ArrowUpFromLine className="h-3 w-3" />
              All local
            </button>
            <button
              type="button"
              onClick={onLoadRemote}
              title="Replace this device with everything from Google Drive"
              className="glass-btn px-3 py-1.5 text-[11px] font-medium"
            >
              <ArrowDownToLine className="h-3 w-3" />
              All Drive
            </button>
            {onApplyMerged && summary.changedRows.length > 0 && (
              <button
                type="button"
                onClick={handleSmartMerge}
                className="glass-btn-primary px-4 py-1.5 text-xs font-semibold"
              >
                <GitMerge className="h-3.5 w-3.5" />
                Smart Merge ({localPickCount} here · {remotePickCount} Drive)
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
