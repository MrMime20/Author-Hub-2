import {useMemo, useState} from 'react';
import {createPortal} from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Cake,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  GitBranch,
  MapPin,
  Plus,
  Settings2,
  Skull,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CalendarDateRef,
  CalendarEra,
  CalendarHoliday,
  CalendarMonth,
  CalendarSeason,
  CharacterProfile,
  StoryMap,
  Timeline,
  WorldCalendar,
} from '../types.ts';
import {
  calculateAgeBetweenDates,
  collectLoggedItemsForCalendar,
  compareCalendarDates,
  createCalendarDateRef,
  createCalendarPreset,
  eraYearToWorldYear,
  formatCalendarDate,
  formatEraRangeLabel,
  formatYearNumber,
  getDaysInMonth,
  getDaysInYear,
  getHolidaysForDate,
  getSeasonForMonth,
  getWeekdayIndex,
  isLeapYearInEra,
  sortEras,
  worldYearToEraYear,
  type CalendarLoggedItem,
} from '../utils/calendar.ts';
import {generateId} from '../utils/storage.ts';

const SWATCH_COLORS = [
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#dc2626',
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0d9488',
  '#0284c7',
  '#64748b',
];

interface CalendarWorkspaceProps {
  projectTitle: string;
  calendars: WorldCalendar[];
  activeCalendarId: string | null;
  timelines: Timeline[];
  maps: StoryMap[];
  characters: CharacterProfile[];
  onSelectCalendar: (id: string) => void;
  onChangeCalendars: (next: WorldCalendar[]) => void;
  onLogTimelineEvent: (payload: {
    timelineId?: string;
    title: string;
    summary: string;
    color: string;
    calendarDate: CalendarDateRef;
    dateLabel: string;
  }) => void;
  onOpenTimelineEvent: (timelineId: string, eventId: string) => void;
  onOpenMap: (mapId: string) => void;
  onOpenCharacter: (characterId: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

type SubTab = 'view' | 'configure' | 'log';

export function CalendarWorkspace({
  projectTitle,
  calendars,
  activeCalendarId,
  timelines,
  maps,
  characters,
  onSelectCalendar,
  onChangeCalendars,
  onLogTimelineEvent,
  onOpenTimelineEvent,
  onOpenMap,
  onOpenCharacter,
  onNotice,
}: CalendarWorkspaceProps) {
  const [subTab, setSubTab] = useState<SubTab>('view');
  const [deleteTarget, setDeleteTarget] = useState<WorldCalendar | null>(null);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [editingEraId, setEditingEraId] = useState<string | null>(null);
  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventSummary, setNewEventSummary] = useState('');
  const [newEventTimelineId, setNewEventTimelineId] = useState<string>('');
  const [newHolidayName, setNewHolidayName] = useState('');
  const [newHolidayMonthId, setNewHolidayMonthId] = useState('');
  const [newHolidayDay, setNewHolidayDay] = useState(1);
  const [newWeekday, setNewWeekday] = useState('');
  const [logFilter, setLogFilter] = useState<'all' | 'timeline' | 'map' | 'birthday' | 'deathday'>('all');

  const activeCalendar = useMemo(
    () =>
      calendars.find((c) => c.id === activeCalendarId) ??
      calendars.find((c) => c.isDefault) ??
      calendars[0] ??
      null,
    [calendars, activeCalendarId]
  );

  const orderedEras = useMemo(
    () => (activeCalendar ? sortEras(activeCalendar.eras) : []),
    [activeCalendar]
  );

  const [viewEraId, setViewEraId] = useState<string>('');
  const [viewYear, setViewYear] = useState<number>(1);
  const [viewMonthIndex, setViewMonthIndex] = useState<number>(1);
  const [lastSyncedCalId, setLastSyncedCalId] = useState<string | null>(null);

  // Sync viewed era/year/month when switching calendars
  if (activeCalendar && activeCalendar.id !== lastSyncedCalId) {
    setLastSyncedCalId(activeCalendar.id);
    const cur = activeCalendar.currentDate;
    const defaultEra =
      (cur && activeCalendar.eras.find((e) => e.id === cur.eraId)) ??
      orderedEras[orderedEras.length - 1] ??
      orderedEras[0];
    if (defaultEra) {
      setViewEraId(defaultEra.id);
      setViewYear(cur?.eraYear ?? defaultEra.displayStartNumber ?? 1);
      setViewMonthIndex(cur?.monthIndex ?? 1);
      setSelectedDay(cur?.day ?? 1);
      setEditingEraId(defaultEra.id);
    }
  }

  const viewEra = useMemo(() => {
    if (!activeCalendar) return null;
    return (
      activeCalendar.eras.find((e) => e.id === viewEraId) ??
      orderedEras[orderedEras.length - 1] ??
      orderedEras[0] ??
      null
    );
  }, [activeCalendar, orderedEras, viewEraId]);

  const configEra = useMemo(() => {
    if (!activeCalendar) return null;
    return activeCalendar.eras.find((e) => e.id === editingEraId) ?? orderedEras[0] ?? null;
  }, [activeCalendar, orderedEras, editingEraId]);

  const loggedItems = useMemo(() => {
    if (!activeCalendar) return [];
    const items = collectLoggedItemsForCalendar(activeCalendar.id, timelines, maps, characters);
    return items.sort((a, b) => compareCalendarDates(calendars, a.date, b.date));
  }, [activeCalendar, timelines, maps, characters, calendars]);

  const updateCalendar = (updater: (cal: WorldCalendar) => WorldCalendar) => {
    if (!activeCalendar) return;
    const now = new Date().toISOString();
    onChangeCalendars(
      calendars.map((c) =>
        c.id === activeCalendar.id ? {...updater(c), updatedAt: now} : c
      )
    );
  };

  const updateEra = (eraId: string, updater: (era: CalendarEra) => CalendarEra) => {
    updateCalendar((cal) => ({
      ...cal,
      eras: cal.eras.map((e) => (e.id === eraId ? updater(e) : e)),
    }));
  };

  const handleCreatePreset = (preset: 'bc-ad' | 'fantasy-ages' | 'blank') => {
    const cal = createCalendarPreset(preset);
    if (calendars.length > 0) cal.isDefault = false;
    onChangeCalendars([...calendars, cal]);
    onSelectCalendar(cal.id);
    setSubTab(preset === 'blank' ? 'configure' : 'view');
    onNotice(`Created calendar "${cal.name}".`);
  };

  const handleSetDefault = (calId: string) => {
    onChangeCalendars(calendars.map((c) => ({...c, isDefault: c.id === calId})));
    onNotice('Updated default book calendar.');
  };

  const handleDuplicate = (cal: WorldCalendar) => {
    const now = new Date().toISOString();
    const copy: WorldCalendar = {
      ...JSON.parse(JSON.stringify(cal)),
      id: generateId('cal'),
      name: `${cal.name} (Copy)`,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    };
    onChangeCalendars([...calendars, copy]);
    onSelectCalendar(copy.id);
    onNotice(`Duplicated "${cal.name}".`);
  };

  const handleDeleteConfirm = (cal: WorldCalendar) => {
    const next = calendars.filter((c) => c.id !== cal.id);
    if (cal.isDefault && next.length > 0) {
      next[0] = {...next[0], isDefault: true};
    }
    onChangeCalendars(next);
    if (activeCalendar?.id === cal.id) {
      onSelectCalendar(next[0]?.id ?? '');
    }
    setDeleteTarget(null);
    onNotice(`Deleted calendar "${cal.name}".`);
  };

  const handleStepMonth = (dir: -1 | 1) => {
    if (!viewEra || !activeCalendar) return;
    const totalMonths = Math.max(1, viewEra.months.length);
    let nextMonth = viewMonthIndex + dir;
    let nextYear = viewYear;
    if (nextMonth < 1) {
      // Going backward in time: descending eras INCREASE eraYear; ascending eras DECREASE
      const deltaWorld = -1;
      const curWorld = eraYearToWorldYear(viewEra, viewYear);
      const nextWorld = curWorld + deltaWorld;
      if (nextWorld < viewEra.startYear) {
        const idx = orderedEras.findIndex((e) => e.id === viewEra.id);
        if (idx > 0) {
          const prevEra = orderedEras[idx - 1];
          const targetWorld = prevEra.endYear ?? viewEra.startYear - 1;
          setViewEraId(prevEra.id);
          setViewYear(worldYearToEraYear(prevEra, targetWorld));
          setViewMonthIndex(Math.max(1, prevEra.months.length));
          setSelectedDay(1);
          return;
        }
      }
      nextYear = worldYearToEraYear(viewEra, nextWorld);
      nextMonth = totalMonths;
    } else if (nextMonth > totalMonths) {
      const curWorld = eraYearToWorldYear(viewEra, viewYear);
      const nextWorld = curWorld + 1;
      if (viewEra.endYear !== undefined && nextWorld > viewEra.endYear) {
        const idx = orderedEras.findIndex((e) => e.id === viewEra.id);
        if (idx >= 0 && idx < orderedEras.length - 1) {
          const nextEra = orderedEras[idx + 1];
          setViewEraId(nextEra.id);
          setViewYear(worldYearToEraYear(nextEra, nextEra.startYear));
          setViewMonthIndex(1);
          setSelectedDay(1);
          return;
        }
      }
      nextYear = worldYearToEraYear(viewEra, nextWorld);
      nextMonth = 1;
    }
    setViewYear(nextYear);
    setViewMonthIndex(nextMonth);
    setSelectedDay(1);
  };

  const handleSetPresentDate = (date: CalendarDateRef) => {
    updateCalendar((cal) => ({...cal, currentDate: date}));
    onNotice(`Set story present to ${formatCalendarDate(calendars, date)}.`);
  };

  const handleJumpToDate = (date: CalendarDateRef) => {
    setViewEraId(date.eraId);
    setViewYear(date.eraYear);
    setViewMonthIndex(date.monthIndex);
    setSelectedDay(date.day);
    setSubTab('view');
  };

  const handleQuickLogEvent = () => {
    if (!activeCalendar || !viewEra) return;
    const trimmed = newEventTitle.trim();
    if (!trimmed) {
      onNotice('Enter an event title first.', 'error');
      return;
    }
    const ref = createCalendarDateRef(
      activeCalendar,
      viewEra.id,
      viewYear,
      viewMonthIndex,
      selectedDay
    );
    if (!ref) return;
    onLogTimelineEvent({
      timelineId: newEventTimelineId || timelines[0]?.id,
      title: trimmed,
      summary: newEventSummary.trim(),
      color: viewEra.color,
      calendarDate: ref,
      dateLabel: formatCalendarDate(calendars, ref),
    });
    setNewEventTitle('');
    setNewEventSummary('');
  };

  // Empty state: choose a starter calendar
  if (calendars.length === 0 || !activeCalendar) {
    return (
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto p-6">
        <div className="w-full max-w-3xl space-y-6 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#007AFF]/12 text-[#007AFF] dark:bg-[#0A84FF]/20 dark:text-[#5AC8FA]">
            <CalendarDays className="h-7 w-7" />
          </div>
          <div className="space-y-2">
            <h2
              className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Custom Calendars for {projectTitle}
            </h2>
            <p className="mx-auto max-w-xl text-sm text-zinc-600 dark:text-zinc-300">
              Design world calendars with custom months, day lengths, weekdays, seasons, holidays, and
              multiple eras that each keep their own reckoning—then link dates straight into Timelines,
              Maps, and character birthdays.
            </p>
          </div>

          <div className="grid gap-4 text-left md:grid-cols-3">
            <button
              type="button"
              onClick={() => handleCreatePreset('bc-ad')}
              className="group rounded-2xl border border-zinc-900/10 bg-white/80 p-5 text-left transition-all hover:border-[#007AFF]/50 hover:bg-white hover:shadow-lg dark:border-white/12 dark:bg-zinc-900/75 dark:hover:border-[#5AC8FA]/50 dark:hover:bg-zinc-900"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                <Clock className="h-4.5 w-4.5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Dual Era: BC &amp; AD
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                6,000,000 BC – 0 BC counts down on 10 lunar months; 1 AD – 2026 AD counts forward on 12
                modern months with leap years.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#007AFF] group-hover:underline dark:text-[#5AC8FA]">
                Use template <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCreatePreset('fantasy-ages')}
              className="group rounded-2xl border border-zinc-900/10 bg-white/80 p-5 text-left transition-all hover:border-purple-500/50 hover:bg-white hover:shadow-lg dark:border-white/12 dark:bg-zinc-900/75 dark:hover:border-purple-400/50 dark:hover:bg-zinc-900"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-purple-500/15 text-purple-600 dark:text-purple-300">
                <Sparkles className="h-4.5 w-4.5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Chronicle of Ages
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                First Age (8 long months, 3 seasons) shifting into Second Age (12 balanced 30-day months,
                4 seasons).
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-purple-600 group-hover:underline dark:text-purple-300">
                Use template <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleCreatePreset('blank')}
              className="group rounded-2xl border border-zinc-900/10 bg-white/80 p-5 text-left transition-all hover:border-emerald-500/50 hover:bg-white hover:shadow-lg dark:border-white/12 dark:bg-zinc-900/75 dark:hover:border-emerald-400/50 dark:hover:bg-zinc-900"
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                <Plus className="h-4.5 w-4.5" />
              </span>
              <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                Start Blank
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                Build your own single or multi-era calendar from scratch with custom months, days, and
                seasons.
              </p>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 group-hover:underline dark:text-emerald-300">
                Create blank <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const safeMonthIdx =
    viewEra && viewEra.months.length > 0
      ? Math.max(1, Math.min(viewEra.months.length, viewMonthIndex))
      : 1;
  const activeMonth = viewEra?.months[safeMonthIdx - 1];
  const activeSeason = viewEra ? getSeasonForMonth(viewEra, activeMonth) : undefined;
  const daysInActiveMonth = viewEra ? getDaysInMonth(viewEra, safeMonthIdx, viewYear) : 30;
  const safeSelectedDay = Math.max(1, Math.min(daysInActiveMonth, selectedDay));
  const isLeapYear = viewEra ? isLeapYearInEra(viewEra, viewYear) : false;
  const daysInYear = viewEra ? getDaysInYear(viewEra, viewYear) : 365;
  const firstWeekdayIdx =
    viewEra && viewEra.weekdays.length > 0 ? getWeekdayIndex(viewEra, viewYear, safeMonthIdx, 1) : 0;

  const itemsInActiveMonth = loggedItems.filter(
    (item) =>
      viewEra &&
      item.date.eraId === viewEra.id &&
      item.date.eraYear === viewYear &&
      item.date.monthIndex === safeMonthIdx
  );

  // Also detect recurring birthdays/deathdays in this month from earlier years
  const viewedWorldYear = viewEra ? eraYearToWorldYear(viewEra, viewYear) : 0;
  const recurringBirthdaysInMonth = loggedItems.filter(
    (item) =>
      viewEra &&
      (item.kind === 'birthday' || item.kind === 'deathday') &&
      item.date.eraId === viewEra.id &&
      item.date.monthIndex === safeMonthIdx &&
      item.date.eraYear !== viewYear &&
      viewedWorldYear >= item.date.worldYear
  );

  const selectedDayRef =
    activeCalendar && viewEra
      ? createCalendarDateRef(activeCalendar, viewEra.id, viewYear, safeMonthIdx, safeSelectedDay)
      : null;

  const selectedDayExactItems = itemsInActiveMonth.filter((i) => i.date.day === safeSelectedDay);
  const selectedDayAnniversaries = recurringBirthdaysInMonth.filter((i) => {
    if (i.date.day !== safeSelectedDay) return false;
    if (!selectedDayRef) return false;
    return selectedDayRef.worldYear >= i.date.worldYear;
  });
  const selectedDayHolidays = viewEra
    ? getHolidaysForDate(viewEra, activeMonth?.id, safeSelectedDay)
    : [];

  const isPresentDay = (d: number) =>
    Boolean(
      activeCalendar.currentDate &&
        viewEra &&
        activeCalendar.currentDate.eraId === viewEra.id &&
        activeCalendar.currentDate.eraYear === viewYear &&
        activeCalendar.currentDate.monthIndex === safeMonthIdx &&
        activeCalendar.currentDate.day === d
    );

  const renderItemBadge = (item: CalendarLoggedItem, showAge = false) => {
    const refForAge = selectedDayRef ?? activeCalendar.currentDate;
    const age =
      showAge && item.kind === 'birthday' && refForAge
        ? calculateAgeBetweenDates(calendars, item.date, refForAge)
        : null;
    const Icon =
      item.kind === 'timeline'
        ? GitBranch
        : item.kind === 'map'
          ? MapPin
          : item.kind === 'birthday'
            ? Cake
            : Skull;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => {
          if (item.kind === 'timeline' && item.timelineId) {
            onOpenTimelineEvent(item.timelineId, item.id.replace(`tl-${item.timelineId}-`, ''));
          } else if (item.kind === 'map' && item.mapId) {
            onOpenMap(item.mapId);
          } else if (item.characterId) {
            onOpenCharacter(item.characterId);
          }
        }}
        className="flex w-full items-center gap-2.5 rounded-xl border border-zinc-900/10 bg-white/80 px-3 py-2 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.05] dark:hover:bg-white/[0.1]"
      >
        <span
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white"
          style={{backgroundColor: item.color}}
        >
          <Icon className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {item.title}
            {age !== null && (
              <span className="ml-1.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-700 dark:text-rose-300">
                Turns {age}
              </span>
            )}
          </div>
          <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
            {formatCalendarDate(calendars, item.date)}
            {item.subtitle ? ` · ${item.subtitle}` : ''}
          </div>
        </div>
      </button>
    );
  };

  const filteredLogItems = loggedItems.filter(
    (item) => logFilter === 'all' || item.kind === logFilter
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-zinc-900/10 px-4 py-2.5 dark:border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
            {(
              [
                {id: 'view', label: 'Calendar', Icon: CalendarDays},
                {id: 'configure', label: 'Eras & Rules', Icon: Settings2},
                {id: 'log', label: `All Dates (${loggedItems.length})`, Icon: Clock},
              ] as const
            ).map(({id, label, Icon}) => (
              <button
                key={id}
                type="button"
                onClick={() => setSubTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  subTab === id
                    ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {activeCalendar.currentDate && (
            <button
              type="button"
              onClick={() => handleJumpToDate(activeCalendar.currentDate!)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-300"
              title="Jump to story present date"
            >
              <Star className="h-3 w-3" />
              Present: {formatCalendarDate(calendars, activeCalendar.currentDate)}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {!activeCalendar.isDefault && (
            <button
              type="button"
              onClick={() => handleSetDefault(activeCalendar.id)}
              className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            >
              Set Default
            </button>
          )}
          <button
            type="button"
            onClick={() => handleCreatePreset('bc-ad')}
            className="glass-btn px-2.5 py-1 text-[11px] font-medium"
            title="New calendar from BC/AD preset"
          >
            <Plus className="h-3.5 w-3.5" />
            New Calendar
          </button>
          <button
            type="button"
            onClick={() => handleDuplicate(activeCalendar)}
            className="glass-icon-btn h-7 w-7"
            title="Duplicate calendar"
            aria-label="Duplicate calendar"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(activeCalendar)}
            className="glass-icon-btn h-7 w-7 text-red-600 dark:text-red-400"
            title="Delete calendar"
            aria-label="Delete calendar"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Sub-tab Content */}
      {subTab === 'view' && viewEra && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
          {/* Calendar Grid Column */}
          <div className="flex min-w-0 flex-1 flex-col overflow-y-auto p-4 sm:p-5">
            {/* Era Switcher Bar */}
            <div className="mb-3 flex flex-wrap items-center gap-1.5">
              {orderedEras.map((era) => {
                const selected = era.id === viewEra.id;
                return (
                  <button
                    key={era.id}
                    type="button"
                    onClick={() => {
                      setViewEraId(era.id);
                      const fallbackYr =
                        era.displayMode === 'descending' && era.endYear !== undefined
                          ? worldYearToEraYear(era, era.endYear)
                          : era.displayStartNumber ?? 1;
                      setViewYear(fallbackYr);
                      setViewMonthIndex(1);
                      setSelectedDay(1);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-all ${
                      selected
                        ? 'border-transparent text-white shadow-sm'
                        : 'border-zinc-900/10 bg-white/70 text-zinc-700 hover:bg-white dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.1]'
                    }`}
                    style={selected ? {backgroundColor: era.color} : undefined}
                  >
                    {!selected && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{backgroundColor: era.color}}
                      />
                    )}
                    <span>{era.name}</span>
                    <span className={`text-[10px] ${selected ? 'text-white/80' : 'text-zinc-500'}`}>
                      {formatEraRangeLabel(era)}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Month & Year Navigation */}
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-900/10 bg-white/75 px-4 py-3 dark:border-white/12 dark:bg-white/[0.04]">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleStepMonth(-1)}
                  className="glass-icon-btn h-8 w-8"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  value={safeMonthIdx}
                  onChange={(e) => {
                    setViewMonthIndex(Number(e.target.value));
                    setSelectedDay(1);
                  }}
                  className="glass-input rounded-xl px-3 py-1.5 text-sm font-semibold text-zinc-900 outline-none dark:text-zinc-50"
                >
                  {viewEra.months.map((m, idx) => (
                    <option
                      key={m.id}
                      value={idx + 1}
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {m.name} ({getDaysInMonth(viewEra, idx + 1, viewYear)} days)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => handleStepMonth(1)}
                  className="glass-icon-btn h-8 w-8"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>

                <div className="flex items-center gap-1.5 pl-1">
                  <input
                    type="number"
                    value={viewYear}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) setViewYear(Math.round(n));
                    }}
                    className="glass-input w-28 rounded-xl px-2.5 py-1.5 text-center text-sm font-semibold tabular-nums text-zinc-900 outline-none dark:text-zinc-50"
                    aria-label="Era year"
                  />
                  <span
                    className="rounded-lg px-2 py-1 text-xs font-semibold text-white"
                    style={{backgroundColor: viewEra.color}}
                  >
                    {viewEra.abbrev || 'YR'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {activeSeason && (
                  <span
                    className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-medium"
                    style={{
                      backgroundColor: `${activeSeason.color}20`,
                      color: activeSeason.color,
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{backgroundColor: activeSeason.color}}
                    />
                    {activeSeason.name}
                  </span>
                )}
                {isLeapYear && (
                  <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-medium text-amber-700 dark:text-amber-300">
                    Leap Year
                  </span>
                )}
                <span className="text-zinc-500 dark:text-zinc-400">
                  {viewEra.months.length} months · {daysInYear} days/yr
                </span>
              </div>
            </div>

            {/* Season Progress Strip across this Era's months */}
            <div className="mb-3 flex gap-1 overflow-x-auto pb-1">
              {viewEra.months.map((m, idx) => {
                const s = getSeasonForMonth(viewEra, m);
                const active = idx + 1 === safeMonthIdx;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setViewMonthIndex(idx + 1);
                      setSelectedDay(1);
                    }}
                    className={`min-w-[54px] flex-1 rounded-lg border px-1.5 py-1 text-center transition-all ${
                      active
                        ? 'border-zinc-900/25 bg-white font-semibold text-zinc-900 shadow-sm dark:border-white/35 dark:bg-zinc-800 dark:text-white'
                        : 'border-transparent bg-zinc-900/[0.04] text-zinc-500 hover:bg-zinc-900/[0.08] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:bg-white/[0.09]'
                    }`}
                    title={`${m.name} (${getDaysInMonth(viewEra, idx + 1, viewYear)}d)${s ? ` · ${s.name}` : ''}`}
                  >
                    <div
                      className="mx-auto mb-1 h-1 w-full rounded-full"
                      style={{backgroundColor: s?.color ?? '#94a3b8'}}
                    />
                    <span className="block truncate text-[10px]">{m.shortName || m.name.slice(0, 3)}</span>
                  </button>
                );
              })}
            </div>

            {/* Calendar Month Grid */}
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, viewEra.weekdays.length || 7)}, minmax(0, 1fr))`,
              }}
            >
              {(viewEra.weekdays.length > 0
                ? viewEra.weekdays
                : ['D1', 'D2', 'D3', 'D4', 'D5', 'D6', 'D7']
              ).map((wd) => (
                <div
                  key={wd}
                  className="py-1 text-center text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
                >
                  {wd}
                </div>
              ))}

              {/* Leading blank slots for weekday alignment */}
              {viewEra.weekdays.length > 0 &&
                Array.from({length: firstWeekdayIdx}).map((_, i) => (
                  <div key={`pad-${i}`} className="min-h-[68px] rounded-xl opacity-0 sm:min-h-[82px]" />
                ))}

              {Array.from({length: daysInActiveMonth}).map((_, i) => {
                const day = i + 1;
                const isSelected = day === safeSelectedDay;
                const isPresent = isPresentDay(day);
                const exact = itemsInActiveMonth.filter((it) => it.date.day === day);
                const anniv = recurringBirthdaysInMonth.filter((it) => it.date.day === day);
                const hols = getHolidaysForDate(viewEra, activeMonth?.id, day);
                const combined = [...exact, ...anniv];

                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setSelectedDay(day)}
                    className={`flex min-h-[68px] flex-col rounded-xl border p-1.5 text-left transition-all sm:min-h-[82px] sm:p-2 ${
                      isSelected
                        ? 'border-[#007AFF] bg-[#007AFF]/10 shadow-sm ring-1 ring-[#007AFF]/40 dark:border-[#5AC8FA] dark:bg-[#0A84FF]/18'
                        : isPresent
                          ? 'border-emerald-500/60 bg-emerald-500/10'
                          : 'border-zinc-900/10 bg-white/75 hover:bg-white dark:border-white/10 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isSelected
                            ? 'text-[#0058B8] dark:text-[#7cc4ff]'
                            : isPresent
                              ? 'text-emerald-700 dark:text-emerald-300'
                              : 'text-zinc-800 dark:text-zinc-200'
                        }`}
                      >
                        {day}
                      </span>
                      {isPresent && (
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Story Present" />
                      )}
                    </div>

                    <div className="mt-1 space-y-0.5 overflow-hidden">
                      {hols.slice(0, 1).map((h) => (
                        <div
                          key={h.id}
                          className="truncate rounded px-1 py-0.5 text-[9.5px] font-medium text-white"
                          style={{backgroundColor: h.color}}
                          title={h.name}
                        >
                          {h.name}
                        </div>
                      ))}
                      {combined.slice(0, hols.length > 0 ? 1 : 2).map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-1 truncate rounded bg-zinc-900/[0.06] px-1 py-0.5 text-[9.5px] font-medium text-zinc-700 dark:bg-white/[0.1] dark:text-zinc-200"
                          title={item.title}
                        >
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{backgroundColor: item.color}}
                          />
                          <span className="truncate">{item.title}</span>
                        </div>
                      ))}
                      {combined.length + hols.length > 2 && (
                        <div className="text-[9px] font-medium text-zinc-500 dark:text-zinc-400">
                          +{combined.length + hols.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Day Inspector & Quick Logger */}
          <aside className="flex w-full shrink-0 flex-col border-t border-zinc-900/10 bg-white/50 p-4 lg:w-80 lg:border-l lg:border-t-0 dark:border-white/10 dark:bg-zinc-950/30">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  {viewEra.name}
                </p>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  {safeSelectedDay} {activeMonth?.name}, {formatYearNumber(viewYear)} {viewEra.abbrev}
                </h3>
                {activeSeason && (
                  <p className="mt-0.5 text-xs font-medium" style={{color: activeSeason.color}}>
                    {activeSeason.name}
                  </p>
                )}
              </div>
              {selectedDayRef && (
                <button
                  type="button"
                  onClick={() => handleSetPresentDate(selectedDayRef)}
                  className="glass-btn shrink-0 px-2 py-1 text-[10.5px] font-medium"
                  title="Mark this date as Story Present for character ages"
                >
                  <Star className="h-3 w-3" />
                  Set Present
                </button>
              )}
            </div>

            <div className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto pr-0.5">
              {/* Holidays */}
              {selectedDayHolidays.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Holidays &amp; Festivals
                  </p>
                  {selectedDayHolidays.map((h) => (
                    <div
                      key={h.id}
                      className="rounded-xl border border-zinc-900/10 bg-white/80 px-3 py-2 dark:border-white/10 dark:bg-white/[0.06]"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{backgroundColor: h.color}}
                        />
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {h.name}
                        </span>
                      </div>
                      {h.description && (
                        <p className="mt-1 text-[11px] text-zinc-600 dark:text-zinc-400">
                          {h.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Events on this exact date */}
              <div className="space-y-1.5">
                <p className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                  Logged on This Date ({selectedDayExactItems.length})
                </p>
                {selectedDayExactItems.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Nothing logged on this exact date yet.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedDayExactItems.map((item) => renderItemBadge(item, false))}
                  </div>
                )}
              </div>

              {/* Recurring birthdays / anniversaries */}
              {selectedDayAnniversaries.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500">
                    Birthdays &amp; Anniversaries ({selectedDayAnniversaries.length})
                  </p>
                  <div className="space-y-1.5">
                    {selectedDayAnniversaries.map((item) => renderItemBadge(item, true))}
                  </div>
                </div>
              )}

              {/* Quick Log Event into Timeline */}
              <div className="space-y-2 border-t border-zinc-900/10 pt-3.5 dark:border-white/10">
                <p className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-800 dark:text-zinc-100">
                  <CalendarPlus className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                  Log Timeline Event Here
                </p>
                <input
                  type="text"
                  value={newEventTitle}
                  onChange={(e) => setNewEventTitle(e.target.value)}
                  placeholder="Event title..."
                  maxLength={120}
                  className="glass-input w-full rounded-xl px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100"
                />
                <textarea
                  value={newEventSummary}
                  onChange={(e) => setNewEventSummary(e.target.value)}
                  rows={2}
                  placeholder="Short note (optional)"
                  className="glass-input w-full resize-none rounded-xl px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100"
                />
                {timelines.length > 1 && (
                  <select
                    value={newEventTimelineId || timelines[0]?.id || ''}
                    onChange={(e) => setNewEventTimelineId(e.target.value)}
                    className="glass-input w-full rounded-xl px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                  >
                    {timelines.map((tl) => (
                      <option
                        key={tl.id}
                        value={tl.id}
                        className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                      >
                        {tl.name}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={handleQuickLogEvent}
                  className="glass-btn-primary w-full py-1.5 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add to Timeline
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Eras & Rules Builder */}
      {subTab === 'configure' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-4xl space-y-5">
            {/* Calendar Meta */}
            <div className="grid gap-3 rounded-2xl border border-zinc-900/10 bg-white/80 p-4 sm:grid-cols-2 dark:border-white/12 dark:bg-white/[0.04]">
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Calendar name
                <input
                  type="text"
                  value={activeCalendar.name}
                  onChange={(e) => updateCalendar((cal) => ({...cal, name: e.target.value}))}
                  maxLength={100}
                  className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 outline-none dark:text-zinc-100"
                />
              </label>
              <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Description
                <input
                  type="text"
                  value={activeCalendar.description ?? ''}
                  onChange={(e) => updateCalendar((cal) => ({...cal, description: e.target.value}))}
                  placeholder="Optional overview of how time works in this world..."
                  maxLength={400}
                  className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 outline-none dark:text-zinc-100"
                />
              </label>
            </div>

            {/* Eras List + Add Era */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                  Eras ({orderedEras.length})
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const last = orderedEras[orderedEras.length - 1];
                    const nextStart =
                      last?.endYear !== undefined ? last.endYear + 1 : (last?.startYear ?? 0) + 1000;
                    const newSeasonId = generateId('sea');
                    const newEra: CalendarEra = {
                      id: generateId('era'),
                      name: `Era ${orderedEras.length + 1}`,
                      abbrev: `E${orderedEras.length + 1}`,
                      startYear: nextStart,
                      displayMode: 'ascending',
                      displayStartNumber: 1,
                      color: SWATCH_COLORS[orderedEras.length % SWATCH_COLORS.length],
                      seasons: [{id: newSeasonId, name: 'Spring', color: '#22c55e'}],
                      months: last
                        ? last.months.map((m) => ({
                            ...m,
                            id: generateId('mon'),
                            seasonId: newSeasonId,
                          }))
                        : [
                            {
                              id: generateId('mon'),
                              name: 'Month 1',
                              shortName: 'M1',
                              days: 30,
                              seasonId: newSeasonId,
                            },
                          ],
                      weekdays: last?.weekdays?.length
                        ? [...last.weekdays]
                        : ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'],
                    };
                    updateCalendar((cal) => ({...cal, eras: [...cal.eras, newEra]}));
                    setEditingEraId(newEra.id);
                    onNotice(`Added era "${newEra.name}".`);
                  }}
                  className="glass-btn-primary px-3 py-1.5 text-xs font-medium"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Era
                </button>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Each era defines its own months, day lengths, weekdays, seasons, leap rules, and counting
                direction—so switching from e.g. <strong>6,000,000 BC – 0 BC</strong> to{' '}
                <strong>1 AD – 2026 AD</strong> automatically uses the right calendar rules.
              </p>

              <div className="flex flex-wrap gap-2">
                {orderedEras.map((era) => {
                  const selected = configEra?.id === era.id;
                  return (
                    <button
                      key={era.id}
                      type="button"
                      onClick={() => setEditingEraId(era.id)}
                      className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                        selected
                          ? 'border-transparent text-white shadow-sm'
                          : 'border-zinc-900/12 bg-white/80 text-zinc-800 hover:bg-white dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-200'
                      }`}
                      style={selected ? {backgroundColor: era.color} : undefined}
                    >
                      {!selected && (
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{backgroundColor: era.color}}
                        />
                      )}
                      <div>
                        <div className="font-semibold">{era.name}</div>
                        <div className={`text-[10px] ${selected ? 'text-white/80' : 'text-zinc-500'}`}>
                          {formatEraRangeLabel(era)} · {era.months.length} mo
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Era Editor */}
            {configEra && (
              <div className="space-y-5 rounded-2xl border border-zinc-900/10 bg-white/85 p-5 dark:border-white/12 dark:bg-white/[0.04]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-900/10 pb-3 dark:border-white/10">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{backgroundColor: configEra.color}}
                    />
                    <h4 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                      Editing: {configEra.name}
                    </h4>
                  </div>
                  {activeCalendar.eras.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const remaining = activeCalendar.eras.filter((e) => e.id !== configEra.id);
                        updateCalendar((cal) => ({...cal, eras: remaining}));
                        setEditingEraId(remaining[0]?.id ?? null);
                        onNotice(`Removed era "${configEra.name}".`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove Era
                    </button>
                  )}
                </div>

                {/* Era Identity & Year Range */}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 lg:col-span-2">
                    Era name
                    <input
                      type="text"
                      value={configEra.name}
                      onChange={(e) => updateEra(configEra.id, (er) => ({...er, name: e.target.value}))}
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Abbreviation
                    <input
                      type="text"
                      value={configEra.abbrev}
                      onChange={(e) => updateEra(configEra.id, (er) => ({...er, abbrev: e.target.value}))}
                      placeholder="BC, AD, FA..."
                      maxLength={16}
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                  <div>
                    <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Color
                    </span>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {SWATCH_COLORS.slice(0, 8).map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateEra(configEra.id, (er) => ({...er, color: hex}))}
                          className={`h-5 w-5 rounded-full border ${
                            configEra.color.toLowerCase() === hex.toLowerCase()
                              ? 'border-white ring-2 ring-[#007AFF]'
                              : 'border-white/40'
                          }`}
                          style={{backgroundColor: hex}}
                          aria-label={`Color ${hex}`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Start world year
                    <input
                      type="number"
                      value={configEra.startYear}
                      onChange={(e) =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          startYear: Math.round(Number(e.target.value) || 0),
                        }))
                      }
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    End world year (blank = open)
                    <input
                      type="number"
                      value={configEra.endYear ?? ''}
                      onChange={(e) =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          endYear:
                            e.target.value.trim() === ''
                              ? undefined
                              : Math.round(Number(e.target.value) || 0),
                        }))
                      }
                      placeholder="Open-ended"
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Counting direction
                    <select
                      value={configEra.displayMode}
                      onChange={(e) =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          displayMode: e.target.value as CalendarEra['displayMode'],
                        }))
                      }
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm text-zinc-900 outline-none dark:text-zinc-100"
                    >
                      <option value="ascending" className="bg-white dark:bg-zinc-900">
                        Ascending (like AD)
                      </option>
                      <option value="descending" className="bg-white dark:bg-zinc-900">
                        Descending (like BC)
                      </option>
                      <option value="world" className="bg-white dark:bg-zinc-900">
                        Raw World Year
                      </option>
                    </select>
                  </label>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Starts at / ends at #
                    <input
                      type="number"
                      value={configEra.displayStartNumber ?? 1}
                      onChange={(e) =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          displayStartNumber: Math.round(Number(e.target.value) || 0),
                        }))
                      }
                      className="glass-input mt-1 w-full rounded-xl px-3 py-1.5 text-sm tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                </div>

                <div className="rounded-xl bg-zinc-900/[0.04] px-3 py-2 text-xs text-zinc-600 dark:bg-white/[0.05] dark:text-zinc-300">
                  Live preview: <strong>{formatEraRangeLabel(configEra)}</strong> ·{' '}
                  {configEra.months.length} months ·{' '}
                  {configEra.months.reduce((a, m) => a + m.days, 0)} base days/year
                </div>

                {/* Seasons */}
                <div className="space-y-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Seasons ({configEra.seasons.length})
                    </h5>
                    <button
                      type="button"
                      onClick={() =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          seasons: [
                            ...er.seasons,
                            {
                              id: generateId('sea'),
                              name: `Season ${er.seasons.length + 1}`,
                              color: SWATCH_COLORS[er.seasons.length % SWATCH_COLORS.length],
                            },
                          ],
                        }))
                      }
                      className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                    >
                      <Plus className="h-3 w-3" />
                      Add Season
                    </button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                    {configEra.seasons.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center gap-2 rounded-xl border border-zinc-900/10 bg-white/75 p-2 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <input
                          type="color"
                          value={s.color}
                          onChange={(e) =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              seasons: er.seasons.map((x) =>
                                x.id === s.id ? {...x, color: e.target.value} : x
                              ),
                            }))
                          }
                          className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent"
                          aria-label={`Color for ${s.name}`}
                        />
                        <input
                          type="text"
                          value={s.name}
                          onChange={(e) =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              seasons: er.seasons.map((x) =>
                                x.id === s.id ? {...x, name: e.target.value} : x
                              ),
                            }))
                          }
                          className="min-w-0 flex-1 bg-transparent text-xs font-medium text-zinc-900 outline-none dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              seasons: er.seasons.filter((x) => x.id !== s.id),
                              months: er.months.map((m) =>
                                m.seasonId === s.id ? {...m, seasonId: undefined} : m
                              ),
                            }))
                          }
                          className="text-zinc-400 hover:text-red-500"
                          aria-label={`Delete ${s.name}`}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Months */}
                <div className="space-y-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Months ({configEra.months.length})
                    </h5>
                    <button
                      type="button"
                      onClick={() =>
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          months: [
                            ...er.months,
                            {
                              id: generateId('mon'),
                              name: `Month ${er.months.length + 1}`,
                              shortName: `M${er.months.length + 1}`,
                              days: 30,
                              seasonId: er.seasons[0]?.id,
                            },
                          ],
                        }))
                      }
                      className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                    >
                      <Plus className="h-3 w-3" />
                      Add Month
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {configEra.months.map((m, idx) => (
                      <div
                        key={m.id}
                        className="flex flex-wrap items-center gap-2 rounded-xl border border-zinc-900/10 bg-white/75 px-3 py-2 dark:border-white/10 dark:bg-white/[0.04]"
                      >
                        <span className="w-5 text-[11px] font-semibold tabular-nums text-zinc-400">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={m.name}
                          onChange={(e) =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              months: er.months.map((x) =>
                                x.id === m.id ? {...x, name: e.target.value} : x
                              ),
                            }))
                          }
                          placeholder="Month name"
                          className="glass-input min-w-[120px] flex-1 rounded-lg px-2.5 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                        />
                        <input
                          type="text"
                          value={m.shortName ?? ''}
                          onChange={(e) =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              months: er.months.map((x) =>
                                x.id === m.id ? {...x, shortName: e.target.value} : x
                              ),
                            }))
                          }
                          placeholder="Abbr"
                          maxLength={10}
                          className="glass-input w-16 rounded-lg px-2 py-1 text-center text-xs text-zinc-900 outline-none dark:text-zinc-100"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={1}
                            max={200}
                            value={m.days}
                            onChange={(e) =>
                              updateEra(configEra.id, (er) => ({
                                ...er,
                                months: er.months.map((x) =>
                                  x.id === m.id
                                    ? {
                                        ...x,
                                        days: Math.max(
                                          1,
                                          Math.min(200, Math.round(Number(e.target.value) || 1))
                                        ),
                                      }
                                    : x
                                ),
                              }))
                            }
                            className="glass-input w-16 rounded-lg px-2 py-1 text-center text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
                          />
                          <span className="text-[11px] text-zinc-500">days</span>
                        </div>
                        <select
                          value={m.seasonId ?? ''}
                          onChange={(e) =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              months: er.months.map((x) =>
                                x.id === m.id
                                  ? {...x, seasonId: e.target.value || undefined}
                                  : x
                              ),
                            }))
                          }
                          className="glass-input rounded-lg px-2 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                        >
                          <option value="" className="bg-white dark:bg-zinc-900">
                            No season
                          </option>
                          {configEra.seasons.map((s) => (
                            <option
                              key={s.id}
                              value={s.id}
                              className="bg-white dark:bg-zinc-900"
                            >
                              {s.name}
                            </option>
                          ))}
                        </select>
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              updateEra(configEra.id, (er) => {
                                const arr = [...er.months];
                                [arr[idx - 1], arr[idx]] = [arr[idx], arr[idx - 1]];
                                return {...er, months: arr};
                              })
                            }
                            className="glass-icon-btn h-6 w-6 disabled:opacity-30"
                            aria-label="Move month up"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === configEra.months.length - 1}
                            onClick={() =>
                              updateEra(configEra.id, (er) => {
                                const arr = [...er.months];
                                [arr[idx + 1], arr[idx]] = [arr[idx], arr[idx + 1]];
                                return {...er, months: arr};
                              })
                            }
                            className="glass-icon-btn h-6 w-6 disabled:opacity-30"
                            aria-label="Move month down"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            disabled={configEra.months.length <= 1}
                            onClick={() =>
                              updateEra(configEra.id, (er) => ({
                                ...er,
                                months: er.months.filter((x) => x.id !== m.id),
                              }))
                            }
                            className="glass-icon-btn h-6 w-6 text-red-500 disabled:opacity-30"
                            aria-label="Remove month"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Weekdays */}
                <div className="space-y-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
                  <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Weekdays ({configEra.weekdays.length})
                  </h5>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {configEra.weekdays.map((wd, idx) => (
                      <span
                        key={`${wd}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-900/10 bg-white/80 px-2.5 py-1 text-xs font-medium text-zinc-800 dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-100"
                      >
                        {wd}
                        <button
                          type="button"
                          onClick={() =>
                            updateEra(configEra.id, (er) => ({
                              ...er,
                              weekdays: er.weekdays.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-zinc-400 hover:text-red-500"
                          aria-label={`Remove ${wd}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = newWeekday.trim();
                        if (!trimmed) return;
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          weekdays: [...er.weekdays, trimmed.slice(0, 20)],
                        }));
                        setNewWeekday('');
                      }}
                      className="flex items-center gap-1"
                    >
                      <input
                        type="text"
                        value={newWeekday}
                        onChange={(e) => setNewWeekday(e.target.value)}
                        placeholder="Add day..."
                        maxLength={20}
                        className="glass-input w-24 rounded-lg px-2 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                      />
                      <button type="submit" className="glass-btn px-2 py-1 text-xs">
                        Add
                      </button>
                    </form>
                  </div>
                </div>

                {/* Leap Year Rule */}
                <div className="space-y-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Leap Year Rule
                    </h5>
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={Boolean(configEra.leapRule?.enabled)}
                        onChange={(e) =>
                          updateEra(configEra.id, (er) => ({
                            ...er,
                            leapRule: {
                              enabled: e.target.checked,
                              everyYears: er.leapRule?.everyYears ?? 4,
                              monthId: er.leapRule?.monthId ?? er.months[0]?.id ?? '',
                              extraDays: er.leapRule?.extraDays ?? 1,
                            },
                          }))
                        }
                        className="rounded border-zinc-300"
                      />
                      Enabled
                    </label>
                  </div>
                  {configEra.leapRule?.enabled && (
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                      <span>Add</span>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={configEra.leapRule.extraDays}
                        onChange={(e) =>
                          updateEra(configEra.id, (er) => ({
                            ...er,
                            leapRule: er.leapRule
                              ? {
                                  ...er.leapRule,
                                  extraDays: Math.max(1, Math.round(Number(e.target.value) || 1)),
                                }
                              : undefined,
                          }))
                        }
                        className="glass-input w-14 rounded-lg px-2 py-1 text-center text-xs tabular-nums"
                      />
                      <span>day(s) to</span>
                      <select
                        value={configEra.leapRule.monthId}
                        onChange={(e) =>
                          updateEra(configEra.id, (er) => ({
                            ...er,
                            leapRule: er.leapRule
                              ? {...er.leapRule, monthId: e.target.value}
                              : undefined,
                          }))
                        }
                        className="glass-input rounded-lg px-2 py-1 text-xs"
                      >
                        {configEra.months.map((m) => (
                          <option key={m.id} value={m.id} className="bg-white dark:bg-zinc-900">
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <span>every</span>
                      <input
                        type="number"
                        min={1}
                        max={10000}
                        value={configEra.leapRule.everyYears}
                        onChange={(e) =>
                          updateEra(configEra.id, (er) => ({
                            ...er,
                            leapRule: er.leapRule
                              ? {
                                  ...er.leapRule,
                                  everyYears: Math.max(1, Math.round(Number(e.target.value) || 4)),
                                }
                              : undefined,
                          }))
                        }
                        className="glass-input w-16 rounded-lg px-2 py-1 text-center text-xs tabular-nums"
                      />
                      <span>years</span>
                    </div>
                  )}
                </div>

                {/* Holidays */}
                <div className="space-y-2 border-t border-zinc-900/10 pt-4 dark:border-white/10">
                  <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    Recurring Holidays &amp; Festivals ({configEra.holidays?.length ?? 0})
                  </h5>
                  <div className="space-y-1.5">
                    {(configEra.holidays ?? []).map((h) => {
                      const hm = configEra.months.find((m) => m.id === h.monthId);
                      return (
                        <div
                          key={h.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-zinc-900/10 bg-white/75 px-3 py-1.5 text-xs dark:border-white/10 dark:bg-white/[0.04]"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{backgroundColor: h.color}}
                            />
                            <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                              {h.name}
                            </span>
                            <span className="text-zinc-500">
                              {h.day} {hm?.name ?? ''}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              updateEra(configEra.id, (er) => ({
                                ...er,
                                holidays: (er.holidays ?? []).filter((x) => x.id !== h.id),
                              }))
                            }
                            className="text-zinc-400 hover:text-red-500"
                            aria-label={`Remove ${h.name}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newHolidayName}
                      onChange={(e) => setNewHolidayName(e.target.value)}
                      placeholder="Holiday name..."
                      maxLength={60}
                      className="glass-input min-w-[140px] flex-1 rounded-lg px-2.5 py-1 text-xs"
                    />
                    <select
                      value={newHolidayMonthId || configEra.months[0]?.id || ''}
                      onChange={(e) => setNewHolidayMonthId(e.target.value)}
                      className="glass-input rounded-lg px-2 py-1 text-xs"
                    >
                      {configEra.months.map((m) => (
                        <option key={m.id} value={m.id} className="bg-white dark:bg-zinc-900">
                          {m.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={200}
                      value={newHolidayDay}
                      onChange={(e) => setNewHolidayDay(Math.max(1, Math.round(Number(e.target.value) || 1)))}
                      className="glass-input w-14 rounded-lg px-2 py-1 text-center text-xs tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const name = newHolidayName.trim();
                        const monthId = newHolidayMonthId || configEra.months[0]?.id;
                        if (!name || !monthId) return;
                        const holiday: CalendarHoliday = {
                          id: generateId('hol'),
                          name,
                          monthId,
                          day: newHolidayDay,
                          color: SWATCH_COLORS[(configEra.holidays?.length ?? 0) % SWATCH_COLORS.length],
                        };
                        updateEra(configEra.id, (er) => ({
                          ...er,
                          holidays: [...(er.holidays ?? []), holiday],
                        }));
                        setNewHolidayName('');
                      }}
                      className="glass-btn px-3 py-1 text-xs font-medium"
                    >
                      Add Holiday
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Chronological All-Dates Ledger */}
      {subTab === 'log' && (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-3xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {id: 'all', label: 'All'},
                    {id: 'timeline', label: 'Timeline'},
                    {id: 'map', label: 'Maps'},
                    {id: 'birthday', label: 'Birthdays'},
                    {id: 'deathday', label: 'Deathdays'},
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setLogFilter(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                      logFilter === opt.id
                        ? 'bg-[#007AFF] text-white'
                        : 'bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.12] dark:bg-white/[0.08] dark:text-zinc-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredLogItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-900/15 p-8 text-center text-sm text-zinc-500 dark:border-white/15 dark:text-zinc-400">
                No linked dates yet. Pick a date on any Timeline event, Map event, or Character
                birthday/deathday—or log one directly on the Calendar view.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredLogItems.map((item) => (
                  <div key={item.id} className="flex items-center gap-2">
                    <div className="min-w-0 flex-1">{renderItemBadge(item, true)}</div>
                    <button
                      type="button"
                      onClick={() => handleJumpToDate(item.date)}
                      className="glass-btn shrink-0 px-2.5 py-1.5 text-[11px] font-medium"
                      title="Show on calendar grid"
                    >
                      View
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete confirmation modal (portaled, opaque) */}
      {deleteTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            onClick={() => setDeleteTarget(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-zinc-900/10 bg-white/95 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
            >
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                Delete &ldquo;{deleteTarget.name}&rdquo;?
              </h3>
              <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                Your timeline events, map events, and character profiles keep their formatted date
                labels safely.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  className="glass-btn px-3 py-1.5 text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteConfirm(deleteTarget)}
                  className="glass-btn-danger px-3 py-1.5 text-xs font-medium"
                >
                  Delete Calendar
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
