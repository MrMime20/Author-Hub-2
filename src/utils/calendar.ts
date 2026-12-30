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

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Sort eras chronologically by startYear */
export function sortEras(eras: CalendarEra[]): CalendarEra[] {
  return [...eras].sort((a, b) => a.startYear - b.startYear);
}

/** Pick a project's calendar by ID, falling back to default, then first available */
export function findCalendarOrDefault(
  calendars: WorldCalendar[] | undefined,
  calendarId?: string | null
): WorldCalendar | undefined {
  if (!calendars || calendars.length === 0) return undefined;
  if (calendarId) {
    const exact = calendars.find((c) => c.id === calendarId);
    if (exact) return exact;
  }
  return calendars.find((c) => c.isDefault) ?? calendars[0];
}

/** Return the era containing the given signed worldYear (or closest boundary era if out of range) */
export function getEraForWorldYear(
  calendar: WorldCalendar,
  worldYear: number
): CalendarEra | undefined {
  const ordered = sortEras(calendar.eras);
  if (ordered.length === 0) return undefined;
  const rounded = Math.round(worldYear);
  const exact = ordered.find(
    (era) => rounded >= era.startYear && (era.endYear === undefined || rounded <= era.endYear)
  );
  if (exact) return exact;
  // Fall back to nearest era
  if (rounded < ordered[0].startYear) return ordered[0];
  for (let i = ordered.length - 1; i >= 0; i--) {
    if (rounded >= ordered[i].startYear) return ordered[i];
  }
  return ordered[ordered.length - 1];
}

/** Exact era match without nearest fallback */
export function findExactEraForWorldYear(
  calendar: WorldCalendar,
  worldYear: number
): CalendarEra | undefined {
  const rounded = Math.round(worldYear);
  return sortEras(calendar.eras).find(
    (era) => rounded >= era.startYear && (era.endYear === undefined || rounded <= era.endYear)
  );
}

/** Convert canonical signed worldYear to displayed era year number */
export function worldYearToEraYear(era: CalendarEra, worldYear: number): number {
  const wy = Math.round(worldYear);
  const startNum = era.displayStartNumber ?? 1;
  if (era.displayMode === 'descending') {
    const anchor = era.endYear ?? 0;
    return anchor - wy + startNum;
  }
  if (era.displayMode === 'ascending') {
    return wy - era.startYear + startNum;
  }
  return Math.abs(wy);
}

/** Convert displayed era year number back to canonical signed worldYear */
export function eraYearToWorldYear(era: CalendarEra, eraYear: number): number {
  const ey = Math.round(eraYear);
  const startNum = era.displayStartNumber ?? 1;
  if (era.displayMode === 'descending') {
    const anchor = era.endYear ?? 0;
    return anchor - (ey - startNum);
  }
  if (era.displayMode === 'ascending') {
    return era.startYear + (ey - startNum);
  }
  if (era.startYear < 0 && (era.endYear ?? 0) <= 0) {
    return -Math.abs(ey);
  }
  return ey;
}

/** Format a year number cleanly with commas for huge historical eras (e.g., 6,000,000) */
export function formatYearNumber(n: number): string {
  const abs = Math.abs(Math.round(n));
  return abs >= 10000 ? abs.toLocaleString() : String(abs);
}

/** Determine whether a given era year is a leap year */
export function isLeapYearInEra(era: CalendarEra, eraYear: number): boolean {
  const rule = era.leapRule;
  if (!rule || !rule.enabled || !Number.isFinite(rule.everyYears) || rule.everyYears <= 0) {
    return false;
  }
  const ey = Math.round(eraYear);
  if (ey === 0) return true;
  return Math.abs(ey) % Math.round(rule.everyYears) === 0;
}

/** Total days in a specific month (1-based monthIndex) for a given era year */
export function getDaysInMonth(
  era: CalendarEra,
  monthIndex: number,
  eraYear: number
): number {
  const m = era.months[monthIndex - 1];
  if (!m) return 30;
  let days = Math.max(1, Math.round(m.days));
  if (
    era.leapRule?.enabled &&
    era.leapRule.monthId === m.id &&
    isLeapYearInEra(era, eraYear)
  ) {
    days += Math.max(0, Math.round(era.leapRule.extraDays));
  }
  return days;
}

/** Total days in the given era year across all era months */
export function getDaysInYear(era: CalendarEra, eraYear: number): number {
  if (era.months.length === 0) return 365;
  let total = 0;
  for (let i = 1; i <= era.months.length; i++) {
    total += getDaysInMonth(era, i, eraYear);
  }
  return Math.max(1, total);
}

/** Return the season for a given month */
export function getSeasonForMonth(
  era: CalendarEra,
  month: CalendarMonth | undefined
): CalendarSeason | undefined {
  if (!month?.seasonId) return undefined;
  return era.seasons.find((s) => s.id === month.seasonId);
}

/** Return any holidays occurring on a specific month/day */
export function getHolidaysForDate(
  era: CalendarEra,
  monthId: string | undefined,
  day: number
): CalendarHoliday[] {
  if (!monthId || !era.holidays || era.holidays.length === 0) return [];
  return era.holidays.filter((h) => h.monthId === monthId && h.day === day);
}

/** Compute 0-based weekday index for a given date inside an era */
export function getWeekdayIndex(
  era: CalendarEra,
  eraYear: number,
  monthIndex: number,
  day: number
): number {
  const count = era.weekdays.length;
  if (count === 0) return 0;
  const wy = eraYearToWorldYear(era, eraYear);
  // Compute approximate continuous day offset from worldYear 0 using current era's year length
  // (keeps weekday progression consistent within an era year by year)
  const baseDays = Math.max(1, era.months.reduce((acc, m) => acc + Math.max(1, Math.round(m.days)), 0));
  let dayOfYear = 0;
  for (let i = 1; i < monthIndex; i++) {
    dayOfYear += getDaysInMonth(era, i, eraYear);
  }
  dayOfYear += Math.max(0, day - 1);
  // Add leap day count roughly based on era year
  const leapCount =
    era.leapRule?.enabled && era.leapRule.everyYears > 0 && era.leapRule.extraDays > 0
      ? Math.floor(Math.abs(wy) / Math.round(era.leapRule.everyYears)) * Math.round(era.leapRule.extraDays)
      : 0;
  const signedDays = wy * baseDays + (wy >= 0 ? leapCount : -leapCount) + dayOfYear;
  return ((signedDays % count) + count) % count;
}

/** Clamp and build a valid CalendarDateRef from calendar + era + eraYear + monthIndex + day */
export function createCalendarDateRef(
  calendar: WorldCalendar,
  eraId: string,
  eraYear: number,
  monthIndex: number,
  day: number
): CalendarDateRef | null {
  const era = calendar.eras.find((e) => e.id === eraId) ?? calendar.eras[0];
  if (!era) return null;
  const safeMonthIdx =
    era.months.length > 0
      ? Math.max(1, Math.min(era.months.length, Math.round(monthIndex)))
      : 1;
  const safeEraYear = Math.round(Number.isFinite(eraYear) ? eraYear : era.displayStartNumber ?? 1);
  const maxDay = getDaysInMonth(era, safeMonthIdx, safeEraYear);
  const safeDay = Math.max(1, Math.min(maxDay, Math.round(day || 1)));
  const worldYear = eraYearToWorldYear(era, safeEraYear);
  return {
    calendarId: calendar.id,
    eraId: era.id,
    eraYear: safeEraYear,
    monthIndex: safeMonthIdx,
    day: safeDay,
    worldYear,
  };
}

/** Compute intra-year offset [0..0.9999] based on the era's actual month day counts */
export function getYearOffsetFromDate(
  calendars: WorldCalendar[] | undefined,
  date: CalendarDateRef | undefined
): number {
  if (!date) return 0;
  const cal = findCalendarOrDefault(calendars, date.calendarId);
  const era = cal?.eras.find((e) => e.id === date.eraId);
  if (!era || era.months.length === 0) return 0;
  const totalDays = getDaysInYear(era, date.eraYear);
  let elapsed = 0;
  for (let i = 1; i < date.monthIndex; i++) {
    elapsed += getDaysInMonth(era, i, date.eraYear);
  }
  elapsed += Math.max(0, date.day - 1);
  return Math.max(0, Math.min(0.9999, Number((elapsed / totalDays).toFixed(4))));
}

/** Convert a continuous signed worldYear + offset [0..0.9999] into a formatted date using a calendar */
export function getDateFromWorldTime(
  calendar: WorldCalendar,
  worldTime: number
): {
  era: CalendarEra;
  eraYear: number;
  monthIndex: number;
  month?: CalendarMonth;
  day: number;
  season?: CalendarSeason;
} | null {
  const worldYear = Math.floor(worldTime);
  const offset = Math.max(0, Math.min(0.9999, worldTime - worldYear));
  const era = getEraForWorldYear(calendar, worldYear);
  if (!era) return null;
  const eraYear = worldYearToEraYear(era, worldYear);
  if (era.months.length === 0) {
    return {era, eraYear, monthIndex: 1, day: 1};
  }
  const totalDays = getDaysInYear(era, eraYear);
  let targetDayOfYear = Math.floor(offset * totalDays); // 0-based
  for (let i = 1; i <= era.months.length; i++) {
    const dim = getDaysInMonth(era, i, eraYear);
    if (targetDayOfYear < dim) {
      const month = era.months[i - 1];
      return {
        era,
        eraYear,
        monthIndex: i,
        month,
        day: targetDayOfYear + 1,
        season: getSeasonForMonth(era, month),
      };
    }
    targetDayOfYear -= dim;
  }
  const lastIdx = era.months.length;
  const lastMonth = era.months[lastIdx - 1];
  return {
    era,
    eraYear,
    monthIndex: lastIdx,
    month: lastMonth,
    day: getDaysInMonth(era, lastIdx, eraYear),
    season: getSeasonForMonth(era, lastMonth),
  };
}

/** Resolve a CalendarDateRef into its calendar, era, month, and season objects */
export function resolveCalendarDate(
  calendars: WorldCalendar[] | undefined,
  date: CalendarDateRef | undefined
): {
  calendar: WorldCalendar;
  era: CalendarEra;
  month?: CalendarMonth;
  season?: CalendarSeason;
  eraYear: number;
  monthIndex: number;
  day: number;
  worldYear: number;
} | null {
  if (!date || !calendars || calendars.length === 0) return null;
  const calendar = findCalendarOrDefault(calendars, date.calendarId);
  if (!calendar) return null;
  const era =
    calendar.eras.find((e) => e.id === date.eraId) ?? getEraForWorldYear(calendar, date.worldYear);
  if (!era) return null;
  const monthIndex =
    era.months.length > 0 ? Math.max(1, Math.min(era.months.length, date.monthIndex)) : 1;
  const month = era.months[monthIndex - 1];
  const maxDay = getDaysInMonth(era, monthIndex, date.eraYear);
  const day = Math.max(1, Math.min(maxDay, date.day));
  return {
    calendar,
    era,
    month,
    season: getSeasonForMonth(era, month),
    eraYear: date.eraYear,
    monthIndex,
    day,
    worldYear: eraYearToWorldYear(era, date.eraYear),
  };
}

/** Format a CalendarDateRef cleanly, e.g., "14 Frostfall, 412 AE" or "500 BC" */
export function formatCalendarDate(
  calendars: WorldCalendar[] | undefined,
  date: CalendarDateRef | undefined,
  opts?: {includeSeason?: boolean; shortMonth?: boolean; showEraName?: boolean}
): string {
  const resolved = resolveCalendarDate(calendars, date);
  if (!resolved) return '';
  const {era, month, season, eraYear, day} = resolved;
  const yrStr = `${formatYearNumber(eraYear)}${era.abbrev ? ` ${era.abbrev}` : ''}`;
  const monthName = month
    ? opts?.shortMonth && month.shortName
      ? month.shortName
      : month.name
    : '';
  const base = monthName ? `${day} ${monthName}, ${yrStr}` : yrStr;
  const extras: string[] = [];
  if (opts?.includeSeason && season) extras.push(season.name);
  if (opts?.showEraName && era.name) extras.push(era.name);
  return extras.length > 0 ? `${base} (${extras.join(' · ')})` : base;
}

/** Format a continuous worldYear + offset using a calendar (for Map scrubber & pins) */
export function formatWorldTimeWithCalendar(
  calendar: WorldCalendar,
  worldTime: number,
  showSubYear: boolean
): string {
  const info = getDateFromWorldTime(calendar, worldTime);
  if (!info) return String(Math.round(worldTime));
  const yrStr = `${formatYearNumber(info.eraYear)}${info.era.abbrev ? ` ${info.era.abbrev}` : ''}`;
  if (!showSubYear || !info.month) return yrStr;
  return `${info.day} ${info.month.shortName || info.month.name}, ${yrStr}`;
}

/** Compare two CalendarDateRefs chronologically across eras and differing month lengths */
export function compareCalendarDates(
  calendars: WorldCalendar[] | undefined,
  a: CalendarDateRef,
  b: CalendarDateRef
): number {
  const ra = resolveCalendarDate(calendars, a);
  const rb = resolveCalendarDate(calendars, b);
  const wyA = ra ? ra.worldYear : a.worldYear;
  const wyB = rb ? rb.worldYear : b.worldYear;
  if (wyA !== wyB) return wyA - wyB;
  const offA = getYearOffsetFromDate(calendars, a);
  const offB = getYearOffsetFromDate(calendars, b);
  return offA - offB;
}

/** Calculate exact age in years between two CalendarDateRefs (works across eras like BC -> AD!) */
export function calculateAgeBetweenDates(
  calendars: WorldCalendar[] | undefined,
  birth: CalendarDateRef | undefined,
  reference: CalendarDateRef | undefined
): number | null {
  if (!birth || !reference) return null;
  const rb = resolveCalendarDate(calendars, birth);
  const rr = resolveCalendarDate(calendars, reference);
  if (!rb || !rr) return null;
  const yearsDiff = rr.worldYear - rb.worldYear;
  if (yearsDiff < 0) return null;
  const birthFrac = getYearOffsetFromDate(calendars, birth);
  const refFrac = getYearOffsetFromDate(calendars, reference);
  const adjusted = refFrac < birthFrac ? yearsDiff - 1 : yearsDiff;
  return Math.max(0, adjusted);
}

/** Format era year range label, e.g. "6,000,000 BC – 0 BC" or "1 AD – Present" */
export function formatEraRangeLabel(era: CalendarEra): string {
  const startNum = worldYearToEraYear(era, era.startYear);
  const suf = era.abbrev ? ` ${era.abbrev}` : '';
  if (era.endYear === undefined) {
    return `${formatYearNumber(startNum)}${suf} – Onward`;
  }
  const endNum = worldYearToEraYear(era, era.endYear);
  return `${formatYearNumber(startNum)}${suf} – ${formatYearNumber(endNum)}${suf}`;
}

export interface CalendarLoggedItem {
  id: string;
  kind: 'timeline' | 'map' | 'birthday' | 'deathday';
  title: string;
  subtitle?: string;
  color: string;
  date: CalendarDateRef;
  timelineId?: string;
  mapId?: string;
  characterId?: string;
}

/** Collect every Timeline Event, Map Event, Character Birthday, and Deathday linked to a calendar */
export function collectLoggedItemsForCalendar(
  calendarId: string,
  timelines: Timeline[],
  maps: StoryMap[],
  characters: CharacterProfile[]
): CalendarLoggedItem[] {
  const items: CalendarLoggedItem[] = [];

  for (const tl of timelines) {
    for (const ev of tl.events) {
      if (ev.calendarDate && ev.calendarDate.calendarId === calendarId) {
        items.push({
          id: `tl-${tl.id}-${ev.id}`,
          kind: 'timeline',
          title: ev.title,
          subtitle: tl.name,
          color: ev.color,
          date: ev.calendarDate,
          timelineId: tl.id,
        });
      }
    }
  }

  for (const m of maps) {
    for (const ev of m.events ?? []) {
      if (ev.calendarDate && ev.calendarDate.calendarId === calendarId) {
        items.push({
          id: `map-${m.id}-${ev.id}`,
          kind: 'map',
          title: ev.title,
          subtitle: m.name,
          color: ev.color,
          date: ev.calendarDate,
          mapId: m.id,
        });
      }
    }
  }

  for (const ch of characters) {
    if (ch.birthCalendarDate && ch.birthCalendarDate.calendarId === calendarId) {
      items.push({
        id: `bday-${ch.id}`,
        kind: 'birthday',
        title: `${ch.name}'s Birthday`,
        subtitle: ch.role,
        color: ch.accentColor,
        date: ch.birthCalendarDate,
        characterId: ch.id,
      });
    }
    if (ch.deathCalendarDate && ch.deathCalendarDate.calendarId === calendarId) {
      items.push({
        id: `dday-${ch.id}`,
        kind: 'deathday',
        title: `${ch.name}'s Passing`,
        subtitle: ch.role,
        color: '#64748b',
        date: ch.deathCalendarDate,
        characterId: ch.id,
      });
    }
  }

  return items;
}

/** Build a ready-to-use calendar preset (including dual-era BC/AD with different month counts!) */
export function createCalendarPreset(
  preset: 'bc-ad' | 'fantasy-ages' | 'blank'
): WorldCalendar {
  const now = new Date().toISOString();
  const calId = makeId('cal');

  if (preset === 'bc-ad') {
    const s1 = makeId('sea');
    const s2 = makeId('sea');
    const s3 = makeId('sea');
    const s4 = makeId('sea');
    const ancientEraId = makeId('era');
    const ancientMonths: CalendarMonth[] = [
      {id: makeId('mon'), name: 'First Moon', shortName: 'M1', days: 30, seasonId: s1},
      {id: makeId('mon'), name: 'Seed Moon', shortName: 'M2', days: 29, seasonId: s1},
      {id: makeId('mon'), name: 'Bloom Moon', shortName: 'M3', days: 30, seasonId: s1},
      {id: makeId('mon'), name: 'High Sun', shortName: 'M4', days: 30, seasonId: s2},
      {id: makeId('mon'), name: 'Amber Sun', shortName: 'M5', days: 29, seasonId: s2},
      {id: makeId('mon'), name: 'Reaping Moon', shortName: 'M6', days: 30, seasonId: s3},
      {id: makeId('mon'), name: 'Gale Moon', shortName: 'M7', days: 29, seasonId: s3},
      {id: makeId('mon'), name: 'Frost Moon', shortName: 'M8', days: 30, seasonId: s4},
      {id: makeId('mon'), name: 'Long Night', shortName: 'M9', days: 29, seasonId: s4},
      {id: makeId('mon'), name: 'Waking Moon', shortName: 'M10', days: 30, seasonId: s4},
    ];

    const mS1 = makeId('sea');
    const mS2 = makeId('sea');
    const mS3 = makeId('sea');
    const mS4 = makeId('sea');
    const febId = makeId('mon');
    const modernEraId = makeId('era');
    const modernMonths: CalendarMonth[] = [
      {id: makeId('mon'), name: 'January', shortName: 'Jan', days: 31, seasonId: mS4},
      {id: febId, name: 'February', shortName: 'Feb', days: 28, seasonId: mS4},
      {id: makeId('mon'), name: 'March', shortName: 'Mar', days: 31, seasonId: mS1},
      {id: makeId('mon'), name: 'April', shortName: 'Apr', days: 30, seasonId: mS1},
      {id: makeId('mon'), name: 'May', shortName: 'May', days: 31, seasonId: mS1},
      {id: makeId('mon'), name: 'June', shortName: 'Jun', days: 30, seasonId: mS2},
      {id: makeId('mon'), name: 'July', shortName: 'Jul', days: 31, seasonId: mS2},
      {id: makeId('mon'), name: 'August', shortName: 'Aug', days: 31, seasonId: mS2},
      {id: makeId('mon'), name: 'September', shortName: 'Sep', days: 30, seasonId: mS3},
      {id: makeId('mon'), name: 'October', shortName: 'Oct', days: 31, seasonId: mS3},
      {id: makeId('mon'), name: 'November', shortName: 'Nov', days: 30, seasonId: mS3},
      {id: makeId('mon'), name: 'December', shortName: 'Dec', days: 31, seasonId: mS4},
    ];

    return {
      id: calId,
      name: 'World Era Calendar (BC / AD)',
      description:
        'Ancient BC years count down on a 10-month lunar reckoning, while AD years count forward with 12 modern months and leap years.',
      isDefault: true,
      eras: [
        {
          id: ancientEraId,
          name: 'Ancient Era (BC)',
          abbrev: 'BC',
          startYear: -6000000,
          endYear: 0,
          displayMode: 'descending',
          displayStartNumber: 0,
          color: '#d97706',
          description: 'Counts down from 6,000,000 BC to 0 BC using 10 lunar months (296 days/year).',
          seasons: [
            {id: s1, name: 'Rising', color: '#22c55e'},
            {id: s2, name: 'Blaze', color: '#f59e0b'},
            {id: s3, name: 'Turning', color: '#ea580c'},
            {id: s4, name: 'Stillness', color: '#38bdf8'},
          ],
          months: ancientMonths,
          weekdays: ['Dawn', 'Stone', 'River', 'Wind', 'Ember', 'Dusk'],
        },
        {
          id: modernEraId,
          name: 'Common Era (AD)',
          abbrev: 'AD',
          startYear: 1,
          endYear: 2026,
          displayMode: 'ascending',
          displayStartNumber: 1,
          color: '#2563eb',
          description: 'Counts forward from 1 AD to 2026 AD using 12 solar months and a leap day every 4 years.',
          seasons: [
            {id: mS1, name: 'Spring', color: '#22c55e'},
            {id: mS2, name: 'Summer', color: '#eab308'},
            {id: mS3, name: 'Autumn', color: '#f97316'},
            {id: mS4, name: 'Winter', color: '#38bdf8'},
          ],
          months: modernMonths,
          weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
          leapRule: {enabled: true, everyYears: 4, monthId: febId, extraDays: 1},
          holidays: [
            {
              id: makeId('hol'),
              name: "New Year's Day",
              monthId: modernMonths[0].id,
              day: 1,
              color: '#3b82f6',
            },
          ],
        },
      ],
      currentDate: {
        calendarId: calId,
        eraId: modernEraId,
        eraYear: 2026,
        monthIndex: 1,
        day: 1,
        worldYear: 2026,
      },
      createdAt: now,
      updatedAt: now,
    };
  }

  if (preset === 'fantasy-ages') {
    const fS1 = makeId('sea');
    const fS2 = makeId('sea');
    const fS3 = makeId('sea');
    const faId = makeId('era');
    const faMonths: CalendarMonth[] = [
      {id: makeId('mon'), name: 'Dawnmelt', shortName: 'Dwn', days: 32, seasonId: fS1},
      {id: makeId('mon'), name: 'Greenbough', shortName: 'Grn', days: 32, seasonId: fS1},
      {id: makeId('mon'), name: 'Brightcrest', shortName: 'Brt', days: 34, seasonId: fS2},
      {id: makeId('mon'), name: 'Goldreach', shortName: 'Gld', days: 34, seasonId: fS2},
      {id: makeId('mon'), name: 'Emberfall', shortName: 'Emb', days: 32, seasonId: fS3},
      {id: makeId('mon'), name: 'Rimewatch', shortName: 'Rim', days: 32, seasonId: fS3},
      {id: makeId('mon'), name: 'Hollowtide', shortName: 'Hol', days: 32, seasonId: fS3},
      {id: makeId('mon'), name: 'Starwake', shortName: 'Str', days: 32, seasonId: fS1},
    ];

    const sS1 = makeId('sea');
    const sS2 = makeId('sea');
    const sS3 = makeId('sea');
    const sS4 = makeId('sea');
    const saId = makeId('era');
    const saMid = makeId('mon');
    const saMonths: CalendarMonth[] = [
      {id: makeId('mon'), name: 'Thaw', shortName: 'Thw', days: 30, seasonId: sS1},
      {id: makeId('mon'), name: 'Sprout', shortName: 'Spr', days: 30, seasonId: sS1},
      {id: makeId('mon'), name: 'Blossom', shortName: 'Bls', days: 30, seasonId: sS1},
      {id: makeId('mon'), name: 'Highsun', shortName: 'Hsn', days: 30, seasonId: sS2},
      {id: makeId('mon'), name: 'Haze', shortName: 'Haz', days: 30, seasonId: sS2},
      {id: saMid, name: 'Zenith', shortName: 'Zen', days: 30, seasonId: sS2},
      {id: makeId('mon'), name: 'Sheaf', shortName: 'Shf', days: 30, seasonId: sS3},
      {id: makeId('mon'), name: 'Saffron', shortName: 'Saf', days: 30, seasonId: sS3},
      {id: makeId('mon'), name: 'Mist', shortName: 'Mst', days: 30, seasonId: sS3},
      {id: makeId('mon'), name: 'Frostfall', shortName: 'Frs', days: 30, seasonId: sS4},
      {id: makeId('mon'), name: 'Deepchill', shortName: 'Dpc', days: 30, seasonId: sS4},
      {id: makeId('mon'), name: 'Lasthearth', shortName: 'Lsh', days: 30, seasonId: sS4},
    ];

    return {
      id: calId,
      name: 'Chronicle of Ages',
      description: 'Two distinct ages with different month structures and season cycles.',
      isDefault: true,
      eras: [
        {
          id: faId,
          name: 'First Age',
          abbrev: 'FA',
          startYear: 1,
          endYear: 500,
          displayMode: 'ascending',
          displayStartNumber: 1,
          color: '#9333ea',
          description: 'Eight long months across three ancient seasons (260 days/year).',
          seasons: [
            {id: fS1, name: 'Awakening', color: '#10b981'},
            {id: fS2, name: 'Radiant', color: '#f59e0b'},
            {id: fS3, name: 'Shade', color: '#6366f1'},
          ],
          months: faMonths,
          weekdays: ['Ael', 'Bran', 'Cor', 'Dae', 'Ery', 'Fyn', 'Sol', 'Vey'],
        },
        {
          id: saId,
          name: 'Second Age',
          abbrev: 'SA',
          startYear: 501,
          displayMode: 'ascending',
          displayStartNumber: 1,
          color: '#0284c7',
          description: 'Twelve balanced 30-day months across four seasons (360 days/year).',
          seasons: [
            {id: sS1, name: 'Spring', color: '#22c55e'},
            {id: sS2, name: 'Summer', color: '#eab308'},
            {id: sS3, name: 'Autumn', color: '#ea580c'},
            {id: sS4, name: 'Winter', color: '#38bdf8'},
          ],
          months: saMonths,
          weekdays: ['Sun', 'Moon', 'Tide', 'Oak', 'Forge', 'Star'],
          leapRule: {enabled: true, everyYears: 5, monthId: saMid, extraDays: 1},
          holidays: [
            {
              id: makeId('hol'),
              name: 'Midsummer Vigil',
              monthId: saMid,
              day: 15,
              color: '#eab308',
            },
          ],
        },
      ],
      currentDate: {
        calendarId: calId,
        eraId: saId,
        eraYear: 412,
        monthIndex: 10,
        day: 14,
        worldYear: 912,
      },
      createdAt: now,
      updatedAt: now,
    };
  }

  // Blank single-era starter
  const bS1 = makeId('sea');
  const bS2 = makeId('sea');
  const bS3 = makeId('sea');
  const bS4 = makeId('sea');
  const eraId = makeId('era');
  const months: CalendarMonth[] = [
    {id: makeId('mon'), name: 'Month 1', shortName: 'M1', days: 30, seasonId: bS1},
    {id: makeId('mon'), name: 'Month 2', shortName: 'M2', days: 30, seasonId: bS1},
    {id: makeId('mon'), name: 'Month 3', shortName: 'M3', days: 30, seasonId: bS2},
    {id: makeId('mon'), name: 'Month 4', shortName: 'M4', days: 30, seasonId: bS2},
    {id: makeId('mon'), name: 'Month 5', shortName: 'M5', days: 30, seasonId: bS3},
    {id: makeId('mon'), name: 'Month 6', shortName: 'M6', days: 30, seasonId: bS3},
    {id: makeId('mon'), name: 'Month 7', shortName: 'M7', days: 30, seasonId: bS4},
    {id: makeId('mon'), name: 'Month 8', shortName: 'M8', days: 30, seasonId: bS4},
  ];
  return {
    id: calId,
    name: 'Custom Calendar',
    description: '',
    isDefault: true,
    eras: [
      {
        id: eraId,
        name: 'First Era',
        abbrev: 'FE',
        startYear: 1,
        displayMode: 'ascending',
        displayStartNumber: 1,
        color: '#3b82f6',
        description: '',
        seasons: [
          {id: bS1, name: 'Spring', color: '#22c55e'},
          {id: bS2, name: 'Summer', color: '#eab308'},
          {id: bS3, name: 'Autumn', color: '#f97316'},
          {id: bS4, name: 'Winter', color: '#38bdf8'},
        ],
        months,
        weekdays: ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6'],
      },
    ],
    currentDate: {
      calendarId: calId,
      eraId,
      eraYear: 1,
      monthIndex: 1,
      day: 1,
      worldYear: 1,
    },
    createdAt: now,
    updatedAt: now,
  };
}
