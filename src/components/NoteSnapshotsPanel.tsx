import {useState} from 'react';
import {History, Plus, RotateCcw, Trash2, X} from 'lucide-react';
import type {NoteSnapshot} from '../types.ts';
import {formatRelativeDate, stripHtml} from '../utils/storage.ts';

interface NoteSnapshotsPanelProps {
  noteName: string;
  currentWords: number;
  snapshots: NoteSnapshot[];
  onCreateSnapshot: (label: string) => void;
  onRestoreSnapshot: (snapshot: NoteSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => void;
  onClose: () => void;
}

export function NoteSnapshotsPanel({
  noteName,
  currentWords,
  snapshots,
  onCreateSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onClose,
}: NoteSnapshotsPanelProps) {
  const [label, setLabel] = useState('');
  const [previewId, setPreviewId] = useState<string | null>(null);

  const ordered = [...snapshots].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateSnapshot(label.trim());
    setLabel('');
  };

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-zinc-900/10 bg-white/55 backdrop-blur-xl sm:w-80 dark:border-white/10 dark:bg-zinc-950/40">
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
          <div className="py-10 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            No snapshots yet. Save a version before big edits so you can restore it anytime.
          </div>
        ) : (
          <div className="space-y-2">
            {ordered.map((snap) => {
              const expanded = previewId === snap.id;
              const excerpt = stripHtml(snap.content).replace(/\s+/g, ' ').trim();
              return (
                <div
                  key={snap.id}
                  className="rounded-xl border border-zinc-900/8 bg-white/65 p-3 dark:border-white/10 dark:bg-white/[0.05]"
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
                    <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                      {formatRelativeDate(snap.createdAt)} ·{' '}
                      {new Date(snap.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </div>
                  </button>
                  {expanded && (
                    <p className="mt-2 max-h-28 overflow-y-auto rounded-lg bg-zinc-900/[0.04] p-2 text-[11px] leading-relaxed text-zinc-600 dark:bg-black/25 dark:text-zinc-300">
                      {excerpt || '(Empty note)'}
                    </p>
                  )}
                  <div className="mt-2 flex items-center justify-end gap-1.5">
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
  );
}
