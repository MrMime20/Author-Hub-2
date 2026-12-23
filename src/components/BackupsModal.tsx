import {useEffect, useState} from 'react';
import {Download, History, Plus, RotateCcw, ShieldCheck, Trash2, X} from 'lucide-react';
import type {CodexState} from '../types.ts';
import {
  deleteRollingBackup,
  listRollingBackups,
  loadRollingBackup,
  saveRollingBackup,
  type RollingBackupMeta,
} from '../utils/idbStorage.ts';
import {formatRelativeDate} from '../utils/storage.ts';

interface BackupsModalProps {
  open: boolean;
  currentState: CodexState;
  onRestoreState: (restored: CodexState, label: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function BackupsModal({
  open,
  currentState,
  onRestoreState,
  onNotice,
  onClose,
}: BackupsModalProps) {
  const [items, setItems] = useState<RollingBackupMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRestore, setConfirmRestore] = useState<RollingBackupMeta | null>(null);

  const refresh = async () => {
    setLoading(true);
    const list = await listRollingBackups();
    setItems(list);
    setLoading(false);
  };

  useEffect(() => {
    if (open) {
      void refresh();
      setConfirmRestore(null);
    }
  }, [open]);

  if (!open) return null;

  const handleCreateManual = async () => {
    setBusyId('new');
    const created = await saveRollingBackup(currentState, 'manual', 'Manual snapshot');
    if (created) {
      await refresh();
      onNotice('Safety backup created.');
    } else {
      onNotice('Could not save backup (IndexedDB unavailable).', 'error');
    }
    setBusyId(null);
  };

  const handleDownload = async (meta: RollingBackupMeta) => {
    setBusyId(meta.id);
    const state = await loadRollingBackup(meta.id);
    if (!state) {
      onNotice('Could not read that backup.', 'error');
      setBusyId(null);
      return;
    }
    const blob = new Blob([JSON.stringify(state, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `author-hub-backup-${meta.createdAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotice('Backup downloaded as JSON.');
    setBusyId(null);
  };

  const handleRestoreConfirmed = async (meta: RollingBackupMeta) => {
    setBusyId(meta.id);
    // Always protect current data first with a pre-restore safety backup!
    await saveRollingBackup(currentState, 'pre-restore', 'Before restore');
    const state = await loadRollingBackup(meta.id);
    if (!state) {
      onNotice('Could not load that backup to restore.', 'error');
      setBusyId(null);
      setConfirmRestore(null);
      return;
    }
    onRestoreState(state, formatRelativeDate(meta.createdAt));
    setConfirmRestore(null);
    setBusyId(null);
    onClose();
  };

  const handleDelete = async (meta: RollingBackupMeta) => {
    setBusyId(meta.id);
    const ok = await deleteRollingBackup(meta.id);
    if (ok) {
      setItems((prev) => prev.filter((x) => x.id !== meta.id));
      onNotice('Backup deleted.');
    }
    setBusyId(null);
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/48 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Safety Backups & Restore Points"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[84vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-600 dark:bg-emerald-400/15 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Safety Backups
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Up to 12 rolling restore points stored separately from your main save
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyId !== null}
              onClick={handleCreateManual}
              className="glass-btn-primary px-3 py-1.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Backup Now
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close backups"
              className="glass-icon-btn h-8 w-8"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          {confirmRestore && (
            <div className="animate-fade-slide-down mb-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs">
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                Restore backup from{' '}
                {new Date(confirmRestore.createdAt).toLocaleString([], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                ?
              </p>
              <p className="mt-1 text-[11px] text-amber-800/85 dark:text-amber-200/80">
                Your current library will automatically be saved as a “Pre-Restore” backup first so nothing can be lost.
              </p>
              <div className="mt-2.5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmRestore(null)}
                  className="glass-btn px-3 py-1 text-[11px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => handleRestoreConfirmed(confirmRestore)}
                  className="glass-btn-primary px-3 py-1 text-[11px] font-medium"
                >
                  <RotateCcw className="h-3 w-3" />
                  Restore Safely
                </button>
              </div>
            </div>
          )}

          {loading ? (
            <div className="py-12 text-center text-xs text-zinc-500">Loading backups...</div>
          ) : items.length === 0 ? (
            <div className="animate-fade-slide-up py-12 text-center">
              <History className="mx-auto h-7 w-7 text-zinc-400" />
              <p className="mt-2 text-sm font-medium text-zinc-700 dark:text-zinc-200">
                No rolling backups yet
              </p>
              <p className="mx-auto mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
                The app automatically saves a safety point every 15 minutes while you edit, or click Backup Now anytime.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {items.map((meta, idx) => (
                <div
                  key={meta.id}
                  style={{animationDelay: `${Math.min(idx, 10) * 28}ms`}}
                  className="animate-card-in perf-card flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-zinc-900/8 bg-white/80 px-3.5 py-2.5 transition-all hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:hover:bg-white/[0.09]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {new Date(meta.createdAt).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                          meta.reason === 'manual'
                            ? 'bg-[#007AFF]/12 text-[#0058B8] dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]'
                            : meta.reason === 'pre-restore'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'bg-emerald-500/14 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {meta.reason === 'pre-restore'
                          ? 'Pre-Restore'
                          : meta.reason === 'manual'
                            ? 'Manual'
                            : 'Auto'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {formatRelativeDate(meta.createdAt)} · {meta.projectCount}{' '}
                      {meta.projectCount === 1 ? 'book' : 'books'} · {meta.noteCount}{' '}
                      {meta.noteCount === 1 ? 'note' : 'notes'} · {formatBytes(meta.sizeBytes)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleDownload(meta)}
                      className="glass-btn px-2 py-1 text-[11px]"
                      title="Download this backup as JSON"
                    >
                      <Download className="h-3 w-3" />
                      JSON
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => setConfirmRestore(meta)}
                      className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Restore
                    </button>
                    <button
                      type="button"
                      disabled={busyId !== null}
                      onClick={() => handleDelete(meta)}
                      aria-label="Delete backup"
                      className="glass-icon-btn h-7 w-7 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
