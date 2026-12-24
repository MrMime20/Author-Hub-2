import {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  Check,
  Clock,
  Footprints,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

export type AlarmSoundKind = 'chime' | 'bell' | 'pulse' | 'digital';
export type BreakScreenTheme = 'dark' | 'light' | 'warm';

export interface BreakTimerSettings {
  enabled: boolean;
  // Triggers (either or both can be active)
  useTimeTrigger: boolean;
  intervalMinutes: number;
  useWordTrigger: boolean;
  wordThreshold: number;
  // Activity & tracking behavior
  pauseWhenIdle: boolean;
  idleMinutes: number;
  pauseWhenHidden: boolean;
  autoRestartAfterBreak: boolean;
  // Alert cues
  soundEnabled: boolean;
  alarmSound: AlarmSoundKind;
  alarmVolume: number; // 0.1 - 1.0
  repeatAlarm: boolean;
  breakEndChime: boolean;
  visualBorderCue: boolean;
  flashScreen: boolean;
  flashCount: number; // 1 - 5
  browserNotification: boolean;
  // Break / Lock screen
  breakMinutes: number;
  strictLock: boolean;
  allowEmergencyUnlock: boolean;
  allowSnooze: boolean;
  snoozeMinutes: number;
  maxSnoozes: number; // 0 = unlimited
  showActivities: boolean;
  customMessage: string;
  screenTheme: BreakScreenTheme;
}

export interface BreakTimerRuntime {
  elapsedSec: number;
  wordsAtCycleStart: number;
  lockedUntil: number | null; // epoch ms (persisted across reloads!)
  lockReason: string;
  snoozesUsed: number;
  breakActive: boolean;
  paused: boolean;
}

export const BREAK_SETTINGS_KEY = 'author_hub_break_timer_v1';
export const BREAK_RUNTIME_KEY = 'author_hub_break_lock_v1';

export const DEFAULT_BREAK_SETTINGS: BreakTimerSettings = {
  enabled: false,
  useTimeTrigger: true,
  intervalMinutes: 30,
  useWordTrigger: false,
  wordThreshold: 500,
  pauseWhenIdle: true,
  idleMinutes: 3,
  pauseWhenHidden: true,
  autoRestartAfterBreak: true,
  soundEnabled: true,
  alarmSound: 'chime',
  alarmVolume: 0.7,
  repeatAlarm: false,
  breakEndChime: true,
  visualBorderCue: true,
  flashScreen: false,
  flashCount: 2,
  browserNotification: false,
  breakMinutes: 5,
  strictLock: false,
  allowEmergencyUnlock: true,
  allowSnooze: true,
  snoozeMinutes: 5,
  maxSnoozes: 2,
  showActivities: true,
  customMessage: 'Stand up, stretch your legs, rest your eyes, and grab some water!',
  screenTheme: 'dark',
};

const SUGGESTED_ACTIVITIES = [
  'Walk around the room or grab a glass of water.',
  '20-20-20 rule: look at something 20 feet away for 20 seconds.',
  'Roll your shoulders back 10 times and stretch your neck gently.',
  'Stand up, reach for the ceiling, and take 5 deep breaths.',
  'Do 10 calf raises or a quick hallway lap to get blood flowing.',
  'Step near a window and let your eyes adjust to natural light.',
];

export function loadBreakSettings(): BreakTimerSettings {
  try {
    const raw = localStorage.getItem(BREAK_SETTINGS_KEY);
    if (!raw) return DEFAULT_BREAK_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<BreakTimerSettings>;
    return {
      ...DEFAULT_BREAK_SETTINGS,
      ...parsed,
      intervalMinutes: Math.max(1, Math.min(240, Number(parsed.intervalMinutes) || 30)),
      wordThreshold: Math.max(25, Math.min(10000, Number(parsed.wordThreshold) || 500)),
      idleMinutes: Math.max(1, Math.min(30, Number(parsed.idleMinutes) || 3)),
      breakMinutes: Math.max(1, Math.min(60, Number(parsed.breakMinutes) || 5)),
      snoozeMinutes: Math.max(1, Math.min(30, Number(parsed.snoozeMinutes) || 5)),
      maxSnoozes: Math.max(0, Math.min(10, Number(parsed.maxSnoozes ?? 2))),
      alarmVolume: Math.max(0.1, Math.min(1, Number(parsed.alarmVolume ?? 0.7))),
      flashCount: Math.max(1, Math.min(5, Number(parsed.flashCount) || 2)),
    };
  } catch {
    return DEFAULT_BREAK_SETTINGS;
  }
}

export function saveBreakSettings(settings: BreakTimerSettings): void {
  try {
    localStorage.setItem(BREAK_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadBreakRuntime(currentWords: number): BreakTimerRuntime {
  try {
    const raw = localStorage.getItem(BREAK_RUNTIME_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<BreakTimerRuntime>;
      const lockedUntil =
        typeof p.lockedUntil === 'number' && p.lockedUntil > Date.now() ? p.lockedUntil : null;
      return {
        elapsedSec: typeof p.elapsedSec === 'number' && p.elapsedSec >= 0 ? p.elapsedSec : 0,
        wordsAtCycleStart:
          typeof p.wordsAtCycleStart === 'number' ? p.wordsAtCycleStart : currentWords,
        lockedUntil,
        lockReason: typeof p.lockReason === 'string' ? p.lockReason : '',
        snoozesUsed: typeof p.snoozesUsed === 'number' ? p.snoozesUsed : 0,
        breakActive: Boolean(lockedUntil),
        paused: Boolean(p.paused),
      };
    }
  } catch {
    // ignore
  }
  return {
    elapsedSec: 0,
    wordsAtCycleStart: currentWords,
    lockedUntil: null,
    lockReason: '',
    snoozesUsed: 0,
    breakActive: false,
    paused: false,
  };
}

export function saveBreakRuntime(rt: BreakTimerRuntime): void {
  try {
    localStorage.setItem(BREAK_RUNTIME_KEY, JSON.stringify(rt));
  } catch {
    // ignore
  }
}

export function playAlarmTone(kind: AlarmSoundKind, volume: number): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(Math.max(0.05, Math.min(1, volume)) * 0.35, now);
    master.connect(ctx.destination);

    const tone = (freq: number, start: number, dur: number, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.exponentialRampToValueAtTime(1, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.05);
    };

    if (kind === 'chime') {
      tone(523.25, 0, 0.7, 'sine');
      tone(659.25, 0.14, 0.75, 'sine');
      tone(783.99, 0.28, 1.0, 'sine');
    } else if (kind === 'bell') {
      tone(880, 0, 0.65, 'triangle');
      tone(1320, 0, 0.45, 'sine');
      tone(880, 0.42, 0.85, 'triangle');
      tone(1320, 0.42, 0.55, 'sine');
    } else if (kind === 'pulse') {
      tone(392, 0, 0.35, 'sine');
      tone(392, 0.35, 0.35, 'sine');
      tone(523.25, 0.7, 0.55, 'sine');
    } else {
      tone(960, 0, 0.14, 'square');
      tone(960, 0.18, 0.14, 'square');
      tone(960, 0.44, 0.14, 'square');
      tone(960, 0.62, 0.14, 'square');
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1800);
  } catch {
    // ignore Web Audio blocks
  }
}

export function formatMmSs(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

interface BreakTimerModalProps {
  open: boolean;
  settings: BreakTimerSettings;
  runtime: BreakTimerRuntime;
  currentBookWords: number;
  onChangeSettings: (next: BreakTimerSettings) => void;
  onTogglePause: () => void;
  onResetCycle: () => void;
  onTriggerBreakNow: (reason?: string) => void;
  onClose: () => void;
}

export function BreakTimerModal({
  open,
  settings,
  runtime,
  currentBookWords,
  onChangeSettings,
  onTogglePause,
  onResetCycle,
  onTriggerBreakNow,
  onClose,
}: BreakTimerModalProps) {
  if (!open) return null;

  const set = <K extends keyof BreakTimerSettings>(key: K, val: BreakTimerSettings[K]) => {
    onChangeSettings({...settings, [key]: val});
  };

  const wordsWritten = Math.max(0, currentBookWords - runtime.wordsAtCycleStart);
  const totalIntervalSec = settings.intervalMinutes * 60;
  const remainingSec = Math.max(0, totalIntervalSec - runtime.elapsedSec);

  const handleToggleBrowserNotif = async (checked: boolean) => {
    if (!checked) {
      set('browserNotification', false);
      return;
    }
    if (typeof Notification === 'undefined') {
      return;
    }
    if (Notification.permission === 'granted') {
      set('browserNotification', true);
    } else {
      const perm = await Notification.requestPermission();
      set('browserNotification', perm === 'granted');
    }
  };

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-[95] flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="break-timer-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-zinc-900/10 px-5 py-3.5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:bg-emerald-400/20 dark:text-emerald-300">
              <Footprints className="h-4 w-4" />
            </span>
            <div>
              <h3
                id="break-timer-title"
                className="text-base font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Movement &amp; Break Timer
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Reminders to stand up, stretch, and rest your eyes · Saved locally (never touches book saves)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close break timer settings"
            className="glass-icon-btn h-7 w-7"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live Status Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-zinc-900/8 bg-zinc-900/[0.03] px-5 py-2.5 text-xs dark:border-white/8 dark:bg-white/[0.04]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-zinc-900 dark:text-zinc-100">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) => set('enabled', e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              {settings.enabled ? 'Timer Enabled' : 'Timer Off'}
            </label>
            {settings.enabled && settings.useTimeTrigger && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 tabular-nums shadow-xs dark:bg-white/10 dark:text-zinc-200">
                <Clock className="h-3 w-3 text-emerald-500" />
                {formatMmSs(remainingSec)} left
              </span>
            )}
            {settings.enabled && settings.useWordTrigger && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 tabular-nums shadow-xs dark:bg-white/10 dark:text-zinc-200">
                <Sparkles className="h-3 w-3 text-[#007AFF]" />
                {wordsWritten} / {settings.wordThreshold} words
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {settings.enabled && (
              <>
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                >
                  {runtime.paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                  {runtime.paused ? 'Resume' : 'Pause'}
                </button>
                <button
                  type="button"
                  onClick={onResetCycle}
                  className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                  title="Reset timer and word counter"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onTriggerBreakNow('Test Break Preview');
              }}
              className="glass-btn-primary px-3 py-1 text-[11px] font-medium"
            >
              <Zap className="h-3 w-3" />
              Test Break
            </button>
          </div>
        </div>

        {/* Settings Body */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* 1. Triggers */}
          <section className="space-y-2.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              When to Trigger a Break
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl border border-zinc-900/10 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <label className="flex cursor-pointer items-center justify-between font-medium text-zinc-900 dark:text-zinc-100">
                  <span>Every N Minutes</span>
                  <input
                    type="checkbox"
                    checked={settings.useTimeTrigger}
                    onChange={(e) => set('useTimeTrigger', e.target.checked)}
                    className="accent-emerald-600"
                  />
                </label>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={settings.intervalMinutes}
                    disabled={!settings.useTimeTrigger}
                    onChange={(e) =>
                      set('intervalMinutes', Math.max(1, Math.min(240, Number(e.target.value) || 1)))
                    }
                    className="w-20 rounded-lg border border-zinc-900/15 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-[#007AFF] disabled:opacity-45 dark:border-white/15 dark:bg-zinc-900"
                  />
                  <span className="text-[11px] text-zinc-500">minutes</span>
                  <div className="ml-auto flex gap-1">
                    {[20, 30, 45, 60].map((m) => (
                      <button
                        key={m}
                        type="button"
                        disabled={!settings.useTimeTrigger}
                        onClick={() => set('intervalMinutes', m)}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition disabled:opacity-35 ${
                          settings.intervalMinutes === m
                            ? 'bg-emerald-600 text-white'
                            : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/12 dark:bg-white/10 dark:text-zinc-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-900/10 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <label className="flex cursor-pointer items-center justify-between font-medium text-zinc-900 dark:text-zinc-100">
                  <span>Every N Words Written</span>
                  <input
                    type="checkbox"
                    checked={settings.useWordTrigger}
                    onChange={(e) => set('useWordTrigger', e.target.checked)}
                    className="accent-[#007AFF]"
                  />
                </label>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={25}
                    max={10000}
                    step={25}
                    value={settings.wordThreshold}
                    disabled={!settings.useWordTrigger}
                    onChange={(e) =>
                      set('wordThreshold', Math.max(25, Math.min(10000, Number(e.target.value) || 250)))
                    }
                    className="w-20 rounded-lg border border-zinc-900/15 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-[#007AFF] disabled:opacity-45 dark:border-white/15 dark:bg-zinc-900"
                  />
                  <span className="text-[11px] text-zinc-500">words</span>
                  <div className="ml-auto flex gap-1">
                    {[250, 500, 1000].map((w) => (
                      <button
                        key={w}
                        type="button"
                        disabled={!settings.useWordTrigger}
                        onClick={() => set('wordThreshold', w)}
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium transition disabled:opacity-35 ${
                          settings.wordThreshold === w
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/12 dark:bg-white/10 dark:text-zinc-300'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5 text-[11.5px] text-zinc-700 dark:text-zinc-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.pauseWhenIdle}
                  onChange={(e) => set('pauseWhenIdle', e.target.checked)}
                  className="accent-emerald-600"
                />
                Pause when idle ({settings.idleMinutes} min)
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.pauseWhenHidden}
                  onChange={(e) => set('pauseWhenHidden', e.target.checked)}
                  className="accent-emerald-600"
                />
                Pause when tab hidden
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={settings.autoRestartAfterBreak}
                  onChange={(e) => set('autoRestartAfterBreak', e.target.checked)}
                  className="accent-emerald-600"
                />
                Auto-restart next cycle after break
              </label>
            </div>
          </section>

          {/* 2. Alerts & Cues */}
          <section className="space-y-2.5 border-t border-zinc-900/10 pt-4 dark:border-white/10">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Alerts &amp; Visual Cues
            </h4>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="rounded-2xl border border-zinc-900/10 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <label className="flex cursor-pointer items-center justify-between font-medium text-zinc-900 dark:text-zinc-100">
                  <span className="inline-flex items-center gap-1.5">
                    {settings.soundEnabled ? <Bell className="h-3.5 w-3.5 text-amber-500" /> : <BellOff className="h-3.5 w-3.5 text-zinc-400" />}
                    Audio Alarm
                  </span>
                  <input
                    type="checkbox"
                    checked={settings.soundEnabled}
                    onChange={(e) => set('soundEnabled', e.target.checked)}
                    className="accent-amber-500"
                  />
                </label>
                <div className="mt-2.5 flex items-center gap-2">
                  <select
                    value={settings.alarmSound}
                    disabled={!settings.soundEnabled}
                    onChange={(e) => set('alarmSound', e.target.value as AlarmSoundKind)}
                    className="flex-1 rounded-lg border border-zinc-900/15 bg-white px-2 py-1 text-[11px] outline-none disabled:opacity-45 dark:border-white/15 dark:bg-zinc-900"
                  >
                    <option value="chime">Gentle Chime</option>
                    <option value="bell">Double Bell</option>
                    <option value="pulse">Soft Pulse</option>
                    <option value="digital">Digital Alarm</option>
                  </select>
                  <button
                    type="button"
                    disabled={!settings.soundEnabled}
                    onClick={() => playAlarmTone(settings.alarmSound, settings.alarmVolume)}
                    className="glass-btn px-2 py-1 text-[11px] disabled:opacity-40"
                    title="Preview alarm sound"
                  >
                    <Volume2 className="h-3 w-3" />
                    Test
                  </button>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-[10.5px] text-zinc-500">Volume</span>
                  <input
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    disabled={!settings.soundEnabled}
                    value={settings.alarmVolume}
                    onChange={(e) => set('alarmVolume', Number(e.target.value))}
                    className="flex-1 accent-amber-500"
                  />
                  <span className="w-8 text-right text-[10.5px] tabular-nums text-zinc-500">
                    {Math.round(settings.alarmVolume * 100)}%
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600 dark:text-zinc-300">
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={settings.repeatAlarm}
                      disabled={!settings.soundEnabled}
                      onChange={(e) => set('repeatAlarm', e.target.checked)}
                      className="accent-amber-500"
                    />
                    Repeat every 15s
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={settings.breakEndChime}
                      onChange={(e) => set('breakEndChime', e.target.checked)}
                      className="accent-amber-500"
                    />
                    Chime when done
                  </label>
                </div>
              </div>

              <div className="space-y-2 rounded-2xl border border-zinc-900/10 bg-white/60 p-3 dark:border-white/10 dark:bg-white/[0.04]">
                <label className="flex cursor-pointer items-center justify-between font-medium text-zinc-900 dark:text-zinc-100">
                  <span>White Screen Flash</span>
                  <input
                    type="checkbox"
                    checked={settings.flashScreen}
                    onChange={(e) => set('flashScreen', e.target.checked)}
                    className="accent-[#007AFF]"
                  />
                </label>
                {settings.flashScreen && (
                  <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300">
                    <span>Flashes:</span>
                    {[1, 2, 3, 4, 5].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => set('flashCount', cnt)}
                        className={`h-5 w-5 rounded-md text-[10.5px] font-medium transition ${
                          settings.flashCount === cnt
                            ? 'bg-[#007AFF] text-white'
                            : 'bg-zinc-900/[0.06] dark:bg-white/10'
                        }`}
                      >
                        {cnt}
                      </button>
                    ))}
                  </div>
                )}
                <label className="flex cursor-pointer items-center justify-between text-[11.5px] text-zinc-700 dark:text-zinc-300">
                  <span>Pulsing edge glow near break</span>
                  <input
                    type="checkbox"
                    checked={settings.visualBorderCue}
                    onChange={(e) => set('visualBorderCue', e.target.checked)}
                    className="accent-[#007AFF]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between text-[11.5px] text-zinc-700 dark:text-zinc-300">
                  <span>Browser notification</span>
                  <input
                    type="checkbox"
                    checked={settings.browserNotification}
                    onChange={(e) => void handleToggleBrowserNotif(e.target.checked)}
                    className="accent-[#007AFF]"
                  />
                </label>
              </div>
            </div>
          </section>

          {/* 3. Break Screen & Strict Lock */}
          <section className="space-y-2.5 border-t border-zinc-900/10 pt-4 dark:border-white/10">
            <h4 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Break Screen &amp; Lock Settings
            </h4>
            <div className="rounded-2xl border border-zinc-900/10 bg-white/60 p-3.5 dark:border-white/10 dark:bg-white/[0.04]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">Break Length</span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={settings.breakMinutes}
                    onChange={(e) =>
                      set('breakMinutes', Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                    }
                    className="w-16 rounded-lg border border-zinc-900/15 bg-white px-2 py-1 text-xs tabular-nums outline-none dark:border-white/15 dark:bg-zinc-900"
                  />
                  <span className="text-[11px] text-zinc-500">min</span>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-zinc-900/12 p-0.5 text-[11px] dark:border-white/12">
                  {(['dark', 'warm', 'light'] as const).map((th) => (
                    <button
                      key={th}
                      type="button"
                      onClick={() => set('screenTheme', th)}
                      className={`rounded-md px-2 py-0.5 capitalize transition ${
                        settings.screenTheme === th
                          ? 'bg-[#007AFF] text-white'
                          : 'text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {th}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <input
                    type="checkbox"
                    checked={settings.strictLock}
                    onChange={(e) => set('strictLock', e.target.checked)}
                    className="mt-0.5 accent-rose-600"
                  />
                  <div>
                    <div className="flex items-center gap-1 font-semibold text-zinc-900 dark:text-zinc-100">
                      <Lock className="h-3 w-3 text-rose-500" />
                      Strict Lock (Survives Reload)
                    </div>
                    <p className="text-[10.5px] text-zinc-500">
                      Locks the app until the break countdown finishes, even if the tab is refreshed.
                    </p>
                  </div>
                </label>

                <div className="space-y-2 rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] p-2.5 dark:border-white/10 dark:bg-white/[0.03]">
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={settings.allowEmergencyUnlock}
                      disabled={!settings.strictLock}
                      onChange={(e) => set('allowEmergencyUnlock', e.target.checked)}
                      className="accent-rose-500"
                    />
                    Hold-5s emergency unlock
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={settings.allowSnooze}
                      disabled={settings.strictLock}
                      onChange={(e) => set('allowSnooze', e.target.checked)}
                      className="accent-[#007AFF]"
                    />
                    Allow snooze ({settings.snoozeMinutes}m, max {settings.maxSnoozes === 0 ? '∞' : settings.maxSnoozes})
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-zinc-800 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={settings.showActivities}
                      onChange={(e) => set('showActivities', e.target.checked)}
                      className="accent-emerald-600"
                    />
                    Show movement suggestions
                  </label>
                </div>
              </div>

              {settings.allowSnooze && !settings.strictLock && (
                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-600 dark:text-zinc-300">
                  <label className="flex items-center gap-1.5">
                    Snooze length:
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={settings.snoozeMinutes}
                      onChange={(e) =>
                        set('snoozeMinutes', Math.max(1, Math.min(30, Number(e.target.value) || 5)))
                      }
                      className="w-12 rounded border border-zinc-900/15 bg-white px-1.5 py-0.5 tabular-nums outline-none dark:border-white/15 dark:bg-zinc-900"
                    />
                    min
                  </label>
                  <label className="flex items-center gap-1.5">
                    Max snoozes (0 = unlimited):
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={settings.maxSnoozes}
                      onChange={(e) =>
                        set('maxSnoozes', Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                      }
                      className="w-12 rounded border border-zinc-900/15 bg-white px-1.5 py-0.5 tabular-nums outline-none dark:border-white/15 dark:bg-zinc-900"
                    />
                  </label>
                </div>
              )}

              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Custom Break Message
                </label>
                <input
                  type="text"
                  value={settings.customMessage}
                  onChange={(e) => set('customMessage', e.target.value)}
                  placeholder="Stand up, stretch, and grab some water!"
                  className="w-full rounded-xl border border-zinc-900/12 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-900"
                />
              </div>
            </div>
          </section>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-zinc-900/10 px-5 py-3 dark:border-white/10">
          <span className="text-[11px] text-zinc-500">
            All settings auto-save immediately in this browser.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="glass-btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium"
          >
            <Check className="h-3.5 w-3.5" />
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

interface BreakLockOverlayProps {
  settings: BreakTimerSettings;
  lockedUntil: number;
  reason: string;
  snoozesUsed: number;
  onFinish: () => void;
  onSnooze: () => void;
}

export function BreakLockOverlay({
  settings,
  lockedUntil,
  reason,
  snoozesUsed,
  onFinish,
  onSnooze,
}: BreakLockOverlayProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [flashPhase, setFlashPhase] = useState(false);
  const [holdPct, setHoldPct] = useState(0);
  const holdTimerRef = useRef<number | null>(null);
  const [activity] = useState(
    () => SUGGESTED_ACTIVITIES[Math.floor(Math.random() * SUGGESTED_ACTIVITIES.length)]
  );

  // Trigger optional white screen flash pulses on entry
  useEffect(() => {
    if (!settings.flashScreen) return;
    let count = 0;
    const total = Math.max(1, Math.min(5, settings.flashCount)) * 2;
    const id = window.setInterval(() => {
      count++;
      setFlashPhase((prev) => !prev);
      if (count >= total) {
        window.clearInterval(id);
        setFlashPhase(false);
      }
    }, 180);
    return () => window.clearInterval(id);
  }, [settings.flashScreen, settings.flashCount]);

  // Repeat alarm while locked if requested
  useEffect(() => {
    if (!settings.soundEnabled || !settings.repeatAlarm) return;
    const id = window.setInterval(() => {
      playAlarmTone(settings.alarmSound, settings.alarmVolume);
    }, 15000);
    return () => window.clearInterval(id);
  }, [settings.soundEnabled, settings.repeatAlarm, settings.alarmSound, settings.alarmVolume]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= lockedUntil) {
        window.clearInterval(id);
        onFinish();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [lockedUntil, onFinish]);

  const stopHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldPct(0);
  };

  const startHold = () => {
    stopHold();
    const start = Date.now();
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / 5000) * 100);
      setHoldPct(pct);
      if (pct >= 100) {
        stopHold();
        onFinish();
      }
    }, 50);
  };

  useEffect(() => () => stopHold(), []);

  const remainingSec = Math.max(0, Math.ceil((lockedUntil - nowMs) / 1000));
  const totalSec = Math.max(60, settings.breakMinutes * 60);
  const progressPct = Math.min(100, Math.max(0, ((totalSec - remainingSec) / totalSec) * 100));
  const canSnooze =
    !settings.strictLock &&
    settings.allowSnooze &&
    (settings.maxSnoozes === 0 || snoozesUsed < settings.maxSnoozes);

  const themeCls =
    settings.screenTheme === 'light'
      ? 'bg-[#f8fafc] text-zinc-900'
      : settings.screenTheme === 'warm'
        ? 'bg-[#f6efe2] text-[#3a2f24]'
        : 'bg-[#09090b] text-zinc-50';

  return (
    <div
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center p-6 transition-colors duration-150 ${
        flashPhase ? 'bg-white text-zinc-900' : themeCls
      }`}
      role="alertdialog"
      aria-modal="true"
      aria-label="Break time"
    >
      <div className="animate-fade-slide-up flex max-w-md flex-col items-center text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-500 ring-8 ring-emerald-500/5">
          {settings.strictLock ? <Lock className="h-8 w-8" /> : <Footprints className="h-8 w-8" />}
        </div>

        <span className="rounded-full border border-current/15 px-3 py-1 text-[10.5px] font-semibold uppercase tracking-[0.2em] opacity-65">
          {reason || 'Time to Move'}
        </span>

        <h1
          className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{fontFamily: 'var(--font-display)'}}
        >
          Take a Break
        </h1>

        <p className="mt-3 text-sm leading-relaxed opacity-80">
          {settings.customMessage || 'Stand up, stretch your legs, and grab some water!'}
        </p>

        {/* Big Countdown */}
        <div className="mt-8 text-6xl font-semibold tracking-tight tabular-nums sm:text-7xl">
          {formatMmSs(remainingSec)}
        </div>

        {/* Progress Bar */}
        <div className="mt-4 h-2 w-64 overflow-hidden rounded-full bg-current/12">
          <div
            className="h-full bg-emerald-500 transition-all duration-300"
            style={{width: `${progressPct}%`}}
          />
        </div>

        {settings.showActivities && (
          <div className="mt-6 rounded-2xl border border-current/12 bg-current/[0.04] px-4 py-3 text-xs opacity-85">
            <span className="mr-1.5 font-semibold text-emerald-500">Try this:</span>
            {activity}
          </div>
        )}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {!settings.strictLock && (
            <button
              type="button"
              onClick={onFinish}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:bg-emerald-500"
            >
              End Break Early
            </button>
          )}
          {canSnooze && (
            <button
              type="button"
              onClick={onSnooze}
              className="rounded-xl border border-current/20 px-4 py-2.5 text-xs font-semibold transition hover:bg-current/10"
            >
              Snooze {settings.snoozeMinutes}m
            </button>
          )}
          {settings.strictLock && settings.allowEmergencyUnlock && (
            <button
              type="button"
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              className="relative overflow-hidden rounded-xl border border-rose-500/40 px-4 py-2.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/10 select-none"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 bg-rose-500/25 transition-all duration-75"
                style={{width: `${holdPct}%`}}
              />
              <span className="relative inline-flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                {holdPct > 0 ? 'Keep holding…' : 'Emergency Unlock (hold 5s)'}
              </span>
            </button>
          )}
        </div>

        {settings.strictLock && (
          <p className="mt-4 text-[10.5px] opacity-45">
            Strict lock is active — refreshing the page won&apos;t skip the timer.
          </p>
        )}
      </div>
    </div>
  );
}
