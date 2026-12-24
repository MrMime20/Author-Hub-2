import {useEffect, useRef, useState} from 'react';
import {
  Bell,
  BellOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Footprints,
  Lock,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Trash2,
  Volume2,
  X,
  Zap,
} from 'lucide-react';

export type AlarmSoundKind =
  | 'chime'
  | 'bell'
  | 'pulse'
  | 'digital'
  | 'gong'
  | 'marimba'
  | 'harp'
  | 'bowl'
  | 'triple'
  | 'kitchen';

export type BreakScreenTheme = 'dark' | 'light' | 'warm';
export type BreakCountdownStyle = 'clock' | 'ring' | 'both';
export type SettingsTab = 'basics' | 'alerts' | 'routine' | 'lock';

export type RoutineItemKind = 'reps' | 'timed' | 'task';

export interface RoutineItem {
  id: string;
  kind: RoutineItemKind;
  name: string;
  // For 'reps'
  sets?: number;
  reps?: number;
  // For 'timed'
  workSec?: number;
  restSec?: number;
  rounds?: number;
}

export interface CustomBreakPreset {
  id: string;
  name: string;
  settings: BreakTimerSettings;
}

export interface BreakTimerSettings {
  enabled: boolean;
  // Triggers
  useTimeTrigger: boolean;
  intervalMinutes: number;
  useWordTrigger: boolean;
  wordThreshold: number;
  // Smart pause & cycle
  pauseWhenIdle: boolean;
  idleMinutes: number;
  pauseWhenHidden: boolean;
  pauseDuringReadAloud: boolean;
  autoRestartAfterBreak: boolean;
  // Alerts & pre-warning
  warningMinutes: number;
  warningChime: boolean;
  soundEnabled: boolean;
  alarmSound: AlarmSoundKind;
  alarmVolume: number;
  repeatAlarm: boolean;
  breakEndChime: boolean;
  spokenAlert: boolean;
  spokenMessage: string;
  visualBorderCue: boolean;
  flashScreen: boolean;
  flashCount: number;
  browserNotification: boolean;
  // Workout / Tasks Routine
  routineEnabled: boolean;
  requireRoutineToUnlock: boolean;
  intervalSwitchBeep: boolean;
  autoAdvanceRoutine: boolean;
  routineItems: RoutineItem[];
  // Break screen & lock
  breakMinutes: number;
  countdownStyle: BreakCountdownStyle;
  guidedBreathing: boolean;
  strictLock: boolean;
  emergencyHoldSeconds: number;
  allowEmergencyUnlock: boolean;
  allowSnooze: boolean;
  snoozeMinutes: number;
  maxSnoozes: number;
  showActivities: boolean;
  autoCycleTips: boolean;
  customMessage: string;
  screenTheme: BreakScreenTheme;
}

export interface BreakTimerRuntime {
  elapsedSec: number;
  wordsAtCycleStart: number;
  lockedUntil: number | null;
  lockReason: string;
  snoozesUsed: number;
  breakActive: boolean;
  paused: boolean;
  breaksToday: number;
  breaksTotal: number;
  breaksDate: string;
  warningPlayed: boolean;
}

export const BREAK_SETTINGS_KEY = 'author_hub_break_timer_v1';
export const BREAK_RUNTIME_KEY = 'author_hub_break_lock_v1';
export const BREAK_PRESETS_KEY = 'author_hub_break_presets_v1';

export function todayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function makeItemId(): string {
  return `ri_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const ALARM_SOUND_OPTIONS: ReadonlyArray<{id: AlarmSoundKind; label: string}> = [
  {id: 'chime', label: 'Gentle Chime'},
  {id: 'bell', label: 'Double Bell'},
  {id: 'pulse', label: 'Soft Pulse'},
  {id: 'digital', label: 'Digital Alarm'},
  {id: 'gong', label: 'Warm Gong'},
  {id: 'marimba', label: 'Marimba Pop'},
  {id: 'harp', label: 'Rising Harp'},
  {id: 'bowl', label: 'Zen Singing Bowl'},
  {id: 'triple', label: 'Urgent Triple'},
  {id: 'kitchen', label: 'Classic Kitchen'},
];

const ROUTINE_TEMPLATES: ReadonlyArray<{
  id: string;
  label: string;
  detail: string;
  items: () => RoutineItem[];
}> = [
  {
    id: 'desk',
    label: 'Quick Desk Stretch',
    detail: '2 stretches · 1 water task',
    items: () => [
      {id: makeItemId(), kind: 'task', name: 'Walk to a window & drink water'},
      {id: makeItemId(), kind: 'timed', name: 'Shoulder & neck stretch', workSec: 20, restSec: 5, rounds: 2},
      {id: makeItemId(), kind: 'reps', name: 'Calf raises', sets: 2, reps: 15},
    ],
  },
  {
    id: 'plank',
    label: 'Core Plank Circuit',
    detail: 'Plank 20s / rest 10s × 3',
    items: () => [
      {id: makeItemId(), kind: 'timed', name: 'Plank hold', workSec: 20, restSec: 10, rounds: 3},
      {id: makeItemId(), kind: 'reps', name: 'Bodyweight squats', sets: 2, reps: 10},
    ],
  },
  {
    id: 'full',
    label: 'Full Body Reset',
    detail: 'Push-ups · Squats · Walk',
    items: () => [
      {id: makeItemId(), kind: 'reps', name: 'Push-ups', sets: 2, reps: 10},
      {id: makeItemId(), kind: 'reps', name: 'Squats', sets: 2, reps: 12},
      {id: makeItemId(), kind: 'timed', name: 'Wall sit', workSec: 25, restSec: 10, rounds: 2},
      {id: makeItemId(), kind: 'task', name: 'Walk around the room for 1 minute'},
    ],
  },
];

export const DEFAULT_BREAK_SETTINGS: BreakTimerSettings = {
  enabled: false,
  useTimeTrigger: true,
  intervalMinutes: 30,
  useWordTrigger: false,
  wordThreshold: 500,
  pauseWhenIdle: true,
  idleMinutes: 3,
  pauseWhenHidden: true,
  pauseDuringReadAloud: true,
  autoRestartAfterBreak: true,
  warningMinutes: 1,
  warningChime: false,
  soundEnabled: true,
  alarmSound: 'chime',
  alarmVolume: 0.7,
  repeatAlarm: false,
  breakEndChime: true,
  spokenAlert: false,
  spokenMessage: 'Time to stand up, stretch, and take a short break.',
  visualBorderCue: true,
  flashScreen: false,
  flashCount: 2,
  browserNotification: false,
  routineEnabled: false,
  requireRoutineToUnlock: false,
  intervalSwitchBeep: true,
  autoAdvanceRoutine: true,
  routineItems: [],
  breakMinutes: 5,
  countdownStyle: 'both',
  guidedBreathing: false,
  strictLock: false,
  emergencyHoldSeconds: 5,
  allowEmergencyUnlock: true,
  allowSnooze: true,
  snoozeMinutes: 5,
  maxSnoozes: 2,
  showActivities: true,
  autoCycleTips: false,
  customMessage: 'Stand up, stretch your legs, rest your eyes, and grab some water.',
  screenTheme: 'dark',
};

const BUILTIN_PRESETS: ReadonlyArray<{
  id: string;
  label: string;
  detail: string;
  apply: Partial<BreakTimerSettings>;
}> = [
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    detail: '25m write · 5m break',
    apply: {
      enabled: true,
      useTimeTrigger: true,
      intervalMinutes: 25,
      useWordTrigger: false,
      breakMinutes: 5,
      strictLock: false,
      guidedBreathing: false,
    },
  },
  {
    id: 'deep',
    label: 'Deep Draft',
    detail: '45m write · 10m break',
    apply: {
      enabled: true,
      useTimeTrigger: true,
      intervalMinutes: 45,
      useWordTrigger: false,
      breakMinutes: 10,
      strictLock: false,
      warningMinutes: 2,
    },
  },
  {
    id: 'sprint',
    label: 'Word Sprint',
    detail: 'Every 500 words',
    apply: {
      enabled: true,
      useTimeTrigger: false,
      useWordTrigger: true,
      wordThreshold: 500,
      breakMinutes: 5,
      strictLock: false,
    },
  },
  {
    id: 'strict',
    label: 'Strict Health',
    detail: '30m · locked 5m',
    apply: {
      enabled: true,
      useTimeTrigger: true,
      intervalMinutes: 30,
      useWordTrigger: false,
      breakMinutes: 5,
      strictLock: true,
      allowEmergencyUnlock: true,
      emergencyHoldSeconds: 10,
      flashScreen: true,
      flashCount: 2,
      guidedBreathing: true,
    },
  },
];

const SUGGESTED_ACTIVITIES = [
  'Walk around the room or refill your water glass.',
  '20-20-20 rule: look at something 20 feet away for 20 seconds.',
  'Roll your shoulders back 10 times and gently stretch your neck.',
  'Stand up, reach for the ceiling, and take 5 slow deep breaths.',
  'Do 10 calf raises or take a brisk hallway lap.',
  'Step near a window and let your eyes adjust to natural light.',
  'Interlace your fingers, flip your palms out, and stretch your wrists.',
  'Take a slow sip of water and shake out your hands and arms.',
];

export function loadBreakSettings(): BreakTimerSettings {
  try {
    const raw = localStorage.getItem(BREAK_SETTINGS_KEY);
    if (!raw) return DEFAULT_BREAK_SETTINGS;
    const p = JSON.parse(raw) as Partial<BreakTimerSettings>;
    const style: BreakCountdownStyle =
      p.countdownStyle === 'clock' || p.countdownStyle === 'ring' || p.countdownStyle === 'both'
        ? p.countdownStyle
        : 'both';
    return {
      ...DEFAULT_BREAK_SETTINGS,
      ...p,
      intervalMinutes: Math.max(1, Math.min(240, Number(p.intervalMinutes) || 30)),
      wordThreshold: Math.max(25, Math.min(10000, Number(p.wordThreshold) || 500)),
      idleMinutes: Math.max(1, Math.min(15, Number(p.idleMinutes) || 3)),
      warningMinutes: Math.max(0, Math.min(10, Number(p.warningMinutes ?? 1))),
      breakMinutes: Math.max(1, Math.min(60, Number(p.breakMinutes) || 5)),
      countdownStyle: style,
      emergencyHoldSeconds: Math.max(0, Math.min(60, Number(p.emergencyHoldSeconds ?? 5))),
      snoozeMinutes: Math.max(1, Math.min(30, Number(p.snoozeMinutes) || 5)),
      maxSnoozes: Math.max(0, Math.min(10, Number(p.maxSnoozes ?? 2))),
      alarmVolume: Math.max(0.1, Math.min(1, Number(p.alarmVolume ?? 0.7))),
      flashCount: Math.max(1, Math.min(5, Number(p.flashCount) || 2)),
      routineItems: Array.isArray(p.routineItems) ? p.routineItems : [],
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

export function loadCustomPresets(): CustomBreakPreset[] {
  try {
    const raw = localStorage.getItem(BREAK_PRESETS_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => x && x.id && x.name && x.settings) : [];
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: CustomBreakPreset[]): void {
  try {
    localStorage.setItem(BREAK_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // ignore
  }
}

export function loadBreakRuntime(currentWords: number): BreakTimerRuntime {
  const today = todayStamp();
  try {
    const raw = localStorage.getItem(BREAK_RUNTIME_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<BreakTimerRuntime>;
      const lockedUntil =
        typeof p.lockedUntil === 'number' && p.lockedUntil > Date.now() ? p.lockedUntil : null;
      const sameDay = p.breaksDate === today;
      return {
        elapsedSec: typeof p.elapsedSec === 'number' && p.elapsedSec >= 0 ? p.elapsedSec : 0,
        wordsAtCycleStart:
          typeof p.wordsAtCycleStart === 'number' ? p.wordsAtCycleStart : currentWords,
        lockedUntil,
        lockReason: typeof p.lockReason === 'string' ? p.lockReason : '',
        snoozesUsed: typeof p.snoozesUsed === 'number' ? p.snoozesUsed : 0,
        breakActive: Boolean(lockedUntil),
        paused: Boolean(p.paused),
        breaksToday: sameDay && typeof p.breaksToday === 'number' ? p.breaksToday : 0,
        breaksTotal: typeof p.breaksTotal === 'number' ? p.breaksTotal : 0,
        breaksDate: today,
        warningPlayed: Boolean(p.warningPlayed),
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
    breaksToday: 0,
    breaksTotal: 0,
    breaksDate: today,
    warningPlayed: false,
  };
}

export function saveBreakRuntime(rt: BreakTimerRuntime): void {
  try {
    localStorage.setItem(BREAK_RUNTIME_KEY, JSON.stringify(rt));
  } catch {
    // ignore
  }
}

export function speakBreakAlert(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text || 'Time to take a break!');
    utter.rate = 0.98;
    window.speechSynthesis.speak(utter);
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

    const tone = (
      freq: number,
      start: number,
      dur: number,
      type: OscillatorType = 'sine',
      gainScale = 1
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.001, now + start);
      g.gain.exponentialRampToValueAtTime(gainScale, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
      osc.connect(g);
      g.connect(master);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.06);
    };

    switch (kind) {
      case 'chime':
        tone(523.25, 0, 0.7, 'sine');
        tone(659.25, 0.14, 0.75, 'sine');
        tone(783.99, 0.28, 1.0, 'sine');
        break;
      case 'bell':
        tone(880, 0, 0.65, 'triangle');
        tone(1320, 0, 0.45, 'sine', 0.6);
        tone(880, 0.42, 0.85, 'triangle');
        tone(1320, 0.42, 0.55, 'sine', 0.6);
        break;
      case 'pulse':
        tone(392, 0, 0.35, 'sine');
        tone(392, 0.35, 0.35, 'sine');
        tone(523.25, 0.7, 0.55, 'sine');
        break;
      case 'digital':
        tone(960, 0, 0.13, 'square', 0.55);
        tone(960, 0.17, 0.13, 'square', 0.55);
        tone(960, 0.42, 0.13, 'square', 0.55);
        tone(960, 0.59, 0.13, 'square', 0.55);
        break;
      case 'gong':
        tone(110, 0, 2.2, 'sine', 1);
        tone(220.4, 0, 1.8, 'triangle', 0.45);
        tone(330.8, 0.02, 1.3, 'sine', 0.28);
        break;
      case 'marimba':
        tone(523.25, 0, 0.22, 'triangle');
        tone(659.25, 0.1, 0.22, 'triangle');
        tone(783.99, 0.2, 0.22, 'triangle');
        tone(1046.5, 0.3, 0.45, 'triangle');
        break;
      case 'harp':
        [261.63, 329.63, 392.0, 493.88, 523.25, 659.25].forEach((f, i) => {
          tone(f, i * 0.09, 0.9, 'sine', 0.65);
        });
        break;
      case 'bowl':
        tone(293.66, 0, 2.4, 'sine', 0.9);
        tone(587.9, 0, 1.9, 'sine', 0.35);
        tone(882.4, 0, 1.3, 'sine', 0.18);
        break;
      case 'triple':
        tone(1046.5, 0, 0.18, 'triangle', 0.85);
        tone(1046.5, 0.22, 0.18, 'triangle', 0.85);
        tone(1318.5, 0.44, 0.32, 'triangle', 0.95);
        break;
      case 'kitchen':
        for (let i = 0; i < 6; i++) {
          tone(1480, i * 0.075, 0.06, 'sawtooth', 0.38);
          tone(1975, i * 0.075 + 0.02, 0.05, 'sine', 0.45);
        }
        break;
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 2700);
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

function ToggleSwitch({
  checked,
  disabled,
  color = 'emerald',
  onChange,
  label,
}: {
  checked: boolean;
  disabled?: boolean;
  color?: 'emerald' | 'blue' | 'rose' | 'amber';
  onChange: (next: boolean) => void;
  label: string;
}) {
  const bgOn =
    color === 'blue'
      ? 'bg-[#007AFF]'
      : color === 'rose'
        ? 'bg-rose-500'
        : color === 'amber'
          ? 'bg-amber-500'
          : 'bg-emerald-500';
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] disabled:cursor-not-allowed disabled:opacity-40 ${
        checked ? bgOn : 'bg-zinc-900/18 dark:bg-white/20'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
          checked ? 'translate-x-[19px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

function SettingRow({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">{title}</div>
        {description && (
          <p className="mt-0.5 text-[11.5px] leading-snug text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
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
  const [tab, setTab] = useState<SettingsTab>('basics');
  const [testFlashing, setTestFlashing] = useState(false);
  const [customPresets, setCustomPresets] = useState<CustomBreakPreset[]>(() => loadCustomPresets());
  const [savingPreset, setSavingPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');

  // New routine item draft
  const [draftKind, setDraftKind] = useState<RoutineItemKind>('timed');
  const [draftName, setDraftName] = useState('');
  const [draftSets, setDraftSets] = useState(3);
  const [draftReps, setDraftReps] = useState(10);
  const [draftWork, setDraftWork] = useState(20);
  const [draftRest, setDraftRest] = useState(10);
  const [draftRounds, setDraftRounds] = useState(3);

  useEffect(() => {
    saveCustomPresets(customPresets);
  }, [customPresets]);

  if (!open) return null;

  const set = <K extends keyof BreakTimerSettings>(key: K, val: BreakTimerSettings[K]) => {
    onChangeSettings({...settings, [key]: val});
  };

  const wordsWritten = Math.max(0, currentBookWords - runtime.wordsAtCycleStart);
  const remainingSec = Math.max(0, settings.intervalMinutes * 60 - runtime.elapsedSec);

  const handleSavePreset = () => {
    const trimmed = newPresetName.trim();
    if (!trimmed) return;
    const preset: CustomBreakPreset = {
      id: `cp_${Date.now().toString(36)}`,
      name: trimmed,
      settings: JSON.parse(JSON.stringify(settings)) as BreakTimerSettings,
    };
    setCustomPresets((prev) => [...prev, preset]);
    setNewPresetName('');
    setSavingPreset(false);
  };

  const handleAddRoutineItem = () => {
    const name =
      draftName.trim() ||
      (draftKind === 'timed' ? 'Plank hold' : draftKind === 'reps' ? 'Push-ups' : 'Walk to a window');
    const item: RoutineItem =
      draftKind === 'reps'
        ? {
            id: makeItemId(),
            kind: 'reps',
            name,
            sets: Math.max(1, Math.min(20, draftSets)),
            reps: Math.max(1, Math.min(200, draftReps)),
          }
        : draftKind === 'timed'
          ? {
              id: makeItemId(),
              kind: 'timed',
              name,
              workSec: Math.max(5, Math.min(600, draftWork)),
              restSec: Math.max(0, Math.min(300, draftRest)),
              rounds: Math.max(1, Math.min(20, draftRounds)),
            }
          : {id: makeItemId(), kind: 'task', name};
    onChangeSettings({
      ...settings,
      routineEnabled: true,
      routineItems: [...settings.routineItems, item],
    });
    setDraftName('');
  };

  const triggerTestFlash = () => {
    setTestFlashing(true);
    let step = 0;
    const total = Math.max(1, Math.min(5, settings.flashCount)) * 2;
    const id = window.setInterval(() => {
      step++;
      setTestFlashing((prev) => !prev);
      if (step >= total) {
        window.clearInterval(id);
        setTestFlashing(false);
      }
    }, 160);
  };

  const handleToggleBrowserNotif = async (checked: boolean) => {
    if (!checked) {
      set('browserNotification', false);
      return;
    }
    if (typeof Notification === 'undefined') return;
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
      {testFlashing && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[120] bg-white/95 transition-opacity duration-100"
        />
      )}

      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-modal flex max-h-[88vh] w-full max-w-[580px] flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/16 dark:bg-zinc-900/95"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between px-6 pb-3 pt-5">
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/14 text-emerald-600 dark:bg-emerald-400/18 dark:text-emerald-300">
              <Footprints className="h-4.5 w-4.5" />
            </span>
            <div>
              <h3
                id="break-timer-title"
                className="text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Break Timer
              </h3>
              <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                {settings.enabled
                  ? [
                      runtime.paused ? 'Paused' : 'Running',
                      settings.useTimeTrigger ? `${formatMmSs(remainingSec)} left` : null,
                      settings.useWordTrigger
                        ? `${wordsWritten}/${settings.wordThreshold}w`
                        : null,
                      runtime.breaksToday > 0 ? `${runtime.breaksToday} today` : null,
                      runtime.breaksTotal > 0 ? `${runtime.breaksTotal} total` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                  : 'Off · Stored separately from your book save'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ToggleSwitch
              checked={settings.enabled}
              onChange={(v) => set('enabled', v)}
              label="Enable break timer"
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close break timer settings"
              className="glass-icon-btn h-7 w-7"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Live controls strip */}
        {settings.enabled && (
          <div className="flex shrink-0 items-center justify-between px-6 pb-3 text-[11.5px]">
            <span className="text-zinc-500 dark:text-zinc-400">
              {settings.strictLock ? 'Strict lock on' : 'Gentle reminder'}
              {settings.routineEnabled && settings.routineItems.length > 0
                ? ` · ${settings.routineItems.length} routine ${
                    settings.routineItems.length === 1 ? 'step' : 'steps'
                  }`
                : ''}
            </span>
            <div className="flex items-center gap-1.5">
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
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </div>
        )}

        {/* 4 Segmented Tabs */}
        <div className="shrink-0 px-6 pb-3">
          <div
            role="tablist"
            aria-label="Break timer sections"
            className="grid grid-cols-4 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.07]"
          >
            {(
              [
                {id: 'basics', label: 'Basics'},
                {id: 'alerts', label: 'Alerts'},
                {id: 'routine', label: 'Routine'},
                {id: 'lock', label: 'Lock Screen'},
              ] as const
            ).map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={`rounded-lg py-1.5 text-xs font-medium transition-all duration-200 ${
                    active
                      ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                  }`}
                >
                  {t.label}
                  {t.id === 'routine' && settings.routineEnabled && settings.routineItems.length > 0 && (
                    <span className="ml-1 text-[10px] text-emerald-500 tabular-nums">
                      ({settings.routineItems.length})
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
          {/* BASICS TAB */}
          {tab === 'basics' && (
            <div className="animate-fade-slide-up divide-y divide-zinc-900/[0.07] dark:divide-white/[0.08]">
              {/* Presets (Built-in + Custom) */}
              <div className="pb-4 pt-1">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    Presets
                  </span>
                  {!savingPreset && (
                    <button
                      type="button"
                      onClick={() => setSavingPreset(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#007AFF] hover:underline"
                    >
                      <Plus className="h-3 w-3" />
                      Save Current
                    </button>
                  )}
                </div>

                {savingPreset && (
                  <div className="mb-2.5 flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSavePreset();
                        if (e.key === 'Escape') setSavingPreset(false);
                      }}
                      placeholder="Preset name (e.g. Late Night Sprint)"
                      autoFocus
                      className="min-w-0 flex-1 rounded-lg border border-zinc-900/15 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                    />
                    <button
                      type="button"
                      onClick={handleSavePreset}
                      className="glass-btn-primary px-3 py-1.5 text-[11px] font-medium"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setSavingPreset(false)}
                      className="glass-btn px-2 py-1.5 text-[11px]"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  {BUILTIN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangeSettings({...settings, ...preset.apply})}
                      className="rounded-xl bg-zinc-900/[0.04] px-3 py-2 text-left transition hover:bg-zinc-900/[0.08] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                    >
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        {preset.label}
                      </div>
                      <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {preset.detail}
                      </div>
                    </button>
                  ))}
                  {customPresets.map((cp) => (
                    <div
                      key={cp.id}
                      className="group flex items-center justify-between rounded-xl bg-[#007AFF]/[0.07] px-3 py-2 transition hover:bg-[#007AFF]/[0.12] dark:bg-[#5AC8FA]/[0.1]"
                    >
                      <button
                        type="button"
                        onClick={() => onChangeSettings({...cp.settings})}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="truncate text-xs font-semibold text-[#0058B8] dark:text-[#7DD3FC]">
                          {cp.name}
                        </div>
                        <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                          {cp.settings.useTimeTrigger ? `${cp.settings.intervalMinutes}m` : ''}
                          {cp.settings.useTimeTrigger && cp.settings.useWordTrigger ? ' · ' : ''}
                          {cp.settings.useWordTrigger ? `${cp.settings.wordThreshold}w` : ''}
                          {cp.settings.routineEnabled && cp.settings.routineItems.length > 0
                            ? ` · ${cp.settings.routineItems.length} steps`
                            : ''}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomPresets((prev) => prev.filter((x) => x.id !== cp.id))
                        }
                        title={`Delete "${cp.name}"`}
                        className="ml-1.5 rounded-md p-1 text-zinc-400 opacity-70 transition hover:bg-rose-500/15 hover:text-rose-500 hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Time Trigger */}
              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Time Reminder
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Remind after writing for a set number of minutes
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.useTimeTrigger}
                    onChange={(v) => set('useTimeTrigger', v)}
                    label="Time reminder"
                  />
                </div>
                {settings.useTimeTrigger && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={240}
                      value={settings.intervalMinutes}
                      onChange={(e) =>
                        set('intervalMinutes', Math.max(1, Math.min(240, Number(e.target.value) || 1)))
                      }
                      className="w-16 rounded-lg border border-zinc-900/12 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                    />
                    <span className="text-xs text-zinc-500">min</span>
                    <div className="ml-auto flex gap-1">
                      {[15, 25, 30, 45, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => set('intervalMinutes', m)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                            settings.intervalMinutes === m
                              ? 'bg-emerald-500 text-white'
                              : 'bg-zinc-900/[0.05] text-zinc-600 hover:bg-zinc-900/10 dark:bg-white/[0.07] dark:text-zinc-300'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Word Trigger */}
              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Word Goal Reminder
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Take a break after writing a set number of new words
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.useWordTrigger}
                    color="blue"
                    onChange={(v) => set('useWordTrigger', v)}
                    label="Word goal reminder"
                  />
                </div>
                {settings.useWordTrigger && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="number"
                      min={25}
                      max={10000}
                      step={25}
                      value={settings.wordThreshold}
                      onChange={(e) =>
                        set('wordThreshold', Math.max(25, Math.min(10000, Number(e.target.value) || 250)))
                      }
                      className="w-20 rounded-lg border border-zinc-900/12 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                    />
                    <span className="text-xs text-zinc-500">words</span>
                    <div className="ml-auto flex gap-1">
                      {[250, 500, 1000, 1500].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => set('wordThreshold', w)}
                          className={`rounded-md px-2 py-1 text-[11px] font-medium tabular-nums transition ${
                            settings.wordThreshold === w
                              ? 'bg-[#007AFF] text-white'
                              : 'bg-zinc-900/[0.05] text-zinc-600 hover:bg-zinc-900/10 dark:bg-white/[0.07] dark:text-zinc-300'
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <SettingRow title="Break Length" description="Minimum countdown duration">
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={settings.breakMinutes}
                    onChange={(e) =>
                      set('breakMinutes', Math.max(1, Math.min(60, Number(e.target.value) || 1)))
                    }
                    className="w-16 rounded-lg border border-zinc-900/12 bg-white px-2.5 py-1 text-xs tabular-nums outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                  />
                  <span className="text-xs text-zinc-500">min</span>
                </div>
              </SettingRow>

              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Pause When Away
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Auto-pauses after {settings.idleMinutes} min without typing or clicks
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.pauseWhenIdle}
                    onChange={(v) => set('pauseWhenIdle', v)}
                    label="Pause when idle"
                  />
                </div>
                {settings.pauseWhenIdle && (
                  <div className="mt-2.5 flex items-center gap-2.5 pl-1">
                    <span className="text-[11px] text-zinc-500">Idle after</span>
                    <input
                      type="range"
                      min={1}
                      max={15}
                      value={settings.idleMinutes}
                      onChange={(e) => set('idleMinutes', Number(e.target.value))}
                      className="flex-1 accent-emerald-500"
                    />
                    <span className="w-10 text-right text-[11px] tabular-nums text-zinc-500">
                      {settings.idleMinutes}m
                    </span>
                  </div>
                )}
              </div>

              <SettingRow
                title="Pause When Tab Is Hidden"
                description="Stops counting while browsing another window"
              >
                <ToggleSwitch
                  checked={settings.pauseWhenHidden}
                  onChange={(v) => set('pauseWhenHidden', v)}
                  label="Pause when tab hidden"
                />
              </SettingRow>

              <SettingRow
                title="Pause During Read-Aloud"
                description="Waits until Reader Mode stops speaking"
              >
                <ToggleSwitch
                  checked={settings.pauseDuringReadAloud}
                  onChange={(v) => set('pauseDuringReadAloud', v)}
                  label="Pause during read aloud"
                />
              </SettingRow>

              <SettingRow
                title="Auto-Start Next Cycle"
                description="Begin the next countdown automatically after a break"
              >
                <ToggleSwitch
                  checked={settings.autoRestartAfterBreak}
                  onChange={(v) => set('autoRestartAfterBreak', v)}
                  label="Auto-start next cycle"
                />
              </SettingRow>
            </div>
          )}

          {/* ALERTS TAB */}
          {tab === 'alerts' && (
            <div className="animate-fade-slide-up divide-y divide-zinc-900/[0.07] dark:divide-white/[0.08]">
              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    {settings.soundEnabled ? (
                      <Bell className="h-4 w-4 text-amber-500" />
                    ) : (
                      <BellOff className="h-4 w-4 text-zinc-400" />
                    )}
                    <div>
                      <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                        Alarm Sound
                      </div>
                      <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                        10 built-in tones synthesized locally
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.soundEnabled}
                    color="amber"
                    onChange={(v) => set('soundEnabled', v)}
                    label="Audio alarm"
                  />
                </div>
                {settings.soundEnabled && (
                  <div className="mt-3 space-y-2.5 pl-6">
                    <div className="flex items-center gap-2">
                      <select
                        value={settings.alarmSound}
                        onChange={(e) => set('alarmSound', e.target.value as AlarmSoundKind)}
                        className="flex-1 rounded-lg border border-zinc-900/12 bg-white px-2.5 py-1.5 text-xs outline-none dark:border-white/15 dark:bg-zinc-800"
                      >
                        {ALARM_SOUND_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => playAlarmTone(settings.alarmSound, settings.alarmVolume)}
                        className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Test
                      </button>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-[11.5px] text-zinc-500">Volume</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1}
                        step={0.05}
                        value={settings.alarmVolume}
                        onChange={(e) => set('alarmVolume', Number(e.target.value))}
                        className="flex-1 accent-amber-500"
                      />
                      <span className="w-8 text-right text-[11px] tabular-nums text-zinc-500">
                        {Math.round(settings.alarmVolume * 100)}%
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Spoken Announcement */}
              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Spoken Reminder
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Reads a short reminder out loud when the break triggers
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.spokenAlert}
                    color="amber"
                    onChange={(v) => set('spokenAlert', v)}
                    label="Spoken reminder"
                  />
                </div>
                {settings.spokenAlert && (
                  <div className="mt-2.5 flex items-center gap-2 pl-1">
                    <input
                      type="text"
                      value={settings.spokenMessage}
                      onChange={(e) => set('spokenMessage', e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-zinc-900/12 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                    />
                    <button
                      type="button"
                      onClick={() => speakBreakAlert(settings.spokenMessage)}
                      className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                    >
                      Test
                    </button>
                  </div>
                )}
              </div>

              <SettingRow
                title="Repeat Alarm Every 15 Seconds"
                description="Helpful when wearing headphones or away from the desk"
              >
                <ToggleSwitch
                  checked={settings.repeatAlarm}
                  disabled={!settings.soundEnabled}
                  color="amber"
                  onChange={(v) => set('repeatAlarm', v)}
                  label="Repeat alarm"
                />
              </SettingRow>

              <SettingRow
                title="Chime When Break Finishes"
                description="Signals when you can return to writing"
              >
                <ToggleSwitch
                  checked={settings.breakEndChime}
                  color="amber"
                  onChange={(v) => set('breakEndChime', v)}
                  label="Chime when done"
                />
              </SettingRow>

              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      Heads-Up Warning
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Subtle pulsing screen edge before break starts
                    </p>
                  </div>
                  <div className="flex gap-1">
                    {[0, 1, 2, 5].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          set('warningMinutes', m);
                          if (m > 0) set('visualBorderCue', true);
                        }}
                        className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                          settings.warningMinutes === m
                            ? 'bg-amber-500 text-white'
                            : 'bg-zinc-900/[0.05] text-zinc-600 hover:bg-zinc-900/10 dark:bg-white/[0.07] dark:text-zinc-300'
                        }`}
                      >
                        {m === 0 ? 'Off' : `${m}m`}
                      </button>
                    ))}
                  </div>
                </div>
                {settings.warningMinutes > 0 && (
                  <div className="mt-2.5 flex items-center justify-between text-[11.5px] text-zinc-600 dark:text-zinc-300">
                    <span>Also play a soft warning chime</span>
                    <ToggleSwitch
                      checked={settings.warningChime}
                      color="amber"
                      onChange={(v) => set('warningChime', v)}
                      label="Soft warning chime"
                    />
                  </div>
                )}
              </div>

              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                      White Screen Flash
                    </div>
                    <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                      Pulses bright white to grab your attention immediately
                    </p>
                  </div>
                  <ToggleSwitch
                    checked={settings.flashScreen}
                    color="blue"
                    onChange={(v) => set('flashScreen', v)}
                    label="White screen flash"
                  />
                </div>
                {settings.flashScreen && (
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11.5px] text-zinc-500">
                      <span>Pulses:</span>
                      {[1, 2, 3, 4, 5].map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => set('flashCount', cnt)}
                          className={`h-6 w-6 rounded-md text-[11px] font-medium transition ${
                            settings.flashCount === cnt
                              ? 'bg-[#007AFF] text-white'
                              : 'bg-zinc-900/[0.05] text-zinc-600 dark:bg-white/[0.08] dark:text-zinc-300'
                          }`}
                        >
                          {cnt}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={triggerTestFlash}
                      className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                    >
                      <Zap className="h-3 w-3" />
                      Test Flash
                    </button>
                  </div>
                )}
              </div>

              <SettingRow
                title="Browser Notification"
                description="Desktop alert even if you are in another tab"
              >
                <ToggleSwitch
                  checked={settings.browserNotification}
                  color="blue"
                  onChange={(v) => void handleToggleBrowserNotif(v)}
                  label="Browser notification"
                />
              </SettingRow>
            </div>
          )}

          {/* ROUTINE (WORKOUT / TIMED EXERCISES / TASKS) TAB */}
          {tab === 'routine' && (
            <div className="animate-fade-slide-up divide-y divide-zinc-900/[0.07] dark:divide-white/[0.08]">
              <SettingRow
                title="Break Workout & Tasks"
                description="Add sets/reps, timed intervals (e.g. plank/rest), or quick tasks"
              >
                <ToggleSwitch
                  checked={settings.routineEnabled}
                  onChange={(v) => set('routineEnabled', v)}
                  label="Enable routine"
                />
              </SettingRow>

              <SettingRow
                title="Require Completion to Unlock"
                description="Even after the countdown hits 0:00, finish your steps first"
              >
                <ToggleSwitch
                  checked={settings.requireRoutineToUnlock}
                  disabled={!settings.routineEnabled || settings.routineItems.length === 0}
                  color="rose"
                  onChange={(v) => set('requireRoutineToUnlock', v)}
                  label="Require completion to unlock"
                />
              </SettingRow>

              <SettingRow
                title="Interval Transition Beep"
                description="Beep when switching between work and rest phases"
              >
                <ToggleSwitch
                  checked={settings.intervalSwitchBeep}
                  disabled={!settings.routineEnabled}
                  color="amber"
                  onChange={(v) => set('intervalSwitchBeep', v)}
                  label="Interval switch beep"
                />
              </SettingRow>

              {/* Starter Templates */}
              <div className="py-3">
                <div className="mb-2 text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                  Quick Starter Routines
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ROUTINE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() =>
                        onChangeSettings({
                          ...settings,
                          routineEnabled: true,
                          routineItems: tpl.items(),
                        })
                      }
                      className="rounded-xl bg-zinc-900/[0.04] px-2.5 py-2 text-left transition hover:bg-zinc-900/[0.08] dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
                    >
                      <div className="text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                        {tpl.label}
                      </div>
                      <div className="mt-0.5 text-[10px] text-zinc-500">{tpl.detail}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Current Steps List */}
              <div className="py-3">
                <div className="mb-2 text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                  Your Steps ({settings.routineItems.length})
                </div>
                {settings.routineItems.length === 0 ? (
                  <p className="py-2 text-xs text-zinc-400">
                    No steps yet — pick a starter above or add one below.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {settings.routineItems.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-xl bg-zinc-900/[0.04] px-3 py-2 text-xs dark:bg-white/[0.05]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <Dumbbell
                            className={`h-3.5 w-3.5 shrink-0 ${
                              item.kind === 'timed'
                                ? 'text-[#007AFF]'
                                : item.kind === 'reps'
                                  ? 'text-emerald-500'
                                  : 'text-amber-500'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-zinc-900 dark:text-zinc-100">
                              {item.name}
                            </div>
                            <div className="text-[10.5px] text-zinc-500 tabular-nums">
                              {item.kind === 'reps'
                                ? `${item.sets ?? 1} sets × ${item.reps ?? 10} reps`
                                : item.kind === 'timed'
                                  ? `${item.workSec ?? 20}s work / ${item.restSec ?? 10}s rest × ${item.rounds ?? 3} rounds`
                                  : 'Check-off task'}
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            set(
                              'routineItems',
                              settings.routineItems.filter((x) => x.id !== item.id)
                            )
                          }
                          aria-label={`Remove ${item.name}`}
                          className="rounded-md p-1 text-zinc-400 transition hover:bg-rose-500/15 hover:text-rose-500"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Add Step Form */}
              <div className="space-y-2.5 py-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    Add a Step
                  </span>
                  <div className="flex gap-1 rounded-lg bg-zinc-900/[0.06] p-0.5 text-[10.5px] dark:bg-white/[0.08]">
                    {(
                      [
                        {id: 'timed', label: 'Timed'},
                        {id: 'reps', label: 'Sets / Reps'},
                        {id: 'task', label: 'Task'},
                      ] as const
                    ).map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setDraftKind(k.id)}
                        className={`rounded-md px-2 py-0.5 font-medium transition ${
                          draftKind === k.id
                            ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                            : 'text-zinc-500'
                        }`}
                      >
                        {k.label}
                      </button>
                    ))}
                  </div>
                </div>

                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAddRoutineItem();
                  }}
                  placeholder={
                    draftKind === 'timed'
                      ? 'e.g. Plank hold'
                      : draftKind === 'reps'
                        ? 'e.g. Push-ups'
                        : 'e.g. Walk to the window & back'
                  }
                  className="w-full rounded-xl border border-zinc-900/12 bg-white px-3 py-1.5 text-xs outline-none focus:border-[#007AFF] dark:border-white/15 dark:bg-zinc-800"
                />

                {draftKind === 'reps' && (
                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-zinc-500">
                    <label className="flex items-center gap-1.5">
                      Sets
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={draftSets}
                        onChange={(e) => setDraftSets(Number(e.target.value) || 1)}
                        className="w-12 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      Reps each
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={draftReps}
                        onChange={(e) => setDraftReps(Number(e.target.value) || 1)}
                        className="w-14 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                  </div>
                )}

                {draftKind === 'timed' && (
                  <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-zinc-500">
                    <label className="flex items-center gap-1.5">
                      Work
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={draftWork}
                        onChange={(e) => setDraftWork(Number(e.target.value) || 10)}
                        className="w-14 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                      s
                    </label>
                    <label className="flex items-center gap-1.5">
                      Rest
                      <input
                        type="number"
                        min={0}
                        max={300}
                        value={draftRest}
                        onChange={(e) => setDraftRest(Math.max(0, Number(e.target.value) || 0))}
                        className="w-14 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                      s
                    </label>
                    <label className="flex items-center gap-1.5">
                      Rounds
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={draftRounds}
                        onChange={(e) => setDraftRounds(Number(e.target.value) || 1)}
                        className="w-12 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleAddRoutineItem}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Step
                </button>
              </div>
            </div>
          )}

          {/* LOCK SCREEN TAB */}
          {tab === 'lock' && (
            <div className="animate-fade-slide-up divide-y divide-zinc-900/[0.07] dark:divide-white/[0.08]">
              <div className="py-3">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Lock
                      className={`h-4 w-4 ${settings.strictLock ? 'text-rose-500' : 'text-zinc-400'}`}
                    />
                    <div>
                      <div className="text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                        Strict Lock Mode
                      </div>
                      <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                        Blocks the app until the break ends — even after reloading
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={settings.strictLock}
                    color="rose"
                    onChange={(v) => set('strictLock', v)}
                    label="Strict lock mode"
                  />
                </div>

                {settings.strictLock ? (
                  <div className="mt-3 flex items-center justify-between pl-6 text-[11.5px] text-zinc-600 dark:text-zinc-300">
                    <span>Emergency hold-to-unlock</span>
                    <div className="flex gap-1">
                      {[0, 5, 10, 30].map((sec) => {
                        const selected = settings.allowEmergencyUnlock
                          ? settings.emergencyHoldSeconds === sec
                          : sec === 0;
                        return (
                          <button
                            key={sec}
                            type="button"
                            onClick={() =>
                              onChangeSettings({
                                ...settings,
                                allowEmergencyUnlock: sec > 0,
                                emergencyHoldSeconds: sec > 0 ? sec : 5,
                              })
                            }
                            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                              selected
                                ? 'bg-rose-500 text-white'
                                : 'bg-zinc-900/[0.05] text-zinc-600 hover:bg-zinc-900/10 dark:bg-white/[0.08] dark:text-zinc-300'
                            }`}
                          >
                            {sec === 0 ? 'Off' : `${sec}s`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-2.5 pl-6">
                    <div className="flex items-center justify-between text-[11.5px] text-zinc-600 dark:text-zinc-300">
                      <span>Allow Snooze Button</span>
                      <ToggleSwitch
                        checked={settings.allowSnooze}
                        color="blue"
                        onChange={(v) => set('allowSnooze', v)}
                        label="Allow snooze"
                      />
                    </div>
                    {settings.allowSnooze && (
                      <div className="flex flex-wrap items-center gap-4 text-[11.5px] text-zinc-500">
                        <label className="flex items-center gap-1.5">
                          Snooze
                          <input
                            type="number"
                            min={1}
                            max={30}
                            value={settings.snoozeMinutes}
                            onChange={(e) =>
                              set('snoozeMinutes', Math.max(1, Math.min(30, Number(e.target.value) || 5)))
                            }
                            className="w-12 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 outline-none dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                          />
                          min
                        </label>
                        <label className="flex items-center gap-1.5">
                          Max
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={settings.maxSnoozes}
                            onChange={(e) =>
                              set('maxSnoozes', Math.max(0, Math.min(10, Number(e.target.value) || 0)))
                            }
                            className="w-12 rounded-md border border-zinc-900/12 bg-white px-1.5 py-0.5 text-center tabular-nums text-zinc-900 outline-none dark:border-white/15 dark:bg-zinc-800 dark:text-zinc-100"
                          />
                          <span className="text-[10.5px] opacity-75">(0 = unlimited)</span>
                        </label>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <SettingRow title="Screen Theme" description="Calm background for the break screen">
                <div className="flex items-center gap-1 rounded-lg bg-zinc-900/[0.06] p-0.5 text-[11px] dark:bg-white/[0.08]">
                  {(['dark', 'warm', 'light'] as const).map((th) => (
                    <button
                      key={th}
                      type="button"
                      onClick={() => set('screenTheme', th)}
                      className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                        settings.screenTheme === th
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {th}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow title="Countdown Display" description="Clock digits, progress ring, or both">
                <div className="flex items-center gap-1 rounded-lg bg-zinc-900/[0.06] p-0.5 text-[11px] dark:bg-white/[0.08]">
                  {(['clock', 'ring', 'both'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => set('countdownStyle', st)}
                      className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                        settings.countdownStyle === st
                          ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                          : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </SettingRow>

              <SettingRow
                title="Guided Breathing Circle"
                description="4-second inhale, hold, and exhale guide"
              >
                <ToggleSwitch
                  checked={settings.guidedBreathing}
                  onChange={(v) => set('guidedBreathing', v)}
                  label="Guided breathing circle"
                />
              </SettingRow>

              <SettingRow
                title="Movement Tips"
                description="Cycle through quick stretch & eye-rest ideas"
              >
                <ToggleSwitch
                  checked={settings.showActivities}
                  onChange={(v) => set('showActivities', v)}
                  label="Movement tips"
                />
              </SettingRow>

              {settings.showActivities && (
                <SettingRow
                  title="Auto-Cycle Tips"
                  description="Rotates to a new tip every 15 seconds"
                >
                  <ToggleSwitch
                    checked={settings.autoCycleTips}
                    onChange={(v) => set('autoCycleTips', v)}
                    label="Auto-cycle tips"
                  />
                </SettingRow>
              )}

              <div className="py-3">
                <label className="mb-1.5 block text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                  Personal Message
                </label>
                <input
                  type="text"
                  value={settings.customMessage}
                  onChange={(e) => set('customMessage', e.target.value)}
                  placeholder="Stand up, stretch, and grab some water."
                  className="w-full rounded-xl border border-zinc-900/12 bg-zinc-900/[0.025] px-3 py-2 text-xs outline-none transition focus:border-[#007AFF] focus:bg-white dark:border-white/14 dark:bg-white/[0.05] dark:focus:bg-zinc-800"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between border-t border-zinc-900/[0.08] px-6 py-3.5 dark:border-white/[0.08]">
          <button
            type="button"
            onClick={() => onChangeSettings({...DEFAULT_BREAK_SETTINGS, enabled: settings.enabled})}
            className="text-xs font-medium text-zinc-500 transition hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100"
          >
            Reset Defaults
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onTriggerBreakNow('Break Preview');
              }}
              className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Preview
            </button>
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
    </div>
  );
}

// ---------------------------------------------------------------------------
// Interactive Break / Strict Lock Overlay (with Tips Cycler & Routine Runner)
// ---------------------------------------------------------------------------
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
  const [breathPhase, setBreathPhase] = useState<'Inhale' | 'Hold' | 'Exhale'>('Inhale');
  const [tipIdx, setTipIdx] = useState(() => Math.floor(Math.random() * SUGGESTED_ACTIVITIES.length));
  const holdTimerRef = useRef<number | null>(null);

  // Workout / Routine completion state
  const activeRoutine = settings.routineEnabled ? settings.routineItems : [];
  const [setsDoneMap, setSetsDoneMap] = useState<Record<string, number>>({});
  const [tasksDoneMap, setTasksDoneMap] = useState<Record<string, boolean>>({});
  const [timedDoneMap, setTimedDoneMap] = useState<Record<string, boolean>>({});

  // Live interval timer state (for 'timed' exercises)
  const [runningTimedId, setRunningTimedId] = useState<string | null>(null);
  const [timedRound, setTimedRound] = useState(1);
  const [timedPhase, setTimedPhase] = useState<'work' | 'rest'>('work');
  const [timedSecLeft, setTimedSecLeft] = useState(0);
  const [timedPaused, setTimedPaused] = useState(false);

  const holdDurationSec = Math.max(5, settings.emergencyHoldSeconds || 5);

  const isItemComplete = (item: RoutineItem): boolean => {
    if (item.kind === 'task') return Boolean(tasksDoneMap[item.id]);
    if (item.kind === 'reps') return (setsDoneMap[item.id] ?? 0) >= (item.sets ?? 1);
    return Boolean(timedDoneMap[item.id]);
  };

  const completedCount = activeRoutine.filter(isItemComplete).length;
  const allRoutineDone = activeRoutine.length === 0 || completedCount === activeRoutine.length;
  const timerDone = nowMs >= lockedUntil;
  const routineGating = settings.requireRoutineToUnlock && activeRoutine.length > 0 && !allRoutineDone;

  // White screen flash pulses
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

  // Auto-cycle movement tips
  useEffect(() => {
    if (!settings.showActivities || !settings.autoCycleTips) return;
    const id = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % SUGGESTED_ACTIVITIES.length);
    }, 15000);
    return () => window.clearInterval(id);
  }, [settings.showActivities, settings.autoCycleTips]);

  // Guided breathing
  useEffect(() => {
    if (!settings.guidedBreathing) return;
    let tick = 0;
    const cycle: Array<'Inhale' | 'Hold' | 'Exhale'> = ['Inhale', 'Hold', 'Exhale'];
    const id = window.setInterval(() => {
      tick = (tick + 1) % 3;
      setBreathPhase(cycle[tick]);
    }, 4000);
    return () => window.clearInterval(id);
  }, [settings.guidedBreathing]);

  // Repeat alarm while locked
  useEffect(() => {
    if (!settings.soundEnabled || !settings.repeatAlarm) return;
    const id = window.setInterval(() => {
      playAlarmTone(settings.alarmSound, settings.alarmVolume);
    }, 15000);
    return () => window.clearInterval(id);
  }, [settings.soundEnabled, settings.repeatAlarm, settings.alarmSound, settings.alarmVolume]);

  // Main countdown loop (waits if routine completion is required!)
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      if (now >= lockedUntil && !routineGating) {
        window.clearInterval(id);
        onFinish();
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [lockedUntil, routineGating, onFinish]);

  // Live timed exercise interval runner (work -> rest -> next round -> done!)
  const runningItem = activeRoutine.find((it) => it.id === runningTimedId) ?? null;
  useEffect(() => {
    if (!runningItem || timedPaused) return;
    const totalRounds = runningItem.rounds ?? 3;
    const workSec = runningItem.workSec ?? 20;
    const restSec = runningItem.restSec ?? 10;

    const id = window.setInterval(() => {
      setTimedSecLeft((prev) => {
        if (prev > 1) return prev - 1;
        // Phase transition
        if (settings.intervalSwitchBeep) {
          playAlarmTone(timedPhase === 'work' ? 'pulse' : 'triple', Math.max(0.2, settings.alarmVolume * 0.7));
        }
        if (timedPhase === 'work') {
          if (timedRound >= totalRounds) {
            setTimedDoneMap((m) => ({...m, [runningItem.id]: true}));
            setRunningTimedId(null);
            return 0;
          }
          if (restSec > 0) {
            setTimedPhase('rest');
            return restSec;
          }
          setTimedRound((r) => r + 1);
          return workSec;
        }
        setTimedRound((r) => r + 1);
        setTimedPhase('work');
        return workSec;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [runningItem, timedPaused, timedPhase, timedRound, settings.intervalSwitchBeep, settings.alarmVolume]);

  const startTimedExercise = (item: RoutineItem) => {
    setRunningTimedId(item.id);
    setTimedRound(1);
    setTimedPhase('work');
    setTimedSecLeft(item.workSec ?? 20);
    setTimedPaused(false);
    if (settings.intervalSwitchBeep) {
      playAlarmTone('marimba', Math.max(0.2, settings.alarmVolume * 0.6));
    }
  };

  const skipTimedPhase = () => {
    if (!runningItem) return;
    const totalRounds = runningItem.rounds ?? 3;
    if (timedPhase === 'work' && timedRound >= totalRounds) {
      setTimedDoneMap((m) => ({...m, [runningItem.id]: true}));
      setRunningTimedId(null);
      return;
    }
    if (timedPhase === 'work' && (runningItem.restSec ?? 0) > 0) {
      setTimedPhase('rest');
      setTimedSecLeft(runningItem.restSec ?? 10);
    } else {
      setTimedRound((r) => r + 1);
      setTimedPhase('work');
      setTimedSecLeft(runningItem.workSec ?? 20);
    }
  };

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
    const totalMs = holdDurationSec * 1000;
    holdTimerRef.current = window.setInterval(() => {
      const pct = Math.min(100, ((Date.now() - start) / totalMs) * 100);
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
  const ringRadius = 68;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  const canSnooze =
    !settings.strictLock &&
    settings.allowSnooze &&
    (settings.maxSnoozes === 0 || snoozesUsed < settings.maxSnoozes);

  const themeCls =
    settings.screenTheme === 'light'
      ? 'bg-[#f8fafc] text-zinc-900'
      : settings.screenTheme === 'warm'
        ? 'bg-[#f5ede0] text-[#3a2f24]'
        : 'bg-[#09090b] text-zinc-50';

  const showClock = settings.countdownStyle === 'clock' || settings.countdownStyle === 'both';
  const showRing = settings.countdownStyle === 'ring' || settings.countdownStyle === 'both';

  return (
    <div
      className={`fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-y-auto p-6 transition-colors duration-150 ${
        flashPhase ? 'bg-white text-zinc-900' : themeCls
      }`}
      role="alertdialog"
      aria-modal="true"
      aria-label="Break time"
    >
      <div className="animate-fade-slide-up my-auto flex w-full max-w-lg flex-col items-center text-center">
        <div className="mb-2 text-[11px] font-medium uppercase tracking-[0.2em] opacity-55">
          {reason || 'Time to Move'}
        </div>

        <h1
          className="text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{fontFamily: 'var(--font-display)'}}
        >
          {timerDone && routineGating ? 'Finish Your Routine' : 'Take a Break'}
        </h1>

        <p className="mt-2 max-w-sm text-sm leading-relaxed opacity-75">
          {timerDone && routineGating
            ? 'Timer complete! Check off your remaining steps to jump back in.'
            : settings.customMessage || 'Stand up, stretch your legs, and grab some water.'}
        </p>

        {/* Countdown Display */}
        {!timerDone && (
          <div className="relative mt-5 flex items-center justify-center">
            {showRing && (
              <svg width="160" height="160" viewBox="0 0 160 160" className="-rotate-90">
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeWidth="6.5"
                />
                <circle
                  cx="80"
                  cy="80"
                  r={ringRadius}
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="6.5"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  className="transition-all duration-300"
                />
              </svg>
            )}
            <div
              className={
                showRing ? 'absolute inset-0 flex flex-col items-center justify-center' : ''
              }
            >
              {showClock ? (
                <div
                  className={`font-semibold tracking-tight tabular-nums ${
                    showRing ? 'text-4xl' : 'text-6xl'
                  }`}
                >
                  {formatMmSs(remainingSec)}
                </div>
              ) : (
                <span className="text-sm font-medium opacity-70 tabular-nums">
                  {Math.round(progressPct)}%
                </span>
              )}
              {settings.strictLock && showRing && (
                <Lock className="mt-1 h-3.5 w-3.5 opacity-45" />
              )}
            </div>
          </div>
        )}

        {/* Guided Breathing */}
        {settings.guidedBreathing && (
          <div className="mt-4 flex items-center gap-3 text-xs opacity-80">
            <span
              className={`h-3 w-3 rounded-full bg-emerald-500 transition-transform duration-[3800ms] ease-in-out ${
                breathPhase === 'Inhale'
                  ? 'scale-150 opacity-100'
                  : breathPhase === 'Hold'
                    ? 'scale-150 opacity-80'
                    : 'scale-75 opacity-45'
              }`}
            />
            <span className="w-14 text-left font-medium">{breathPhase}…</span>
          </div>
        )}

        {/* Interactive Workout / Tasks Checklist */}
        {activeRoutine.length > 0 && (
          <div className="mt-5 w-full space-y-2 rounded-2xl border border-current/12 bg-current/[0.04] p-4 text-left">
            <div className="mb-1 flex items-center justify-between text-[11px] font-medium uppercase tracking-wider opacity-65">
              <span>
                Routine · {completedCount}/{activeRoutine.length} done
              </span>
              {settings.requireRoutineToUnlock && <span>Required</span>}
            </div>

            {activeRoutine.map((item) => {
              const done = isItemComplete(item);
              const isRunning = runningTimedId === item.id;
              return (
                <div
                  key={item.id}
                  className={`rounded-xl border border-current/10 px-3 py-2.5 transition ${
                    done ? 'bg-emerald-500/12 opacity-80' : 'bg-current/[0.03]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`text-xs font-semibold ${done ? 'line-through' : ''}`}>
                        {item.name}
                      </div>
                      <div className="text-[10.5px] opacity-60 tabular-nums">
                        {item.kind === 'reps'
                          ? `${setsDoneMap[item.id] ?? 0}/${item.sets ?? 1} sets · ${item.reps ?? 10} reps`
                          : item.kind === 'timed'
                            ? `${item.workSec ?? 20}s work / ${item.restSec ?? 10}s rest × ${item.rounds ?? 3}`
                            : 'Simple task'}
                      </div>
                    </div>

                    {item.kind === 'task' && (
                      <button
                        type="button"
                        onClick={() =>
                          setTasksDoneMap((m) => ({...m, [item.id]: !m[item.id]}))
                        }
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          done
                            ? 'bg-emerald-500 text-white'
                            : 'border border-current/25 hover:bg-current/10'
                        }`}
                      >
                        {done ? 'Done' : 'Mark Done'}
                      </button>
                    )}

                    {item.kind === 'reps' && (
                      <div className="flex items-center gap-1">
                        {Array.from({length: item.sets ?? 1}).map((_, si) => {
                          const checked = (setsDoneMap[item.id] ?? 0) > si;
                          return (
                            <button
                              key={si}
                              type="button"
                              onClick={() =>
                                setSetsDoneMap((m) => ({
                                  ...m,
                                  [item.id]: checked ? si : si + 1,
                                }))
                              }
                              className={`flex h-6 w-6 items-center justify-center rounded-md text-[10.5px] font-bold transition ${
                                checked
                                  ? 'bg-emerald-500 text-white'
                                  : 'border border-current/25 opacity-75 hover:opacity-100'
                              }`}
                              title={`Set ${si + 1}`}
                            >
                              {checked ? <Check className="h-3 w-3" /> : si + 1}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {item.kind === 'timed' && !isRunning && (
                      <button
                        type="button"
                        onClick={() =>
                          done
                            ? setTimedDoneMap((m) => ({...m, [item.id]: false}))
                            : startTimedExercise(item)
                        }
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                          done
                            ? 'bg-emerald-500 text-white'
                            : 'bg-[#007AFF] text-white hover:bg-[#0066D6]'
                        }`}
                      >
                        {done ? (
                          'Done'
                        ) : (
                          <>
                            <Play className="h-3 w-3" />
                            Start
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {/* Live Interval Timer Bar */}
                  {item.kind === 'timed' && isRunning && (
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-current/10 pt-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                            timedPhase === 'work'
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          {timedPhase}
                        </span>
                        <span className="text-lg font-bold tabular-nums">{timedSecLeft}s</span>
                        <span className="text-[11px] opacity-65 tabular-nums">
                          Round {timedRound}/{item.rounds ?? 3}
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setTimedPaused((p) => !p)}
                          className="rounded-md border border-current/20 p-1 hover:bg-current/10"
                          title={timedPaused ? 'Resume' : 'Pause'}
                        >
                          {timedPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={skipTimedPhase}
                          className="rounded-md border border-current/20 p-1 hover:bg-current/10"
                          title="Skip phase"
                        >
                          <SkipForward className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Cycleable Movement Tip */}
        {settings.showActivities && (
          <div className="mt-5 flex w-full max-w-md items-center justify-between gap-2 rounded-xl border border-current/10 bg-current/[0.03] px-2 py-2 text-xs">
            <button
              type="button"
              onClick={() =>
                setTipIdx((prev) => (prev - 1 + SUGGESTED_ACTIVITIES.length) % SUGGESTED_ACTIVITIES.length)
              }
              aria-label="Previous movement tip"
              className="rounded-lg p-1 opacity-55 transition hover:bg-current/10 hover:opacity-100"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <p key={tipIdx} className="animate-fade-slide-up flex-1 leading-relaxed opacity-80">
              {SUGGESTED_ACTIVITIES[tipIdx]}
            </p>
            <button
              type="button"
              onClick={() => setTipIdx((prev) => (prev + 1) % SUGGESTED_ACTIVITIES.length)}
              aria-label="Next movement tip"
              className="rounded-lg p-1 opacity-55 transition hover:bg-current/10 hover:opacity-100"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {!settings.strictLock && !routineGating && (
            <button
              type="button"
              onClick={onFinish}
              className="rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:bg-emerald-500"
            >
              {timerDone ? 'Return to Writing' : 'End Break Early'}
            </button>
          )}
          {canSnooze && !timerDone && (
            <button
              type="button"
              onClick={onSnooze}
              className="rounded-xl border border-current/20 px-4 py-2.5 text-xs font-semibold transition hover:bg-current/10"
            >
              Snooze {settings.snoozeMinutes}m
            </button>
          )}
          {((settings.strictLock && settings.allowEmergencyUnlock) ||
            (routineGating && settings.allowEmergencyUnlock)) && (
            <button
              type="button"
              onPointerDown={startHold}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              className="relative select-none overflow-hidden rounded-xl border border-rose-500/40 px-4 py-2.5 text-xs font-medium text-rose-500 transition hover:bg-rose-500/10"
            >
              <span
                className="pointer-events-none absolute inset-y-0 left-0 bg-rose-500/25 transition-all duration-75"
                style={{width: `${holdPct}%`}}
              />
              <span className="relative inline-flex items-center gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5" />
                {holdPct > 0 ? 'Keep holding…' : `Hold ${holdDurationSec}s to Unlock`}
              </span>
            </button>
          )}
        </div>

        {settings.strictLock && (
          <p className="mt-3 text-[11px] opacity-40">
            Strict lock is on — refreshing won&apos;t skip this break.
          </p>
        )}
      </div>
    </div>
  );
}
