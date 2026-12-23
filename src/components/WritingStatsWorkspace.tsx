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
  Users,
  X,
} from 'lucide-react';
import type {CharacterProfile, WritingSession} from '../types.ts';
import {countWordStats, stripHtml, type FlatNoteRef} from '../utils/storage.ts';

interface WritingStatsWorkspaceProps {
  sessions: WritingSession[];
  notes?: FlatNoteRef[];
  characters?: CharacterProfile[];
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
  notes = [],
  characters = [],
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

  const {todayWords, streakDays, heatmapWeeks, activeDaysCount} = useMemo(() => {
    const dayTotals = new Map<string, number>();
    const toLocalKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    for (const s of sessions) {
      const dt = new Date(s.endedAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = toLocalKey(dt);
      dayTotals.set(key, (dayTotals.get(key) ?? 0) + Math.max(0, s.wordsWritten));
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

    // Build 16-week (112-day) heatmap aligned to Sunday-Saturday columns
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const start = new Date(end);
    start.setDate(end.getDate() - 111);
    start.setDate(start.getDate() - start.getDay());

    const weeks: {key: string; dateLabel: string; words: number; future: boolean}[][] = [];
    let currentWeek: {key: string; dateLabel: string; words: number; future: boolean}[] = [];
    let activeDays = 0;
    const walk = new Date(start);
    while (walk <= end || currentWeek.length > 0) {
      const key = toLocalKey(walk);
      const future = walk > end;
      const words = future ? 0 : dayTotals.get(key) ?? 0;
      if (!future && words > 0) activeDays += 1;
      currentWeek.push({
        key,
        dateLabel: walk.toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'}),
        words,
        future,
      });
      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }
      walk.setDate(walk.getDate() + 1);
      if (walk > end && currentWeek.length === 0) break;
    }

    return {
      todayWords: Math.max(0, todayNet),
      streakDays: streak,
      heatmapWeeks: weeks,
      activeDaysCount: activeDays,
    };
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

      {/* 16-Week Daily Writing Activity Heatmap */}
      <div className="mt-4 border-t border-zinc-900/[0.08] pt-3.5 dark:border-white/[0.08]">
        <div className="mb-2 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-zinc-700 dark:text-zinc-200">
            Daily Activity (last 16 weeks)
          </span>
          <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
            {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'}
          </span>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={`wk-${wIdx}`} className="flex flex-col gap-1">
                {week.map((day) => {
                  let cls = 'bg-zinc-900/[0.06] dark:bg-white/[0.07]';
                  if (day.future) {
                    cls = 'bg-transparent';
                  } else if (day.words > 0) {
                    const ratio = dailyWordGoal && dailyWordGoal > 0 ? day.words / dailyWordGoal : day.words / 500;
                    if (ratio >= 1) cls = 'bg-emerald-500 dark:bg-emerald-400';
                    else if (ratio >= 0.6) cls = 'bg-emerald-500/70 dark:bg-emerald-400/70';
                    else if (ratio >= 0.3) cls = 'bg-emerald-500/45 dark:bg-emerald-400/45';
                    else cls = 'bg-emerald-500/25 dark:bg-emerald-400/25';
                  }
                  return (
                    <span
                      key={day.key}
                      title={
                        day.future
                          ? ''
                          : `${day.dateLabel}: ${day.words.toLocaleString()} words`
                      }
                      className={`h-3 w-3 rounded-[3px] transition-transform hover:scale-125 ${cls}`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] text-zinc-500 dark:text-zinc-400">
          <span>Less</span>
          <span className="h-2.5 w-2.5 rounded-[2px] bg-zinc-900/[0.06] dark:bg-white/[0.07]" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/25 dark:bg-emerald-400/25" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/45 dark:bg-emerald-400/45" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500/70 dark:bg-emerald-400/70" />
          <span className="h-2.5 w-2.5 rounded-[2px] bg-emerald-500 dark:bg-emerald-400" />
          <span>More</span>
        </div>
      </div>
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

      {/* Character Arc & POV Balance */}
      {(notes.length > 0 || characters.length > 0) &&
        (() => {
          const charMap = new Map(characters.map((c) => [c.id, c]));
          const povMap = new Map<string, {name: string; color: string; chapters: number; words: number}>();
          let unassignedChapters = 0;
          let unassignedWords = 0;
          for (const ref of notes) {
            const wc = countWordStats(ref.node.content || '').words;
            const pid = ref.node.povCharacterId;
            if (pid && charMap.has(pid)) {
              const ch = charMap.get(pid)!;
              const prev = povMap.get(pid) ?? {
                name: ch.name,
                color: ch.accentColor || '#007AFF',
                chapters: 0,
                words: 0,
              };
              prev.chapters += 1;
              prev.words += wc;
              povMap.set(pid, prev);
            } else {
              unassignedChapters += 1;
              unassignedWords += wc;
            }
          }
          const povRows = Array.from(povMap.values()).sort((a, b) => b.words - a.words);
          const totalPovWords =
            povRows.reduce((acc, r) => acc + r.words, 0) + unassignedWords;

          const plainNotes = notes.map((ref) => stripHtml(ref.node.content || ''));
          const escapeRx = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const arcRows = characters
            .map((ch) => {
              const terms = [ch.name, ch.alias ?? ''].map((s) => s.trim()).filter((s) => s.length >= 2);
              let chaptersPresent = 0;
              let mentions = 0;
              if (terms.length > 0) {
                const rxs = Array.from(new Set(terms.map((t) => t.toLowerCase()))).map(
                  (t) => new RegExp(`\\b${escapeRx(t)}\\b`, 'gi')
                );
                for (const txt of plainNotes) {
                  let chHits = 0;
                  for (const rx of rxs) {
                    rx.lastIndex = 0;
                    const found = txt.match(rx);
                    if (found) chHits += found.length;
                  }
                  if (chHits > 0) {
                    chaptersPresent += 1;
                    mentions += chHits;
                  }
                }
              }
              return {ch, chaptersPresent, mentions};
            })
            .filter((r) => r.mentions > 0)
            .sort((a, b) => b.mentions - a.mentions)
            .slice(0, 8);
          const maxMentions = Math.max(1, ...arcRows.map((r) => r.mentions));

          if (povRows.length === 0 && arcRows.length === 0) return null;

          return (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {povRows.length > 0 && (
                <div className="rounded-3xl border border-white/55 bg-white/70 p-5 shadow-sm backdrop-blur-sm dark:border-white/12 dark:bg-zinc-900/62">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      <Users className="h-4 w-4 text-[#007AFF] dark:text-[#5AC8FA]" />
                      POV Word Balance
                    </h3>
                    <span className="text-[11px] text-zinc-500 tabular-nums">
                      {notes.length} chapter{notes.length === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="mb-3 flex h-3 w-full overflow-hidden rounded-full bg-zinc-900/10 dark:bg-white/10">
                    {povRows.map((row) => {
                      const pct = totalPovWords > 0 ? (row.words / totalPovWords) * 100 : 0;
                      return (
                        <div
                          key={row.name}
                          style={{width: `${pct}%`, backgroundColor: row.color}}
                          title={`${row.name}: ${row.words.toLocaleString()} words (${Math.round(pct)}%)`}
                        />
                      );
                    })}
                    {unassignedWords > 0 && (
                      <div
                        className="bg-zinc-400/50"
                        style={{width: `${totalPovWords > 0 ? (unassignedWords / totalPovWords) * 100 : 0}%`}}
                        title={`Unassigned POV: ${unassignedWords.toLocaleString()} words`}
                      />
                    )}
                  </div>
                  <ul className="space-y-1.5 text-xs">
                    {povRows.map((row) => {
                      const pct = totalPovWords > 0 ? Math.round((row.words / totalPovWords) * 100) : 0;
                      return (
                        <li key={row.name} className="flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-2 text-zinc-800 dark:text-zinc-200">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{backgroundColor: row.color}}
                            />
                            <span className="truncate font-medium">{row.name}</span>
                          </span>
                          <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
                            {row.chapters} ch · {row.words.toLocaleString()}w · {pct}%
                          </span>
                        </li>
                      );
                    })}
                    {unassignedChapters > 0 && (
                      <li className="flex items-center justify-between gap-2 text-zinc-500">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-zinc-400/60" />
                          Unassigned
                        </span>
                        <span className="tabular-nums">
                          {unassignedChapters} ch · {unassignedWords.toLocaleString()}w
                        </span>
                      </li>
                    )}
                  </ul>
                </div>
              )}

              {arcRows.length > 0 && (
                <div className="rounded-3xl border border-white/55 bg-white/70 p-5 shadow-sm backdrop-blur-sm dark:border-white/12 dark:bg-zinc-900/62">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-sm font-bold text-zinc-900 dark:text-zinc-50">
                      <TrendingUp className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                      Character Presence Across Chapters
                    </h3>
                    <span className="text-[11px] text-zinc-500">Top {arcRows.length}</span>
                  </div>
                  <div className="space-y-2.5">
                    {arcRows.map(({ch, chaptersPresent, mentions}) => (
                      <div key={ch.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                            {ch.name}
                          </span>
                          <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
                            {mentions}× in {chaptersPresent}/{notes.length} ch
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-900/10 dark:bg-white/10">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, Math.round((mentions / maxMentions) * 100))}%`,
                              backgroundColor: ch.accentColor || '#007AFF',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
    </div>
  );
}
