import {useEffect, useRef, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import type {Project} from '../types.ts';
import {
  clearDriveSyncLog,
  getDriveSyncLog,
  subscribeDriveSyncLog,
  type DriveSyncLogEntry,
} from '../utils/driveSync.ts';
import {countCodexTotals} from '../utils/storage.ts';

function formatBytes(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(diffSec) || diffSec < 5) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

export interface DriveSyncStatusPopoverProps {
  /** Compact status label shown in the trigger button */
  statusLabel: string;
  /** Whether Drive is currently connected with a live token */
  connected: boolean;
  /** Whether a sync operation is currently in progress */
  syncing?: boolean;
  /** Optional error tone when last sync failed */
  hasError?: boolean;
  /** All projects for per-book counts */
  projects: Project[];
  /** Trigger an immediate Drive sync (optional) */
  onSyncNow?: () => void;
  /** Export a local JSON backup (optional) */
  onExportBackup?: () => void;
  /** Popover placement relative to trigger */
  placement?: 'top' | 'bottom';
  /** Trigger visual style */
  variant?: 'sidebar' | 'dashboard';
}

export function DriveSyncStatusPopover({
  statusLabel,
  connected,
  syncing = false,
  hasError = false,
  projects,
  onSyncNow,
  onExportBackup,
  placement = 'top',
  variant = 'sidebar',
}: DriveSyncStatusPopoverProps) {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<DriveSyncLogEntry[]>(() => getDriveSyncLog());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsub = subscribeDriveSyncLog(() => {
      setEntries(getDriveSyncLog());
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const recent = entries.slice(0, 5);
  const latestError = recent[0] && !recent[0].ok;
  const showError = hasError || latestError;

  const triggerClass =
    variant === 'dashboard'
      ? `inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition ${
          showError
            ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300'
            : connected
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'
              : 'border-zinc-900/10 bg-zinc-900/[0.04] text-zinc-600 hover:bg-zinc-900/[0.08] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300'
        }`
      : `inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-[11px] font-medium transition hover:bg-zinc-900/[0.07] dark:hover:bg-white/[0.08] ${
          showError
            ? 'text-rose-600 dark:text-rose-300'
            : connected
              ? 'text-emerald-600 dark:text-emerald-300'
              : 'text-zinc-500 dark:text-zinc-400'
        }`;

  const popoverPos =
    placement === 'top'
      ? 'fixed left-4 right-4 top-20 sm:absolute sm:bottom-full sm:left-0 sm:right-auto sm:top-auto sm:mb-2'
      : 'fixed left-4 right-4 top-20 sm:absolute sm:bottom-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2';

  return (
    <div ref={rootRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="View recent sync activity & book counts"
        className={triggerClass}
      >
        {syncing ? (
          <RefreshCw className="h-3 w-3 shrink-0 animate-spin" />
        ) : showError ? (
          <AlertCircle className="h-3 w-3 shrink-0" />
        ) : connected ? (
          <Cloud className="h-3 w-3 shrink-0" />
        ) : (
          <CloudOff className="h-3 w-3 shrink-0" />
        )}
        <span className="max-w-[140px] truncate">{statusLabel}</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sync status history"
          className={`animate-glass-modal z-[110] w-[320px] max-w-[92vw] overflow-hidden rounded-2xl border border-white/60 bg-white/97 p-3.5 text-left shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/97 ${popoverPos}`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-zinc-900/10 pb-2 dark:border-white/10">
            <div className="min-w-0">
              <div className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                Drive Sync Status
              </div>
              <div className="text-[10.5px] text-zinc-500 dark:text-zinc-400">
                {connected ? 'Connected to Google Drive' : 'Local-only right now'}
              </div>
            </div>
            {entries.length > 0 && (
              <button
                type="button"
                onClick={() => clearDriveSyncLog()}
                title="Clear sync log"
                className="inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] text-zinc-400 hover:bg-zinc-900/[0.06] hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          {/* Last 5 attempts */}
          <div className="mt-2.5">
            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Last {recent.length || 5} Sync Attempts
            </div>
            {recent.length === 0 ? (
              <p className="rounded-xl bg-zinc-900/[0.04] px-2.5 py-2 text-[11px] text-zinc-500 dark:bg-white/[0.05] dark:text-zinc-400">
                No Drive sync attempts recorded yet in this browser.
              </p>
            ) : (
              <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                {recent.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] ${
                      item.ok
                        ? 'border-zinc-900/8 bg-zinc-900/[0.025] dark:border-white/8 dark:bg-white/[0.035]'
                        : 'border-rose-500/30 bg-rose-500/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 font-semibold text-zinc-800 dark:text-zinc-100">
                        {item.ok ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-500" />
                        ) : (
                          <AlertCircle className="h-3 w-3 text-rose-500" />
                        )}
                        {item.action === 'upload' ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Upload className="h-2.5 w-2.5 opacity-60" /> Upload
                          </span>
                        ) : item.action === 'download' ? (
                          <span className="inline-flex items-center gap-0.5">
                            <Download className="h-2.5 w-2.5 opacity-60" /> Pull
                          </span>
                        ) : (
                          'Check'
                        )}
                      </span>
                      <span className="tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                        {formatRelativeTime(item.at)} · {item.durationMs}ms
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                      {item.bytes !== undefined && (
                        <span className="tabular-nums">{formatBytes(item.bytes)}</span>
                      )}
                      {item.projectCount !== undefined && (
                        <span>
                          {item.projectCount} book{item.projectCount === 1 ? '' : 's'}
                        </span>
                      )}
                      {item.calendarCount !== undefined && (
                        <span>
                          {item.calendarCount} cal{item.calendarCount === 1 ? '' : 's'}
                        </span>
                      )}
                      {(item.assetsUploaded ?? 0) > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          +{item.assetsUploaded} img
                        </span>
                      )}
                      {(item.savedBytes ?? 0) > 0 && (
                        <span className="text-emerald-600 dark:text-emerald-400">
                          −{formatBytes(item.savedBytes)}
                        </span>
                      )}
                    </div>
                    {item.error && (
                      <div className="mt-1 break-words text-[10px] font-medium text-rose-700 dark:text-rose-300">
                        {item.error}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Per-book counts */}
          {projects.length > 0 && (
            <div className="mt-3 border-t border-zinc-900/10 pt-2.5 dark:border-white/10">
              <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Per-Book Counts ({projects.length})
              </div>
              <div className="max-h-28 space-y-1 overflow-y-auto pr-0.5">
                {projects.map((p) => {
                  const noteCount = countCodexTotals(p.nodes ?? []).notes;
                  const calCount = p.calendars?.length ?? 0;
                  const mapCount = p.maps?.length ?? 0;
                  const worldCount = p.worldEntries?.length ?? 0;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-zinc-900/[0.03] px-2 py-1 text-[10.5px] dark:bg-white/[0.04]"
                    >
                      <span className="min-w-0 truncate font-medium text-zinc-800 dark:text-zinc-100">
                        {p.title}
                      </span>
                      <span className="shrink-0 tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                        {noteCount}n · {calCount}c · {mapCount}m · {worldCount}w
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="mt-1 text-[9.5px] text-zinc-400">
                n = notes · c = calendars · m = maps · w = world entries
              </div>
            </div>
          )}

          {/* Quick actions */}
          {(onSyncNow || onExportBackup) && (
            <div className="mt-3 flex items-center gap-1.5 border-t border-zinc-900/10 pt-2.5 dark:border-white/10">
              {onSyncNow && (
                <button
                  type="button"
                  onClick={() => {
                    onSyncNow();
                  }}
                  disabled={syncing}
                  className="glass-btn flex-1 justify-center py-1 text-[11px] font-medium disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                  {syncing ? 'Syncing…' : 'Sync Now'}
                </button>
              )}
              {onExportBackup && (
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    onExportBackup();
                  }}
                  className="glass-btn flex-1 justify-center py-1 text-[11px] font-medium"
                >
                  <Download className="h-3 w-3" />
                  Export JSON
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
