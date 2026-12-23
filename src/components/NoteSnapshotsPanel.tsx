import {useMemo, useState} from 'react';
import {GitCompare, History, Plus, RotateCcw, Trash2, X} from 'lucide-react';
import type {NoteSnapshot} from '../types.ts';
import {formatRelativeDate, stripHtml} from '../utils/storage.ts';

interface NoteSnapshotsPanelProps {
  noteName: string;
  currentContent: string;
  currentWords: number;
  snapshots: NoteSnapshot[];
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: NoteSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onClose: () => void;
}

type DiffOp = {kind: 'same' | 'add' | 'del'; value: string};

function diffLines(oldText: string, newText: string): DiffOp[] {
  const toLines = (s: string) =>
    s
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

  const a = toLines(oldText);
  const b = toLines(newText);

  // Guard huge docs from O(n*m) memory spikes
  if (a.length * b.length > 40000) {
    const ops: DiffOp[] = [];
    const maxLen = Math.max(a.length, b.length);
    for (let i = 0; i < maxLen; i++) {
      if (a[i] === b[i]) ops.push({kind: 'same', value: a[i]});
      else {
        if (a[i] !== undefined) ops.push({kind: 'del', value: a[i]});
        if (b[i] !== undefined) ops.push({kind: 'add', value: b[i]});
      }
    }
    return ops;
  }

  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({length: m + 1}, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({kind: 'same', value: a[i]});
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({kind: 'del', value: a[i]});
      i++;
    } else {
      ops.push({kind: 'add', value: b[j]});
      j++;
    }
  }
  while (i < m) ops.push({kind: 'del', value: a[i++]});
  while (j < n) ops.push({kind: 'add', value: b[j++]});
  return ops;
}

export function NoteSnapshotsPanel({
  noteName,
  currentContent,
  currentWords,
  snapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onClose,
}: NoteSnapshotsPanelProps) {
  const [label, setLabel] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [diffSnap, setDiffSnap] = useState<NoteSnapshot | null>(null);

  const ordered = [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const diffOps = useMemo(() => {
    if (!diffSnap) return [];
    const oldText = stripHtml(diffSnap.content);
    const newText = stripHtml(currentContent);
    return diffLines(oldText, newText);
  }, [diffSnap, currentContent]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateSnapshot(label.trim());
    setLabel('');
  };

  return (
    <>
      <aside className="flex h-full w-72 shrink-0 flex-col border-l border-zinc-900/10 bg-white/78 sm:w-80 dark:border-white/10 dark:bg-zinc-950/72">
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-4 py-3 dark:border-white/10">
          <div className="flex min-w-0 items-center gap-2">
            <History className="h-4 w-4 shrink-0 text-[#007AFF] dark:text-[#5AC8FA]" />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                Version Snapshots
              </div>
              <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {noteName} · {currentWords.toLocaleString()} w now
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close snapshots"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <form
          onSubmit={handleSave}
          className="shrink-0 space-y-2 border-b border-zinc-900/10 p-3 dark:border-white/10"
        >
          <input
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Optional label (e.g. Before rewrite)"
            className="glass-input w-full px-2.5 py-1.5 text-xs outline-none"
          />
          <button
            type="submit"
            className="glass-btn-primary flex w-full items-center justify-center gap-1.5 py-1.5 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Save Snapshot
          </button>
        </form>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {ordered.length === 0 ? (
            <div className="animate-fade-slide-up py-10 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              No snapshots yet. Save a version before big edits so you can compare or restore it anytime.
            </div>
          ) : (
            <div className="space-y-2">
              {ordered.map((snap, idx) => {
                const expanded = previewId === snap.id;
                const excerpt = stripHtml(snap.content).replace(/\s+/g, ' ').trim();
                const delta = currentWords - snap.words;
                return (
                  <div
                    key={snap.id}
                    style={{animationDelay: `${Math.min(idx, 8) * 30}ms`}}
                    className="animate-card-in perf-card rounded-xl border border-zinc-900/8 bg-white/74 p-3 transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-sm dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewId(expanded ? null : snap.id)}
                      className="w-full text-left"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {snap.label}
                        </span>
                        <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-500 dark:text-zinc-400">
                          {snap.words.toLocaleString()} w
                        </span>
                      </div>
                      <div className="mt-0.5 flex items-center justify-between text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        <span>
                          {formatRelativeDate(snap.createdAt)} ·{' '}
                          {new Date(snap.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {delta !== 0 && (
                          <span
                            className={`tabular-nums font-medium ${
                              delta > 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {delta > 0 ? `+${delta}` : delta}w
                          </span>
                        )}
                      </div>
                    </button>
                    <div className="panel-collapse" data-open={expanded ? 'true' : 'false'}>
                      <div>
                        <p className="mt-2 max-h-28 overflow-y-auto rounded-lg bg-zinc-900/[0.04] p-2 text-[11px] leading-relaxed text-zinc-600 dark:bg-black/25 dark:text-zinc-300">
                          {excerpt || '(Empty note)'}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDiffSnap(snap)}
                        className="glass-btn px-2 py-1 text-[10.5px] font-medium"
                        title="Compare snapshot with current draft"
                      >
                        <GitCompare className="h-3 w-3" />
                        Diff
                      </button>
                      <button
                        type="button"
                        onClick={() => onRestoreSnapshot(snap)}
                        className="glass-btn px-2 py-1 text-[10.5px] font-medium"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Restore
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSnapshot(snap.id)}
                        aria-label="Delete snapshot"
                        className="glass-icon-btn h-6 w-6 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Side-by-side Diff Modal */}
      {diffSnap && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-[75] flex items-center justify-center bg-black/48 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Compare snapshot with current draft"
          onClick={() => setDiffSnap(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal flex max-h-[86vh] w-full max-w-4xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-2xl dark:border-white/18 dark:bg-zinc-900/95"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <GitCompare className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
                  <h3
                    className="truncate text-base font-semibold text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    Compare: {diffSnap.label}
                  </h3>
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Snapshot: {diffSnap.words.toLocaleString()}w · Current draft:{' '}
                  {currentWords.toLocaleString()}w (
                  {currentWords - diffSnap.words >= 0 ? '+' : ''}
                  {(currentWords - diffSnap.words).toLocaleString()}w)
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRestoreSnapshot(diffSnap);
                    setDiffSnap(null);
                  }}
                  className="glass-btn px-3 py-1.5 text-xs font-medium"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore this version
                </button>
                <button
                  type="button"
                  onClick={() => setDiffSnap(null)}
                  aria-label="Close diff view"
                  className="glass-icon-btn h-7 w-7"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-zinc-900/10 overflow-y-auto md:grid-cols-2 md:divide-x md:divide-y-0 dark:divide-white/10">
              {/* Left: Snapshot */}
              <div className="flex flex-col">
                <div className="sticky top-0 border-b border-zinc-900/10 bg-zinc-50/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 backdrop-blur dark:border-white/10 dark:bg-zinc-950/70 dark:text-zinc-400">
                  Saved Snapshot ({diffSnap.words.toLocaleString()}w)
                </div>
                <div className="space-y-1.5 p-4 font-serif text-[13px] leading-relaxed">
                  {diffOps.length === 0 ? (
                    <p className="text-xs italic text-zinc-400">No text in either version.</p>
                  ) : (
                    diffOps
                      .filter((op) => op.kind !== 'add')
                      .map((op, idx) => (
                        <p
                          key={`old-${idx}`}
                          className={`rounded-lg px-2.5 py-1 ${
                            op.kind === 'del'
                              ? 'bg-rose-500/15 text-rose-900 line-through decoration-rose-500/70 dark:bg-rose-500/20 dark:text-rose-200'
                              : 'text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {op.value}
                        </p>
                      ))
                  )}
                </div>
              </div>

              {/* Right: Current Draft */}
              <div className="flex flex-col">
                <div className="sticky top-0 border-b border-zinc-900/10 bg-zinc-50/90 px-4 py-2 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 backdrop-blur dark:border-white/10 dark:bg-zinc-950/70 dark:text-zinc-400">
                  Current Draft ({currentWords.toLocaleString()}w)
                </div>
                <div className="space-y-1.5 p-4 font-serif text-[13px] leading-relaxed">
                  {diffOps.length === 0 ? (
                    <p className="text-xs italic text-zinc-400">No text in either version.</p>
                  ) : (
                    diffOps
                      .filter((op) => op.kind !== 'del')
                      .map((op, idx) => (
                        <p
                          key={`new-${idx}`}
                          className={`rounded-lg px-2.5 py-1 ${
                            op.kind === 'add'
                              ? 'bg-emerald-500/15 text-emerald-950 dark:bg-emerald-500/20 dark:text-emerald-200'
                              : 'text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {op.value}
                        </p>
                      ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
