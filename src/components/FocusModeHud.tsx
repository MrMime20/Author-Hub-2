import {useEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  AlignCenter,
  Eye,
  EyeOff,
  Gauge,
  Maximize2,
  Pause,
  Play,
  SlidersHorizontal,
  Square,
  X,
} from 'lucide-react';
import type {FocusPreferences} from '../utils/focusPrefs.ts';
import {formatClockTimer} from './WritingStatsWorkspace.tsx';

export interface FocusHudWpmState {
  status: 'waiting' | 'typing' | 'idle' | 'paused';
  activeMs: number;
  wpm: number;
  currentWpm: number;
  currentReady: boolean;
  wordsWritten: number;
  minDisplayMs: number;
}

export interface FocusModeHudProps {
  open: boolean;
  title: string;
  words: number;
  chapterTarget?: number;
  bookGoalPct?: number | null;
  prefs: FocusPreferences;
  onChangePrefs: (patch: Partial<FocusPreferences>) => void;
  settingsOpen: boolean;
  onToggleSettings: (open: boolean) => void;
  wpm: FocusHudWpmState | null;
  onStartWpm: () => void;
  onTogglePauseWpm: () => void;
  onStopWpm: () => void;
  onExit: () => void;
}

export function FocusModeHud({
  open,
  title,
  words,
  chapterTarget = 0,
  bookGoalPct = null,
  prefs,
  onChangePrefs,
  settingsOpen,
  onToggleSettings,
  wpm,
  onStartWpm,
  onTogglePauseWpm,
  onStopWpm,
  onExit,
}: FocusModeHudProps) {
  const [idleDim, setIdleDim] = useState(false);
  const idleTimerRef = useRef<number | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverCoords, setPopoverCoords] = useState<{top: number; right: number}>({
    top: 64,
    right: 16,
  });

  // Gently soften the HUD pill after brief inactivity while typing so only words remain
  useEffect(() => {
    if (!open || settingsOpen) {
      setIdleDim(false);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      return;
    }
    const resetTimer = () => {
      setIdleDim(false);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => setIdleDim(true), 3200);
    };
    resetTimer();
    window.addEventListener('pointermove', resetTimer, {passive: true});
    window.addEventListener('keydown', resetTimer, {passive: true});
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
      window.removeEventListener('pointermove', resetTimer);
      window.removeEventListener('keydown', resetTimer);
    };
  }, [open, settingsOpen]);

  // Anchor settings popover cleanly inside viewport
  useEffect(() => {
    if (!settingsOpen || !buttonRef.current) return;
    const update = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const right = Math.max(12, Math.min(window.innerWidth - 312, window.innerWidth - rect.right));
      setPopoverCoords({
        top: Math.min(window.innerHeight - 160, rect.bottom + 10),
        right,
      });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [settingsOpen]);

  // Close settings popover on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (popoverRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
      onToggleSettings(false);
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [settingsOpen, onToggleSettings]);

  if (!open || typeof document === 'undefined') return null;

  const progressPct =
    chapterTarget > 0
      ? Math.min(100, Math.round((words / chapterTarget) * 100))
      : bookGoalPct !== null
        ? Math.min(100, bookGoalPct)
        : null;

  return createPortal(
    <>
      {/* Whisper-thin chapter/book goal progress line */}
      {prefs.showProgressBar && progressPct !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 right-0 top-0 z-[89] h-[2px] bg-zinc-900/10 dark:bg-white/10"
        >
          <div
            className={`h-full transition-[width] duration-300 ${
              progressPct >= 100
                ? 'bg-emerald-500'
                : 'bg-gradient-to-r from-[#007AFF] to-[#5AC8FA]'
            }`}
            style={{width: `${progressPct}%`}}
          />
        </div>
      )}

      {/* Floating Typewriter Focus HUD Pill */}
      <div
        onMouseEnter={() => setIdleDim(false)}
        className={`animate-fade-slide-down fixed right-3 top-3 z-[90] flex max-w-[calc(100vw-24px)] flex-wrap items-center gap-2 rounded-full border border-white/65 bg-white/90 px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.3)] backdrop-blur-xl transition-opacity duration-300 sm:right-4 sm:top-4 dark:border-white/15 dark:bg-zinc-900/90 dark:text-zinc-100 ${
          idleDim ? 'opacity-50 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <span className="max-w-[120px] truncate text-[11px] text-zinc-500 sm:max-w-[180px] dark:text-zinc-400">
          {title}
        </span>
        <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />
        <span
          title={
            chapterTarget > 0
              ? `Chapter goal: ${words.toLocaleString()} / ${chapterTarget.toLocaleString()} words`
              : `${words.toLocaleString()} words in this chapter`
          }
          className="tabular-nums text-[11px] text-zinc-600 dark:text-zinc-300"
        >
          {words.toLocaleString()}w
          {progressPct !== null ? ` · ${progressPct}%` : ''}
        </span>

        <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />

        {/* Full Live WPM Tracker inside Focus Mode */}
        {wpm ? (
          <div className="flex items-center gap-1.5">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                wpm.status === 'typing'
                  ? 'animate-pulse bg-emerald-500'
                  : wpm.status === 'waiting'
                    ? 'bg-[#007AFF] dark:bg-[#5AC8FA]'
                    : 'bg-amber-500'
              }`}
            />
            <span className="tabular-nums text-[11px] text-zinc-600 dark:text-zinc-300">
              {formatClockTimer(wpm.activeMs / 1000)}
            </span>
            {wpm.status === 'waiting' ? (
              <span className="text-[11px] font-medium text-[#0058B8] dark:text-[#5AC8FA]">
                Type…
              </span>
            ) : (
              <span
                title="Now = real-time speed (last 10s active typing) · Avg = overall session WPM"
                className="inline-flex items-baseline gap-1 text-[11px]"
              >
                <span
                  className={`inline-flex items-baseline gap-0.5 font-semibold tabular-nums ${
                    wpm.currentReady
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                    Now
                  </span>
                  {wpm.currentReady ? wpm.currentWpm.toFixed(0) : '—'}
                </span>
                <span className="text-zinc-400 dark:text-zinc-500">·</span>
                <span className="inline-flex items-baseline gap-0.5 font-medium tabular-nums text-[#0058B8] dark:text-[#5AC8FA]">
                  <span className="text-[9.5px] font-medium uppercase tracking-wide opacity-75">
                    Avg
                  </span>
                  {wpm.activeMs >= wpm.minDisplayMs ? `${wpm.wpm.toFixed(0)} WPM` : '— WPM'}
                </span>
              </span>
            )}
            <span className="hidden text-[10.5px] tabular-nums text-zinc-500 sm:inline dark:text-zinc-400">
              {wpm.wordsWritten >= 0 ? '+' : ''}
              {wpm.wordsWritten}w
            </span>
            <button
              type="button"
              onClick={onTogglePauseWpm}
              title={wpm.status === 'paused' ? 'Resume WPM tracker' : 'Pause WPM tracker'}
              aria-label={wpm.status === 'paused' ? 'Resume WPM tracker' : 'Pause WPM tracker'}
              className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-zinc-900/10 dark:hover:bg-white/15"
            >
              {wpm.status === 'paused' ? (
                <Play className="h-2.5 w-2.5" />
              ) : (
                <Pause className="h-2.5 w-2.5" />
              )}
            </button>
            <button
              type="button"
              onClick={onStopWpm}
              title="Stop and save WPM session"
              aria-label="Stop and save WPM session"
              className="flex h-5 w-5 items-center justify-center rounded-full text-red-600 hover:bg-red-500/15 dark:text-red-400"
            >
              <Square className="h-2.5 w-2.5 fill-current" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onStartWpm}
            title="Start WPM tracker in Focus Mode (Alt+Shift+W)"
            aria-label="Start WPM tracker"
            className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-700 hover:text-[#0058B8] dark:text-zinc-200 dark:hover:text-[#5AC8FA]"
          >
            <Gauge className="h-3 w-3" />
            WPM
          </button>
        )}

        <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />

        {/* Quick toggle for typewriter centering */}
        <button
          type="button"
          onClick={() => onChangePrefs({typewriterScroll: !prefs.typewriterScroll})}
          title={prefs.typewriterScroll ? 'Disable typewriter line centering' : 'Keep active line centered'}
          aria-label="Toggle typewriter line centering"
          className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
            prefs.typewriterScroll
              ? 'bg-[#007AFF]/15 text-[#0058B8] dark:bg-[#5AC8FA]/20 dark:text-[#5AC8FA]'
              : 'text-zinc-500 hover:bg-zinc-900/10 dark:text-zinc-400 dark:hover:bg-white/12'
          }`}
        >
          <AlignCenter className="h-3.5 w-3.5" />
        </button>

        {/* Quick toggle for toolbar visibility */}
        <button
          type="button"
          onClick={() => onChangePrefs({hideToolbar: !prefs.hideToolbar})}
          title={prefs.hideToolbar ? 'Show formatting toolbar' : 'Hide formatting toolbar'}
          aria-label="Toggle formatting toolbar"
          className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
            prefs.hideToolbar
              ? 'text-zinc-500 hover:bg-zinc-900/10 dark:text-zinc-400 dark:hover:bg-white/12'
              : 'bg-[#007AFF]/15 text-[#0058B8] dark:bg-[#5AC8FA]/20 dark:text-[#5AC8FA]'
          }`}
        >
          {prefs.hideToolbar ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>

        {/* Focus Settings Popover Trigger */}
        <button
          ref={buttonRef}
          type="button"
          onClick={() => onToggleSettings(!settingsOpen)}
          title="Typewriter Focus settings"
          aria-label="Typewriter Focus settings"
          aria-expanded={settingsOpen}
          className={`flex h-6 w-6 items-center justify-center rounded-full transition ${
            settingsOpen
              ? 'bg-[#007AFF] text-white'
              : 'text-zinc-600 hover:bg-zinc-900/10 dark:text-zinc-300 dark:hover:bg-white/12'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>

        <span className="h-3 w-px bg-zinc-900/15 dark:bg-white/15" />

        <button
          type="button"
          onClick={onExit}
          title="Exit focus mode (Esc or Cmd/Ctrl+Shift+F)"
          className="inline-flex items-center gap-1 text-[11px] font-medium hover:text-[#0058B8] dark:hover:text-[#5AC8FA]"
        >
          <Maximize2 className="h-3 w-3" />
          <span className="hidden sm:inline">Exit</span>
        </button>
      </div>

      {/* Typewriter Focus Settings Popover */}
      {settingsOpen && (
        <div
          ref={popoverRef}
          role="dialog"
          aria-label="Typewriter Focus settings"
          style={{top: `${popoverCoords.top}px`, right: `${popoverCoords.right}px`}}
          className="animate-lore-card-below fixed z-[95] w-[300px] max-w-[calc(100vw-24px)] space-y-3 rounded-2xl border border-white/65 bg-white/95 p-4 text-xs shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-zinc-900/95"
        >
          <div className="flex items-center justify-between">
            <span className="text-[12.5px] font-semibold text-zinc-900 dark:text-zinc-50">
              Typewriter Focus
            </span>
            <button
              type="button"
              onClick={() => onToggleSettings(false)}
              aria-label="Close focus settings"
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-900/8 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Dimming mode */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Context Dimming
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
              {(
                [
                  {id: 'off', label: 'Off'},
                  {id: 'paragraph', label: 'Paragraph'},
                  {id: 'sentence', label: 'Sentence'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({dimMode: opt.id})}
                  className={`rounded-lg py-1 text-[11px] font-medium transition ${
                    prefs.dimMode === opt.id
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {prefs.dimMode !== 'off' && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-zinc-600 dark:text-zinc-300">Dim depth</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
                {(
                  [
                    {id: 'soft', label: 'Soft'},
                    {id: 'deep', label: 'Deep'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePrefs({dimStrength: opt.id})}
                    className={`rounded-lg px-2.5 py-0.5 text-[11px] font-medium transition ${
                      prefs.dimStrength === opt.id
                        ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                        : 'text-zinc-600 dark:text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Paper tone */}
          <div className="space-y-1.5">
            <div className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Paper Surface
            </div>
            <div className="grid grid-cols-3 gap-1">
              {(
                [
                  {id: 'match', label: 'Match', swatch: 'bg-zinc-200 dark:bg-zinc-700'},
                  {id: 'sepia', label: 'Sepia', swatch: 'bg-[#f4e9d3] border border-[#d6c29d]'},
                  {id: 'midnight', label: 'Midnight', swatch: 'bg-[#0b0f19] border border-zinc-700'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({paperTheme: opt.id})}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-medium transition ${
                    prefs.paperTheme === opt.id
                      ? 'border-[#007AFF] bg-[#007AFF]/10 text-[#0058B8] dark:border-[#5AC8FA] dark:bg-[#5AC8FA]/15 dark:text-[#5AC8FA]'
                      : 'border-zinc-900/10 text-zinc-600 hover:bg-zinc-900/[0.04] dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <span className={`h-2.5 w-2.5 rounded-full ${opt.swatch}`} />
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Font family + size */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Typography
              </span>
              <div className="inline-flex items-center gap-1 rounded-lg bg-zinc-900/[0.06] px-1 py-0.5 text-[11px] dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onChangePrefs({fontSize: Math.max(15, prefs.fontSize - 1)})}
                  aria-label="Decrease font size"
                  className="h-5 w-5 rounded hover:bg-white/70 dark:hover:bg-white/15"
                >
                  −
                </button>
                <span className="w-8 text-center tabular-nums font-medium">{prefs.fontSize}px</span>
                <button
                  type="button"
                  onClick={() => onChangePrefs({fontSize: Math.min(26, prefs.fontSize + 1)})}
                  aria-label="Increase font size"
                  className="h-5 w-5 rounded hover:bg-white/70 dark:hover:bg-white/15"
                >
                  +
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
              {(
                [
                  {id: 'serif', label: 'Serif'},
                  {id: 'sans', label: 'Sans'},
                  {id: 'mono', label: 'Mono'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({fontFamily: opt.id})}
                  className={`rounded-lg py-1 text-[11px] font-medium transition ${
                    prefs.fontFamily === opt.id
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Line width */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] text-zinc-600 dark:text-zinc-300">Line width</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
              {(
                [
                  {id: 'narrow', label: 'Narrow'},
                  {id: 'comfortable', label: 'Normal'},
                  {id: 'wide', label: 'Wide'},
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangePrefs({measure: opt.id})}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-medium transition ${
                    prefs.measure === opt.id
                      ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Toggles */}
          <div className="space-y-1.5 border-t border-zinc-900/10 pt-2.5 dark:border-white/10">
            {(
              [
                {
                  key: 'typewriterScroll',
                  label: 'Keep active line centered',
                  value: prefs.typewriterScroll,
                },
                {
                  key: 'hideToolbar',
                  label: 'Hide formatting toolbar',
                  value: prefs.hideToolbar,
                },
                {
                  key: 'showProgressBar',
                  label: 'Top word-goal progress bar',
                  value: prefs.showProgressBar,
                },
              ] as const
            ).map((row) => (
              <label
                key={row.key}
                className="flex cursor-pointer items-center justify-between gap-2 py-0.5 text-[11.5px] text-zinc-700 dark:text-zinc-200"
              >
                <span>{row.label}</span>
                <input
                  type="checkbox"
                  checked={row.value}
                  onChange={(e) => onChangePrefs({[row.key]: e.target.checked})}
                  className="h-3.5 w-3.5 accent-[#007AFF]"
                />
              </label>
            ))}
          </div>
        </div>
      )}
    </>,
    document.body
  );
}
