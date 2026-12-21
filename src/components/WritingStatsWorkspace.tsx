import {useMemo, useState} from 'react';
import {
  ArrowUpRight,
  Check,
  Clock,
  FileText,
  Flame,
  Gauge,
  Pencil,
  PenLine,
  Play,
  Target,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {WritingSession} from '../types.ts';

interface WritingStatsWorkspaceProps {
  sessions: WritingSession[];
  searchQuery?: string;
  totalBookWords?: number;
  wordGoal?: number;
  dailyWordGoal?: number;
  onChangeGoals?: (goals: {wordGoal?: number; dailyWordGoal?: number}) => void;
  activeSessionSummary?: {
    fileName: string;
    elapsedSec: number;
    wordsWritten: number;
    wpm: number;
    paused: boolean;
    status?: 'waiting' | 'typing' | 'idle' | 'paused';
  } | null;
  onOpenNote: (fileId: string) => void;
  onDeleteSession: (sessionId: string) => void;
  onClearSessions: () => void;
  onStartTracking?: () => void;
}

type ChapterSortKey = 'wpm' | 'words' | 'time' | 'sessions';

export function formatDurationCompact(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatClockTimer(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WritingStatsWorkspace({
  sessions,
  searchQuery = '',
  totalBookWords = 0,
  wordGoal,
  dailyWordGoal,
  onChangeGoals,
  activeSessionSummary,
  onOpenNote,
  onDeleteSession,
  onClearSessions,
  onStartTracking,
}: WritingStatsWorkspaceProps) {
  const [chapterSort, setChapterSort] = useState<ChapterSortKey>('wpm');
  const [editingGoals, setEditingGoals] = useState(false);
  const [bookGoalDraft, setBookGoalDraft] = useState('');
  const [dailyGoalDraft, setDailyGoalDraft] = useState('');

  const {todayWords, streakDays} = useMemo(() => {
    const dayTotals = new Map<string, number>();
    const toLocalKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    for (const s of sessions) {
      const dt = new Date(s.endedAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = toLocalKey(dt);
      dayTotals.set(key, (dayTotals.get(key) ?? 0) + s.wordsWritten);
    }

    const now = new Date();
    const todayKey = toLocalKey(now);
    const todayNet = dayTotals.get(todayKey) ?? 0;

    // Count consecutive local calendar days with positive tracked words ending today or yesterday
    let streak = 0;
    const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if ((dayTotals.get(toLocalKey(cursor)) ?? 0) <= 0) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while ((dayTotals.get(toLocalKey(cursor)) ?? 0) > 0) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return {todayWords: Math.max(0, todayNet), streakDays: streak};
  }, [sessions]);

  const startEditGoals = () => {
    setBookGoalDraft(wordGoal ? String(wordGoal) : '');
    setDailyGoalDraft(dailyWordGoal ? String(dailyWordGoal) : '');
    setEditingGoals(true);
  };

  const handleSaveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedBook = Number(bookGoalDraft.replace(/,/g, '').trim());
    const parsedDaily = Number(dailyGoalDraft.replace(/,/g, '').trim());
    onChangeGoals?.({
      wordGoal: Number.isFinite(parsedBook) && parsedBook > 0 ? Math.round(parsedBook) : undefined,
      dailyWordGoal:
        Number.isFinite(parsedDaily) && parsedDaily > 0 ? Math.round(parsedDaily) : undefined,
    });
    setEditingGoals(false);
  };

  const overall = useMemo(() => {
    const totalSec = sessions.reduce((acc, s) => acc + Math.max(0, s.durationSec), 0);
    const totalWords = sessions.reduce((acc, s) => acc + s.wordsWritten, 0);
    const positiveWords = sessions.reduce((acc, s) => acc + Math.max(0, s.wordsWritten), 0);
    const avgWpm =
      totalSec > 0 ? Math.max(0, Number(((totalWords / totalSec) * 60).toFixed(1))) : 0;
    const bestWpm = sessions.reduce((best, s) => Math.max(best, s.wpm), 0);
    return {
      totalSec,
      totalWords,
      positiveWords,
      avgWpm,
      bestWpm,
      count: sessions.length,
    };
  }, [sessions]);

  const recentTrend = useMemo(() => {
    return [...sessions]
      .sort((a, b) => new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime())
      .slice(-20);
  }, [sessions]);

  const maxTrendWpm = useMemo(
    () => Math.max(10, ...recentTrend.map((s) => s.wpm), overall.avgWpm),
    [recentTrend, overall.avgWpm]
  );

  const chapterStats = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const map = new Map<
      string,
      {
        fileId: string;
        fileName: string;
        totalSec: number;
        totalWords: number;
        bestWpm: number;
        sessionsCount: number;
        lastEndedAt: number;
      }
    >();

    for (const s of sessions) {
      const endedMs = new Date(s.endedAt).getTime() || 0;
      const existing = map.get(s.fileId);
      if (existing) {
        existing.totalSec += Math.max(0, s.durationSec);
        existing.totalWords += s.wordsWritten;
        existing.bestWpm = Math.max(existing.bestWpm, s.wpm);
        existing.sessionsCount += 1;
        if (endedMs >= existing.lastEndedAt) {
          existing.lastEndedAt = endedMs;
          existing.fileName = s.fileName || existing.fileName;
        }
      } else {
        map.set(s.fileId, {
          fileId: s.fileId,
          fileName: s.fileName || 'Untitled Note',
          totalSec: Math.max(0, s.durationSec),
          totalWords: s.wordsWritten,
          bestWpm: s.wpm,
          sessionsCount: 1,
          lastEndedAt: endedMs,
        });
      }
    }

    let list = Array.from(map.values()).map((c) => ({
      ...c,
      avgWpm:
        c.totalSec > 0 ? Math.max(0, Number(((c.totalWords / c.totalSec) * 60).toFixed(1))) : 0,
    }));

    if (q) {
      list = list.filter((c) => c.fileName.toLowerCase().includes(q));
    }

    return list.sort((a, b) => {
      if (chapterSort === 'words') return b.totalWords - a.totalWords;
      if (chapterSort === 'time') return b.totalSec - a.totalSec;
      if (chapterSort === 'sessions') return b.sessionsCount - a.sessionsCount;
      return b.avgWpm - a.avgWpm;
    });
  }, [sessions, searchQuery, chapterSort]);

  const maxChapterWpm = useMemo(
    () => Math.max(1, ...chapterStats.map((c) => c.avgWpm)),
    [chapterStats]
  );

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...sessions].sort(
      (a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime()
    );
    if (!q) return sorted;
    return sorted.filter((s) => s.fileName.toLowerCase().includes(q));
  }, [sessions, searchQuery]);

  const bookPct =
    wordGoal && wordGoal > 0 ? Math.min(100, Math.round((totalBookWords / wordGoal) * 100)) : 0;
  const dailyPct =
    dailyWordGoal && dailyWordGoal > 0
      ? Math.min(100, Math.round((todayWords / dailyWordGoal) * 100))
      : 0;

  const goalsSection = (
    <div className="mb-5 rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
          <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Word-Count Targets
          </h3>
          {streakDays > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10.5px] font-medium tabular-nums text-amber-700 dark:bg-amber-400/18 dark:text-amber-300">
              <Flame className="h-3 w-3" />
              {streakDays}d streak
            </span>
          )}
        </div>
        {onChangeGoals && !editingGoals && (
          <button
            type="button"
            onClick={startEditGoals}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
          >
            <Pencil className="h-3 w-3" />
            {wordGoal || dailyWordGoal ? 'Edit goals' : 'Set goals'}
          </button>
        )}
      </div>

      {editingGoals ? (
        <form onSubmit={handleSaveGoals} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              Book target (words)
            </span>
            <input
              type="number"
              min={0}
              step={500}
              value={bookGoalDraft}
              onChange={(e) => setBookGoalDraft(e.target.value)}
              placeholder="e.g. 80000"
              className="glass-input w-full px-3 py-1.5 text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
              Daily target (words)
            </span>
            <input
              type="number"
              min={0}
              step={100}
              value={dailyGoalDraft}
              onChange={(e) => setDailyGoalDraft(e.target.value)}
              placeholder="e.g. 1000"
              className="glass-input w-full px-3 py-1.5 text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
            />
          </label>
          <div className="flex items-center gap-1.5">
            <button type="submit" className="glass-btn-primary flex-1 py-1.5 text-xs font-medium">
              <Check className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingGoals(false)}
              className="glass-btn h-8 w-8 p-0"
              aria-label="Cancel editing goals"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-200">Book Manuscript</span>
              <span className="tabular-nums text-zinc-600 dark:text-zinc-300">
                <strong className="font-semibold text-zinc-900 dark:text-zinc-50">
                  {totalBookWords.toLocaleString()}
                </strong>
                {wordGoal ? ` / ${wordGoal.toLocaleString()} words (${bookPct}%)` : ' words'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900/[0.08] dark:bg-white/[0.09]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#007AFF] to-[#5AC8FA] transition-all duration-300"
                style={{width: `${wordGoal ? bookPct : totalBookWords > 0 ? 100 : 0}%`, opacity: wordGoal ? 1 : 0.35}}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-zinc-700 dark:text-zinc-200">Today’s Session</span>
              <span className="tabular-nums text-zinc-600 dark:text-zinc-300">
                <strong className="font-semibold text-zinc-900 dark:text-zinc-50">
                  {todayWords.toLocaleString()}
                </strong>
                {dailyWordGoal
                  ? ` / ${dailyWordGoal.toLocaleString()} words (${dailyPct}%)`
                  : ' words tracked today'}
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900/[0.08] dark:bg-white/[0.09]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{
                  width: `${dailyWordGoal ? dailyPct : todayWords > 0 ? 100 : 0}%`,
                  opacity: dailyWordGoal ? 1 : 0.35,
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (sessions.length === 0 && !activeSessionSummary) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 sm:p-6">
        {goalsSection}
        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#007AFF]/12 text-[#0058B8] dark:bg-[#0A84FF]/20 dark:text-[#5AC8FA]">
            <Gauge className="h-7 w-7" />
          </div>
          <h3
            className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            No writing sessions yet
          </h3>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-zinc-600 dark:text-zinc-300/80">
            Open any note and click the <span className="font-medium">WPM</span> button in the top
            bar to track your speed. Pause anytime, stop to save, and your chapter averages will build
            up right here.
          </p>
          {onStartTracking && (
            <button
              type="button"
              onClick={onStartTracking}
              className="glass-btn-primary mt-5 flex items-center gap-1.5 px-4 py-2 text-xs font-medium"
            >
              <Play className="h-3.5 w-3.5" />
              Go to Notes & Start Tracking
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-5 sm:p-6">
      {/* Live Session Banner */}
      {activeSessionSummary && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#007AFF]/25 bg-[#007AFF]/[0.07] px-4 py-3 dark:border-[#5AC8FA]/25 dark:bg-[#0A84FF]/[0.12]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                activeSessionSummary.status === 'typing'
                  ? 'animate-pulse bg-emerald-500'
                  : activeSessionSummary.status === 'waiting'
                    ? 'bg-sky-500'
                    : 'bg-amber-500'
              }`}
            />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                {activeSessionSummary.status === 'waiting'
                  ? 'Ready — waiting to type'
                  : activeSessionSummary.status === 'idle'
                    ? 'Auto-paused (idle)'
                    : activeSessionSummary.paused
                      ? 'Session Paused'
                      : 'Tracking Now'}{' '}
                · {activeSessionSummary.fileName}
              </div>
              <div className="text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300/80">
                {formatClockTimer(activeSessionSummary.elapsedSec)} active ·{' '}
                {activeSessionSummary.wordsWritten >= 0 ? '+' : ''}
                {activeSessionSummary.wordsWritten} words ·{' '}
                {activeSessionSummary.elapsedSec >= 2
                  ? `${activeSessionSummary.wpm.toFixed(1)} WPM`
                  : '— WPM'}
              </div>
            </div>
          </div>
          {onStartTracking && (
            <button
              type="button"
              onClick={onStartTracking}
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              Return to Editor
            </button>
          )}
        </div>
      )}

      {/* Word-Count Targets */}
      {goalsSection}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <Gauge className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
            Avg WPM
          </div>
          <div
            className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {overall.avgWpm.toFixed(1)}
          </div>
          <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Weighted by active time
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <Flame className="h-3.5 w-3.5 text-amber-500" />
            Best WPM
          </div>
          <div
            className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {overall.bestWpm.toFixed(1)}
          </div>
          <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Peak saved session
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <PenLine className="h-3.5 w-3.5 text-emerald-500" />
            Total Words
          </div>
          <div
            className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {overall.totalWords.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Net tracked output
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <Clock className="h-3.5 w-3.5 text-indigo-500" />
            Active Time
          </div>
          <div
            className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {formatDurationCompact(overall.totalSec)}
          </div>
          <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Excludes paused time
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5 text-purple-500" />
            Sessions
          </div>
          <div
            className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50"
            style={{fontFamily: 'var(--font-display)'}}
          >
            {overall.count}
          </div>
          <div className="mt-0.5 text-[10.5px] text-zinc-500 dark:text-zinc-400">
            Across {chapterStats.length} {chapterStats.length === 1 ? 'note' : 'notes'}
          </div>
        </div>
      </div>

      {/* Recent WPM Trend */}
      {recentTrend.length > 0 && (
        <div className="mt-5 rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Recent Session Pace
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Last {recentTrend.length} saved {recentTrend.length === 1 ? 'session' : 'sessions'}{' '}
                compared to your {overall.avgWpm.toFixed(1)} WPM average
              </p>
            </div>
            <span className="rounded-full bg-[#007AFF]/10 px-2.5 py-0.5 text-[10.5px] font-medium tabular-nums text-[#0058B8] dark:bg-[#0A84FF]/20 dark:text-[#5AC8FA]">
              Peak {maxTrendWpm.toFixed(0)} WPM
            </span>
          </div>

          <div className="relative flex h-36 items-end gap-1.5 pt-3">
            {/* Average reference line */}
            {overall.avgWpm > 0 && (
              <div
                className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#007AFF]/50 dark:border-[#5AC8FA]/45"
                style={{
                  bottom: `${Math.min(100, Math.max(4, (overall.avgWpm / maxTrendWpm) * 100))}%`,
                }}
              />
            )}
            {recentTrend.map((s) => {
              const pct = Math.max(4, Math.min(100, (s.wpm / maxTrendWpm) * 100));
              const dateStr = new Date(s.endedAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              });
              const isAboveAvg = s.wpm >= overall.avgWpm && overall.avgWpm > 0;
              return (
                <div
                  key={s.id}
                  title={`${s.fileName} · ${dateStr}\n${s.wpm} WPM (${s.wordsWritten >= 0 ? '+' : ''}${s.wordsWritten} words in ${formatDurationCompact(s.durationSec)})`}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end"
                >
                  <span className="mb-1 hidden text-[9.5px] font-medium tabular-nums text-zinc-600 group-hover:block dark:text-zinc-300">
                    {Math.round(s.wpm)}
                  </span>
                  <div
                    className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                      isAboveAvg
                        ? 'bg-[#007AFF]/85 group-hover:bg-[#0058B8] dark:bg-[#0A84FF]/85 dark:group-hover:bg-[#5AC8FA]'
                        : 'bg-zinc-900/20 group-hover:bg-zinc-900/35 dark:bg-white/22 dark:group-hover:bg-white/38'
                    }`}
                    style={{height: `${pct}%`}}
                  />
                </div>
              );
            })}
          </div>
          <div className="mt-1.5 flex items-center justify-between text-[10px] text-zinc-500 dark:text-zinc-400">
            <span>
              {new Date(recentTrend[0].endedAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              })}
            </span>
            <span>
              {new Date(recentTrend[recentTrend.length - 1].endedAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          </div>
        </div>
      )}

      {/* Per-Chapter Average WPM */}
      <div className="mt-5 rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Average WPM by Chapter / Note
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Click any chapter to jump straight back to drafting
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-zinc-900/[0.05] p-0.5 dark:bg-white/[0.07]">
            {(
              [
                {key: 'wpm', label: 'Avg WPM'},
                {key: 'words', label: 'Words'},
                {key: 'time', label: 'Time'},
                {key: 'sessions', label: 'Sessions'},
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setChapterSort(opt.key)}
                className={`rounded-lg px-2 py-1 text-[10.5px] font-medium transition ${
                  chapterSort === opt.key
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-white/18 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300/75 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {chapterStats.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No matching chapters.
          </div>
        ) : (
          <div className="space-y-2">
            {chapterStats.map((ch) => {
              const barPct = Math.max(4, (ch.avgWpm / maxChapterWpm) * 100);
              return (
                <button
                  key={ch.fileId}
                  type="button"
                  onClick={() => onOpenNote(ch.fileId)}
                  className="group flex w-full flex-col gap-1.5 rounded-xl border border-transparent bg-zinc-900/[0.03] px-3 py-2.5 text-left transition hover:border-[#007AFF]/30 hover:bg-white/80 dark:bg-white/[0.04] dark:hover:border-[#5AC8FA]/30 dark:hover:bg-white/[0.08]"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-zinc-500 group-hover:text-[#007AFF] dark:text-zinc-400 dark:group-hover:text-[#5AC8FA]" />
                      <span className="truncate text-[13px] font-medium text-zinc-900 dark:text-zinc-100">
                        {ch.fileName}
                      </span>
                      <ArrowUpRight className="h-3 w-3 shrink-0 text-zinc-400 opacity-0 transition group-hover:opacity-100" />
                    </div>
                    <div className="flex shrink-0 items-center gap-3 text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300/80">
                      <span className="hidden sm:inline">
                        {ch.totalWords >= 0 ? '+' : ''}
                        {ch.totalWords.toLocaleString()} w
                      </span>
                      <span className="hidden md:inline">{formatDurationCompact(ch.totalSec)}</span>
                      <span className="hidden sm:inline text-zinc-400 dark:text-zinc-500">
                        {ch.sessionsCount}×
                      </span>
                      <span className="min-w-[68px] text-right font-semibold text-[#0058B8] dark:text-[#5AC8FA]">
                        {ch.avgWpm.toFixed(1)} WPM
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900/[0.07] dark:bg-white/[0.08]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#007AFF] to-[#5AC8FA]"
                      style={{width: `${barPct}%`}}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Saved Sessions History */}
      <div className="mt-5 rounded-2xl border border-zinc-900/8 bg-white/60 p-4 backdrop-blur-md dark:border-white/10 dark:bg-white/[0.06]">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Saved Sessions
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {filteredSessions.length} {filteredSessions.length === 1 ? 'record' : 'records'}
            </p>
          </div>
          {sessions.length > 0 && (
            <button
              type="button"
              onClick={onClearSessions}
              className="glass-btn px-2.5 py-1 text-[11px] font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300"
            >
              <Trash2 className="h-3 w-3" />
              Clear History
            </button>
          )}
        </div>

        {filteredSessions.length === 0 ? (
          <div className="py-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            No sessions match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-900/8 text-[10.5px] font-medium uppercase tracking-wide text-zinc-500 dark:border-white/10 dark:text-zinc-400">
                  <th className="py-2 pr-3">Date</th>
                  <th className="py-2 pr-3">Chapter / Note</th>
                  <th className="py-2 pr-3 text-right">Duration</th>
                  <th className="py-2 pr-3 text-right">Words</th>
                  <th className="py-2 pr-3 text-right">Avg WPM</th>
                  <th className="w-9 py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-900/5 dark:divide-white/5">
                {filteredSessions.map((s) => {
                  const dt = new Date(s.endedAt);
                  const dateLabel = dt.toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  });
                  const timeLabel = dt.toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  });
                  return (
                    <tr
                      key={s.id}
                      className="transition hover:bg-zinc-900/[0.025] dark:hover:bg-white/[0.04]"
                    >
                      <td className="whitespace-nowrap py-2.5 pr-3 text-zinc-600 dark:text-zinc-300/85">
                        <div>{dateLabel}</div>
                        <div className="text-[10.5px] text-zinc-400 dark:text-zinc-500">
                          {timeLabel}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <button
                          type="button"
                          onClick={() => onOpenNote(s.fileId)}
                          className="max-w-[240px] truncate text-left font-medium text-zinc-900 hover:text-[#007AFF] hover:underline dark:text-zinc-100 dark:hover:text-[#5AC8FA]"
                        >
                          {s.fileName}
                        </button>
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums text-zinc-600 dark:text-zinc-300/85">
                        {formatDurationCompact(s.durationSec)}
                      </td>
                      <td
                        className={`whitespace-nowrap py-2.5 pr-3 text-right tabular-nums font-medium ${
                          s.wordsWritten >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {s.wordsWritten >= 0 ? '+' : ''}
                        {s.wordsWritten.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap py-2.5 pr-3 text-right tabular-nums font-semibold text-[#0058B8] dark:text-[#5AC8FA]">
                        {s.wpm.toFixed(1)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteSession(s.id)}
                          title="Delete session"
                          aria-label="Delete session"
                          className="glass-icon-btn h-7 w-7 text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
