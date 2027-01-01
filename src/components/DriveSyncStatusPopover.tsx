import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  GitCompare,
  History,
  RefreshCw,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {Project} from '../types.ts';
import {
  clearDriveSyncLog,
  getDriveSyncLog,
  listDriveSnapshots,
  subscribeDriveSyncLog,
  type DriveSnapshotInfo,
  type DriveSyncLogEntry,
} from '../utils/driveSync.ts';
import {countCodexTotals} from '../utils/storage.ts';

function formatBytes(bytes?: number): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (!Number.isFinite(diffSec) || diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec} sec ago`;
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m} min ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h} ${h === 1 ? 'hr' : 'hrs'} ago`;
  }
  return new Date(iso).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}

function formatSnapshotDate(iso?: string): string {
  if (!iso) return 'Unknown date';
  return new Date(iso).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function plural(count: number, singular: string, pluralWord?: string): string {
  return `${count} ${count === 1 ? singular : pluralWord ?? `${singular}s`}`;
}

function formatActionLabel(entry: DriveSyncLogEntry): string {
  if (!entry.ok) {
    if (entry.action === 'upload') return 'Could not save to Drive';
    if (entry.action === 'download') return 'Could not download from Drive';
    return 'Could not check Drive';
  }
  if (entry.action === 'upload') return 'Saved to Google Drive';
  if (entry.action === 'download') return 'Downloaded from Drive';
  return 'Checked Google Drive';
}

function formatBookSummary(p: Project): string {
  const noteCount = countCodexTotals(p.nodes ?? []).notes;
  const calCount = p.calendars?.length ?? 0;
  const mapCount = p.maps?.length ?? 0;
  const worldCount = p.worldEntries?.length ?? 0;
  const parts: string[] = [];
  if (noteCount > 0) parts.push(plural(noteCount, 'note'));
  if (calCount > 0) parts.push(plural(calCount, 'calendar'));
  if (mapCount > 0) parts.push(plural(mapCount, 'map'));
  if (worldCount > 0) parts.push(plural(worldCount, 'lore entry', 'lore entries'));
  return parts.length > 0 ? parts.join(' · ') : 'Empty book';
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
  /** Open the side-by-side Drive vs This Device version comparison modal (optional) */
  onCompareDrive?: () => void;
  /** Export a local JSON backup (optional) */
  onExportBackup?: () => void;
  /** Save a fresh cloud snapshot to AuthorHub_Snapshots (optional) */
  onSaveCloudSnapshot?: () => Promise<void>;
  /** Restore a cloud snapshot by Drive file ID (optional) */
  onRestoreCloudSnapshot?: (snapshot: DriveSnapshotInfo) => Promise<void>;
  /** Preferred popover placement relative to trigger */
  placement?: 'top' | 'bottom';
  /** Trigger visual style */
  variant?: 'sidebar' | 'dashboard';
}

const POPOVER_WIDTH = 330;
const VIEWPORT_MARGIN = 12;

export function DriveSyncStatusPopover({
  statusLabel,
  connected,
  syncing = false,
  hasError = false,
  projects,
  onSyncNow,
  onCompareDrive,
  onExportBackup,
  onSaveCloudSnapshot,
  onRestoreCloudSnapshot,
  placement = 'top',
  variant = 'sidebar',
}: DriveSyncStatusPopoverProps) {
  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'activity' | 'history'>('activity');
  const [entries, setEntries] = useState<DriveSyncLogEntry[]>(() => getDriveSyncLog());
  const [snapshots, setSnapshots] = useState<DriveSnapshotInfo[]>([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [snapshotsError, setSnapshotsError] = useState<string | null>(null);
  const [snapshotBusyId, setSnapshotBusyId] = useState<string | null>(null);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{
    left: number;
    top?: number;
    bottom?: number;
    maxHeight: number;
  }>({left: VIEWPORT_MARGIN, bottom: VIEWPORT_MARGIN, maxHeight: 500});

  useEffect(() => {
    return subscribeDriveSyncLog(() => {
      setEntries(getDriveSyncLog());
    });
  }, []);

  const loadSnapshots = useCallback(async () => {
    if (!connected) return;
    setSnapshotsLoading(true);
    setSnapshotsError(null);
    try {
      const list = await listDriveSnapshots();
      setSnapshots(list.slice(0, 5));
    } catch (err) {
      setSnapshotsError(
        err instanceof Error ? err.message : 'Could not load cloud snapshots.'
      );
    } finally {
      setSnapshotsLoading(false);
    }
  }, [connected]);

  useEffect(() => {
    if (open && activeTab === 'history' && connected) {
      void loadSnapshots();
    }
  }, [open, activeTab, connected, loadSnapshots]);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2);

    let left = variant === 'dashboard' ? rect.right - width : rect.left;
    if (left + width > vw - VIEWPORT_MARGIN) left = vw - width - VIEWPORT_MARGIN;
    if (left < VIEWPORT_MARGIN) left = VIEWPORT_MARGIN;

    const spaceAbove = rect.top - VIEWPORT_MARGIN - 8;
    const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN - 8;
    const openAbove =
      placement === 'top'
        ? spaceAbove >= 220 || spaceAbove >= spaceBelow
        : spaceBelow < 220 && spaceAbove > spaceBelow;

    if (openAbove) {
      setCoords({
        left,
        bottom: Math.max(VIEWPORT_MARGIN, vh - rect.top + 8),
        maxHeight: Math.max(220, Math.min(500, spaceAbove)),
      });
    } else {
      setCoords({
        left,
        top: Math.max(VIEWPORT_MARGIN, rect.bottom + 8),
        maxHeight: Math.max(220, Math.min(500, spaceBelow)),
      });
    }
  }, [placement, variant]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || popoverRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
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
      ? `inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition ${
          showError
            ? 'border-rose-500/35 bg-rose-500/10 text-rose-700 hover:bg-rose-500/15 dark:text-rose-300'
            : connected
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-300'
              : 'border-zinc-900/10 bg-zinc-900/[0.04] text-zinc-600 hover:bg-zinc-900/[0.08] dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-300'
        }`
      : `inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium transition hover:bg-zinc-900/[0.07] dark:hover:bg-white/[0.08] ${
          showError
            ? 'text-rose-600 dark:text-rose-300'
            : connected
              ? 'text-emerald-600 dark:text-emerald-300'
              : 'text-zinc-500 dark:text-zinc-400'
        }`;

  const popoverNode =
    open && typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Google Drive backup status"
            style={{
              position: 'fixed',
              left: `${coords.left}px`,
              top: coords.top !== undefined ? `${coords.top}px` : undefined,
              bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
              width: `${Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2)}px`,
              maxHeight: `${coords.maxHeight}px`,
              zIndex: 9999,
            }}
            className="animate-glass-modal flex flex-col overflow-hidden rounded-2xl border border-white/65 bg-white/98 p-3.5 text-left shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/98"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 pb-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-zinc-900 dark:text-zinc-50">
                  Google Drive Backup
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {connected
                    ? 'Connected · saves automatically'
                    : 'Not connected · saved on this device'}
                </div>
              </div>
              {activeTab === 'activity' && entries.length > 0 && (
                <button
                  type="button"
                  onClick={() => clearDriveSyncLog()}
                  title="Clear history"
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] text-zinc-500 hover:bg-zinc-900/[0.06] hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-white/10 dark:hover:text-zinc-100"
                >
                  <Trash2 className="h-3 w-3" />
                  Clear
                </button>
              )}
            </div>

            {/* Tabs */}
            <div className="mb-2 flex shrink-0 rounded-xl bg-zinc-900/[0.06] p-0.5 text-[11px] dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setActiveTab('activity')}
                className={`flex-1 cursor-pointer rounded-lg px-2.5 py-1 font-medium transition ${
                  activeTab === 'activity'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Activity
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg px-2.5 py-1 font-medium transition ${
                  activeTab === 'history'
                    ? 'bg-white text-zinc-900 shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <History className="h-3 w-3" />
                Cloud History
              </button>
            </div>

            {/* Scrollable body */}
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto py-1 pr-0.5">
              {activeTab === 'history' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      Last 5 Drive snapshots
                    </span>
                    <div className="flex items-center gap-1">
                      {connected && onSaveCloudSnapshot && (
                        <button
                          type="button"
                          disabled={savingSnapshot}
                          onClick={async () => {
                            setSavingSnapshot(true);
                            try {
                              await onSaveCloudSnapshot();
                              await loadSnapshots();
                            } finally {
                              setSavingSnapshot(false);
                            }
                          }}
                          className="glass-btn px-2 py-0.5 text-[10.5px] font-medium disabled:opacity-50"
                        >
                          <Camera className="h-3 w-3" />
                          {savingSnapshot ? 'Saving…' : 'Save now'}
                        </button>
                      )}
                      {connected && (
                        <button
                          type="button"
                          disabled={snapshotsLoading}
                          onClick={() => void loadSnapshots()}
                          title="Refresh snapshots"
                          className="glass-icon-btn h-6 w-6 disabled:opacity-50"
                        >
                          <RefreshCw className={`h-3 w-3 ${snapshotsLoading ? 'animate-spin' : ''}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  {!connected ? (
                    <p className="rounded-xl bg-zinc-900/[0.04] px-3 py-3 text-[11px] text-zinc-500 dark:bg-white/[0.05] dark:text-zinc-400">
                      Sign in to Google Drive to view or restore your last 5 cloud snapshots.
                    </p>
                  ) : snapshotsLoading ? (
                    <p className="rounded-xl bg-zinc-900/[0.04] px-3 py-3 text-center text-[11px] text-zinc-500 dark:bg-white/[0.05] dark:text-zinc-400">
                      Loading cloud snapshots…
                    </p>
                  ) : snapshotsError ? (
                    <p className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-700 dark:text-rose-300">
                      {snapshotsError}
                    </p>
                  ) : snapshots.length === 0 ? (
                    <p className="rounded-xl bg-zinc-900/[0.04] px-3 py-3 text-[11px] text-zinc-500 dark:bg-white/[0.05] dark:text-zinc-400">
                      No snapshots saved yet. Snapshots are created automatically as you sync, or click <strong>Save now</strong> above.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {snapshots.map((snap, idx) => (
                        <div
                          key={snap.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-zinc-900/10 bg-zinc-900/[0.025] px-2.5 py-2 text-[11px] dark:border-white/10 dark:bg-white/[0.04]"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-100">
                              <span>{formatSnapshotDate(snap.createdTime)}</span>
                              {idx === 0 && (
                                <span className="rounded-full bg-emerald-500/15 px-1.5 py-0.2 text-[9.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                                  Latest
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
                              {snap.sizeBytes ? formatBytes(snap.sizeBytes) : 'Cloud backup'}
                            </div>
                          </div>
                          {onRestoreCloudSnapshot && (
                            <button
                              type="button"
                              disabled={snapshotBusyId !== null}
                              onClick={async () => {
                                setSnapshotBusyId(snap.id);
                                try {
                                  await onRestoreCloudSnapshot(snap);
                                  setOpen(false);
                                } finally {
                                  setSnapshotBusyId(null);
                                }
                              }}
                              className="glass-btn shrink-0 px-2.5 py-1 text-[10.5px] font-medium disabled:opacity-50"
                            >
                              <RotateCcw className="h-3 w-3" />
                              {snapshotBusyId === snap.id ? 'Loading…' : 'Restore'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Recent activity */}
                  <div>
                    <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                      {recent.length === 0
                        ? 'Recent activity'
                        : recent.length === 1
                          ? 'Latest activity'
                          : `Last ${recent.length} syncs`}
                    </div>
                    {recent.length === 0 ? (
                      <p className="rounded-xl bg-zinc-900/[0.04] px-3 py-2 text-[11px] text-zinc-500 dark:bg-white/[0.05] dark:text-zinc-400">
                        Nothing synced with Google Drive yet on this device.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {recent.map((item) => {
                          const detailParts: string[] = [];
                          if (item.bytes !== undefined) detailParts.push(formatBytes(item.bytes));
                          if (item.projectCount !== undefined) {
                            detailParts.push(plural(item.projectCount, 'book'));
                          }
                          if (item.calendarCount && item.calendarCount > 0) {
                            detailParts.push(plural(item.calendarCount, 'calendar'));
                          }
                          return (
                            <div
                              key={item.id}
                              className={`rounded-xl border px-2.5 py-2 text-[11px] ${
                                item.ok
                                  ? 'border-zinc-900/8 bg-zinc-900/[0.025] dark:border-white/8 dark:bg-white/[0.04]'
                                  : 'border-rose-500/30 bg-rose-500/10'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-zinc-800 dark:text-zinc-100">
                                  {item.ok ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                                  ) : (
                                    <AlertCircle className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                                  )}
                                  <span className="truncate">{formatActionLabel(item)}</span>
                                </span>
                                <span className="shrink-0 tabular-nums text-[10px] text-zinc-500 dark:text-zinc-400">
                                  {formatRelativeTime(item.at)}
                                </span>
                              </div>
                              {detailParts.length > 0 && (
                                <div className="mt-0.5 pl-5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                                  {detailParts.join(' · ')}
                                </div>
                              )}
                              {(item.savedBytes ?? 0) > 0 && (
                                <div className="mt-0.5 pl-5 text-[10px] text-emerald-600 dark:text-emerald-400">
                                  Saved {formatBytes(item.savedBytes)} by storing images separately
                                </div>
                              )}
                              {item.error && (
                                <div className="mt-1 break-words pl-5 text-[10.5px] font-medium text-rose-700 dark:text-rose-300">
                                  {item.error}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Library contents */}
                  {projects.length > 0 && (
                    <div className="border-t border-zinc-900/10 pt-2.5 dark:border-white/10">
                      <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                        What&apos;s in your library
                      </div>
                      <div className="space-y-1">
                        {projects.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-zinc-900/[0.03] px-2.5 py-1.5 text-[11px] dark:bg-white/[0.04]"
                          >
                            <span className="min-w-0 truncate font-medium text-zinc-800 dark:text-zinc-100">
                              {p.title}
                            </span>
                            <span className="shrink-0 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                              {formatBookSummary(p)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Actions */}
            {(onSyncNow || onCompareDrive || onExportBackup) && (
              <div className="flex shrink-0 flex-col gap-1.5 border-t border-zinc-900/10 pt-2.5 dark:border-white/10">
                {onCompareDrive && (
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => {
                      setOpen(false);
                      onCompareDrive();
                    }}
                    className="glass-btn w-full justify-center py-1.5 text-[11.5px] font-medium disabled:opacity-50"
                  >
                    <GitCompare className="h-3.5 w-3.5" />
                    Compare this device with Drive
                  </button>
                )}
                <div className="flex items-center gap-1.5">
                  {onSyncNow && (
                    <button
                      type="button"
                      onClick={() => onSyncNow()}
                      disabled={syncing}
                      className="glass-btn flex-1 justify-center py-1.5 text-[11px] font-medium disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${syncing ? 'animate-spin' : ''}`} />
                      {syncing ? 'Syncing…' : 'Sync now'}
                    </button>
                  )}
                  {onExportBackup && (
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        onExportBackup();
                      }}
                      className="glass-btn flex-1 justify-center py-1.5 text-[11px] font-medium"
                    >
                      <Download className="h-3 w-3" />
                      Save backup
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>,
          document.body
        )
      : null;

  return (
    <span className={variant === 'sidebar' ? 'block w-full' : 'inline-flex'}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        title="Click to see backup history and compare with Google Drive"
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
        <span className="truncate whitespace-nowrap">{statusLabel}</span>
      </button>
      {popoverNode}
    </span>
  );
}
