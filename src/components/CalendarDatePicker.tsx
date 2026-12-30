import {useEffect, useMemo, useState} from 'react';
import {Calendar, ChevronDown, ChevronUp, X} from 'lucide-react';
import type {CalendarDateRef, WorldCalendar} from '../types.ts';
import {
  createCalendarDateRef,
  findCalendarOrDefault,
  formatCalendarDate,
  getDaysInMonth,
  getSeasonForMonth,
  isLeapYearInEra,
  sortEras,
} from '../utils/calendar.ts';

interface CalendarDatePickerProps {
  calendars: WorldCalendar[];
  value?: CalendarDateRef;
  onChange: (date: CalendarDateRef | undefined, formattedLabel: string) => void;
  label?: string;
  compact?: boolean;
  defaultOpen?: boolean;
  onCreateCalendarHint?: () => void;
}

/**
 * Compact, era-aware custom calendar date picker.
 * Picking an era immediately swaps in that era's own months, day counts, leap days, and seasons.
 */
export function CalendarDatePicker({
  calendars,
  value,
  onChange,
  label = 'Link to calendar date',
  compact = false,
  defaultOpen = false,
}: CalendarDatePickerProps) {
  const [expanded, setExpanded] = useState(defaultOpen);

  const selectedCalendar = useMemo(
    () => findCalendarOrDefault(calendars, value?.calendarId),
    [calendars, value?.calendarId]
  );

  const [draftCalId, setDraftCalId] = useState(value?.calendarId ?? selectedCalendar?.id ?? '');
  const activeCal = useMemo(
    () => findCalendarOrDefault(calendars, draftCalId || value?.calendarId),
    [calendars, draftCalId, value?.calendarId]
  );

  const sortedEras = useMemo(
    () => (activeCal ? sortEras(activeCal.eras) : []),
    [activeCal]
  );

  const fallbackEra = useMemo(() => {
    if (!activeCal) return undefined;
    return (
      activeCal.eras.find((e) => e.id === value?.eraId) ??
      (activeCal.currentDate
        ? activeCal.eras.find((e) => e.id === activeCal.currentDate?.eraId)
        : undefined) ??
      sortedEras[sortedEras.length - 1] ??
      sortedEras[0]
    );
  }, [activeCal, sortedEras, value?.eraId]);

  const [draftEraId, setDraftEraId] = useState(value?.eraId ?? fallbackEra?.id ?? '');
  const [draftYearStr, setDraftYearStr] = useState(
    value ? String(value.eraYear) : String(activeCal?.currentDate?.eraYear ?? fallbackEra?.displayStartNumber ?? 1)
  );
  const [draftMonth, setDraftMonth] = useState(value?.monthIndex ?? 1);
  const [draftDay, setDraftDay] = useState(value?.day ?? 1);

  useEffect(() => {
    if (value) {
      setDraftCalId(value.calendarId);
      setDraftEraId(value.eraId);
      setDraftYearStr(String(value.eraYear));
      setDraftMonth(value.monthIndex);
      setDraftDay(value.day);
    }
  }, [value]);

  if (calendars.length === 0 || !activeCal || !fallbackEra) {
    return null;
  }

  const activeEra = activeCal.eras.find((e) => e.id === draftEraId) ?? fallbackEra;
  const parsedYear = Number.isFinite(Number(draftYearStr))
    ? Math.round(Number(draftYearStr))
    : activeEra.displayStartNumber ?? 1;
  const safeMonthIdx =
    activeEra.months.length > 0
      ? Math.max(1, Math.min(activeEra.months.length, draftMonth))
      : 1;
  const maxDay = getDaysInMonth(activeEra, safeMonthIdx, parsedYear);
  const safeDay = Math.max(1, Math.min(maxDay, draftDay));
  const activeMonth = activeEra.months[safeMonthIdx - 1];
  const activeSeason = getSeasonForMonth(activeEra, activeMonth);
  const isLeap = isLeapYearInEra(activeEra, parsedYear);

  const commitDate = (
    cal: WorldCalendar,
    eraId: string,
    eraYear: number,
    monthIndex: number,
    day: number
  ) => {
    const ref = createCalendarDateRef(cal, eraId, eraYear, monthIndex, day);
    if (!ref) return;
    const formatted = formatCalendarDate(calendars, ref);
    onChange(ref, formatted);
  };

  const formattedCurrent = value ? formatCalendarDate(calendars, value) : '';

  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
            value
              ? 'border-[#007AFF]/40 bg-[#007AFF]/10 text-[#0058B8] dark:border-[#5AC8FA]/40 dark:bg-[#0A84FF]/15 dark:text-[#7cc4ff]'
              : 'border-zinc-900/12 bg-white/60 text-zinc-600 hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-300 dark:hover:bg-white/[0.12]'
          }`}
        >
          <Calendar className="h-3 w-3" />
          <span>{value ? formattedCurrent : label}</span>
          {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>

        {value && (
          <button
            type="button"
            onClick={() => onChange(undefined, '')}
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10.5px] font-medium text-zinc-500 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400"
            title="Unlink calendar date"
          >
            <X className="h-3 w-3" />
            Clear
          </button>
        )}
      </div>

      {expanded && (
        <div
          className={`rounded-xl border border-zinc-900/10 bg-zinc-50/90 dark:border-white/12 dark:bg-zinc-950/60 ${
            compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
          }`}
        >
          {calendars.length > 1 && (
            <label className="block text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
              Calendar
              <select
                value={activeCal.id}
                onChange={(e) => {
                  const nextCal = calendars.find((c) => c.id === e.target.value);
                  if (!nextCal) return;
                  const nextEra = sortEras(nextCal.eras)[nextCal.eras.length - 1] ?? nextCal.eras[0];
                  const nextYear = nextCal.currentDate?.eraYear ?? nextEra.displayStartNumber ?? 1;
                  setDraftCalId(nextCal.id);
                  setDraftEraId(nextEra.id);
                  setDraftYearStr(String(nextYear));
                  setDraftMonth(1);
                  setDraftDay(1);
                  commitDate(nextCal, nextEra.id, nextYear, 1, 1);
                }}
                className="glass-input mt-0.5 w-full rounded-lg px-2 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              >
                {calendars.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Era switcher */}
          <div className="space-y-1">
            <span className="block text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
              Era
            </span>
            <div className="flex flex-wrap gap-1.5">
              {sortedEras.map((era) => {
                const selected = era.id === activeEra.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => {
                      const nextYear = era.displayStartNumber ?? 1;
                      setDraftEraId(era.id);
                      setDraftYearStr(String(nextYear));
                      setDraftMonth(1);
                      setDraftDay(1);
                      commitDate(activeCal, era.id, nextYear, 1, 1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                      selected
                        ? 'border-transparent text-white shadow-sm'
                        : 'border-zinc-900/12 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-white/12 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                    }`}
                    style={selected ? {backgroundColor: era.color} : undefined}
                  >
                    {!selected && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{backgroundColor: era.color}}
                      />
                    )}
                    <span>{era.abbrev || era.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className={`grid gap-2 ${compact ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-3'}`}>
            <label className="block text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
              Year ({activeEra.abbrev || 'Yr'})
              <input
                type="number"
                value={draftYearStr}
                onChange={(e) => {
                  const raw = e.target.value;
                  setDraftYearStr(raw);
                  const n = Number(raw);
                  if (raw.trim() !== '' && Number.isFinite(n)) {
                    commitDate(activeCal, activeEra.id, Math.round(n), safeMonthIdx, safeDay);
                  }
                }}
                className="glass-input mt-0.5 w-full rounded-lg px-2 py-1 text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
              />
            </label>

            <label className="block text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
              Month
              <select
                value={safeMonthIdx}
                onChange={(e) => {
                  const nextM = Number(e.target.value);
                  const nextMax = getDaysInMonth(activeEra, nextM, parsedYear);
                  const nextD = Math.min(safeDay, nextMax);
                  setDraftMonth(nextM);
                  setDraftDay(nextD);
                  commitDate(activeCal, activeEra.id, parsedYear, nextM, nextD);
                }}
                className="glass-input mt-0.5 w-full rounded-lg px-2 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              >
                {activeEra.months.map((m, idx) => {
                  const dim = getDaysInMonth(activeEra, idx + 1, parsedYear);
                  return (
                    <option
                      key={m.id}
                      value={idx + 1}
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {m.name} ({dim}d)
                    </option>
                  );
                })}
              </select>
            </label>

            <label className="block text-[10.5px] font-medium text-zinc-600 dark:text-zinc-400">
              Day (1–{maxDay})
              <input
                type="number"
                min={1}
                max={maxDay}
                value={safeDay}
                onChange={(e) => {
                  const nextD = Math.max(1, Math.min(maxDay, Math.round(Number(e.target.value) || 1)));
                  setDraftDay(nextD);
                  commitDate(activeCal, activeEra.id, parsedYear, safeMonthIdx, nextD);
                }}
                className="glass-input mt-0.5 w-full rounded-lg px-2 py-1 text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
              {activeSeason && (
                <span
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: `${activeSeason.color}20`,
                    color: activeSeason.color,
                  }}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{backgroundColor: activeSeason.color}}
                  />
                  {activeSeason.name}
                </span>
              )}
              {isLeap && (
                <span className="rounded-md bg-amber-500/15 px-1.5 py-0.5 font-medium text-amber-700 dark:text-amber-300">
                  Leap year
                </span>
              )}
              <span>
                {activeEra.months.length} months/yr
              </span>
            </div>

            {!value && (
              <button
                type="button"
                onClick={() =>
                  commitDate(activeCal, activeEra.id, parsedYear, safeMonthIdx, safeDay)
                }
                className="rounded-md bg-[#007AFF] px-2.5 py-1 text-[10.5px] font-medium text-white hover:bg-[#0066D6]"
              >
                Apply date
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
