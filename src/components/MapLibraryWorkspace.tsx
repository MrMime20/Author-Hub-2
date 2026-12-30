import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  CalendarDays,
  CalendarPlus,
  Check,
  Crosshair,
  Download,
  ExternalLink,
  GitFork,
  Link2,
  Map as MapIcon,
  MapPin,
  Minus,
  MousePointer2,
  Move,
  Pause,
  Pencil,
  Pentagon,
  Play,
  Plus,
  Redo2,
  Route,
  Ruler,
  Settings2,
  Square,
  Swords,
  Tag,
  Timer,
  Trash2,
  Undo2,
  Unlink2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CalendarDateRef,
  CharacterProfile,
  MapCharacterToken,
  MapEvent,
  MapJourneyPath,
  MapJourneyPoint,
  MapLocationPin,
  MapPinIcon,
  MapRegion,
  StoryMap,
  Timeline,
  WorldCalendar,
  WorldEntry,
} from '../types.ts';
import {MAP_PRESETS, type MapPreset} from '../utils/imagePresets.ts';
import {getImageFrameStyle} from '../utils/imageFrame.ts';
import {parseYearFromDateLabel} from '../utils/mapTimelineSync.ts';
import {generateId, type FlatNoteRef} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';
import {ImageCropModal, readFileAsRawDataUrl} from './ImageCropModal.tsx';
import {
  createCalendarDateRef,
  findCalendarOrDefault,
  formatCalendarDate,
  formatEraRangeLabel,
  formatWorldTimeWithCalendar,
  getDateFromWorldTime,
  getYearOffsetFromDate,
  sortEras,
  worldYearToEraYear,
} from '../utils/calendar.ts';
import {CalendarDatePicker} from './CalendarDatePicker.tsx';
import {
  findChaptersForMapPin,
  FloatingMapPinPreviewCard,
  InlineLorePreviewCard,
} from './MapPinInlinePreview.tsx';
import {getPinIconComponent, MapSymbolPicker} from './MapSymbolPicker.tsx';

interface MapLibraryWorkspaceProps {
  maps: StoryMap[];
  activeMapId: string | null;
  characters: CharacterProfile[];
  timelines?: Timeline[];
  worldEntries?: WorldEntry[];
  notes?: FlatNoteRef[];
  calendars?: WorldCalendar[];
  onSelectMap: (id: string | null) => void;
  onChangeMaps: (next: StoryMap[]) => void;
  onDeleteMap: (map: StoryMap) => void;
  onOpenCharacter: (characterId: string) => void;
  onOpenWorldEntry?: (entryId: string) => void;
  onOpenNote?: (noteId: string) => void;
  onOpenTimelineEvent?: (timelineId: string, eventId: string) => void;
  focusedEventId?: string | null;
  onClearFocusedEvent?: () => void;
  onAddEventToTimeline: (event: {
    title: string;
    dateLabel?: string;
    calendarDate?: CalendarDateRef;
    summary?: string;
    color: string;
    characterIds: string[];
    sourceMapId?: string;
    sourceMapEventId?: string;
  }) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

type MapTool = 'select' | 'location' | 'event' | 'token' | 'path' | 'region' | 'ruler';

const EVENT_KINDS: {
  label: string;
  color: string;
  icon: MapPinIcon;
  emoji: string;
}[] = [
  {label: 'Battle', color: '#dc2626', icon: 'swords', emoji: '⚔️'},
  {label: 'Treaty', color: '#0071e3', icon: 'scroll', emoji: '📜'},
  {label: 'Disaster', color: '#ea580c', icon: 'lightning', emoji: '🔥'},
  {label: 'Founding', color: '#2e6a50', icon: 'flag', emoji: '🏰'},
  {label: 'Discovery', color: '#0891b2', icon: 'compass', emoji: '🧭'},
  {label: 'Coronation', color: '#b8761b', icon: 'crown', emoji: '👑'},
  {label: 'Death', color: '#475569', icon: 'danger', emoji: '💀'},
  {label: 'Plague', color: '#65a30d', icon: 'bug', emoji: '☣️'},
  {label: 'Ritual', color: '#7c4a9c', icon: 'sparkles', emoji: '✨'},
  {label: 'Custom', color: '#c74b7b', icon: 'star', emoji: '⭐'},
];

const TRAVEL_PACES: {id: string; label: string; shortLabel: string; miPerDay: number}[] = [
  {id: 'wagon', label: 'Wagon / Caravan (15 mi/d)', shortLabel: 'Wagon', miPerDay: 15},
  {id: 'walk', label: 'Walk (20 mi/d)', shortLabel: 'Walk', miPerDay: 20},
  {id: 'march', label: 'Forced March (32 mi/d)', shortLabel: 'March', miPerDay: 32},
  {id: 'horse', label: 'Horse (40 mi/d)', shortLabel: 'Horse', miPerDay: 40},
  {id: 'ship', label: 'Ship (120 mi/d)', shortLabel: 'Ship', miPerDay: 120},
  {id: 'flight', label: 'Flight (300 mi/d)', shortLabel: 'Flight', miPerDay: 300},
];

function formatTravelEta(days: number): string {
  if (!Number.isFinite(days) || days <= 0) return '0 hrs';
  if (days < 1) {
    const hrs = Math.max(0.5, days * 12);
    return `${hrs < 10 ? hrs.toFixed(1) : Math.round(hrs)} hrs`;
  }
  if (days < 14) return `${days < 3 ? days.toFixed(1) : Math.round(days)} days`;
  if (days < 60) return `${(days / 7).toFixed(1)} wks`;
  return `${(days / 30.4).toFixed(1)} mos`;
}

const LOCATION_KINDS = ['City', 'Fortress', 'Harbor', 'Ruins', 'Camp', 'Landmark', 'Custom'];
const COLOR_SWATCHES = [
  '#dc2626',
  '#0071e3',
  '#2e6a50',
  '#b8761b',
  '#7c4a9c',
  '#c74b7b',
  '#0891b2',
  '#475569',
];
const SPEED_OPTIONS: (0.5 | 1 | 2 | 4)[] = [0.5, 1, 2, 4];

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;

const SUB_YEAR_QUICK_TICKS: {label: string; offset: number}[] = [
  {label: 'Start', offset: 0},
  {label: '¼', offset: 0.25},
  {label: 'Mid', offset: 0.5},
  {label: '¾', offset: 0.75},
  {label: 'End', offset: 0.995},
];

type SubYearFormatMode = 'percent' | 'custom' | 'months' | 'quarters';

interface SubYearDisplayOpts {
  mode?: SubYearFormatMode;
  divisions?: number;
  labels?: string[];
}

function getPointTime(pt: MapJourneyPoint): number | undefined {
  if (typeof pt.year !== 'number' || !Number.isFinite(pt.year)) return undefined;
  const off =
    typeof pt.yearOffset === 'number' && Number.isFinite(pt.yearOffset)
      ? Math.max(0, Math.min(0.9999, pt.yearOffset))
      : 0;
  return pt.year + off;
}

function splitTimeToYearOffset(value: number): {year: number; yearOffset?: number} {
  const year = Math.floor(value + 1e-9);
  const rawOffset = value - year;
  const clamped = Math.max(0, Math.min(0.9999, rawOffset));
  const rounded = Number(clamped.toFixed(4));
  return rounded > 0 ? {year, yearOffset: rounded} : {year};
}

function formatSubYear(frac: number, opts?: SubYearDisplayOpts): string {
  const mode = opts?.mode ?? 'percent';
  const f = Math.max(0, Math.min(0.9999, frac));
  if (mode === 'custom') {
    const customLabels = (opts?.labels ?? []).map((s) => s.trim()).filter(Boolean);
    const count =
      customLabels.length > 0
        ? customLabels.length
        : Math.max(2, Math.min(36, Math.round(opts?.divisions ?? 4)));
    const idx = Math.min(count - 1, Math.floor(f * count + 1e-6));
    if (customLabels.length > 0) {
      return customLabels[idx];
    }
    return `Part ${idx + 1}/${count}`;
  }
  if (mode === 'quarters') {
    if (f < 0.25) return 'Early';
    if (f < 0.5) return 'Mid-Early';
    if (f < 0.75) return 'Mid-Late';
    return 'Late';
  }
  if (mode === 'months') {
    let dayIdx = Math.min(364, Math.floor(f * 365 + 1e-6));
    for (let m = 0; m < 12; m++) {
      if (dayIdx < MONTH_DAYS[m]) {
        return `${MONTH_NAMES[m]} ${dayIdx + 1}`;
      }
      dayIdx -= MONTH_DAYS[m];
    }
    return 'Dec 31';
  }
  // Neutral default: calendar-agnostic percentage through the year
  return `${Math.round(f * 100)}%`;
}

/** Format a signed world year (with optional intra-year precision) using customizable neutral era labels. */
function formatWorldYear(
  value: number,
  beforeLabel?: string,
  afterLabel?: string,
  showSubYear = false,
  subYearOpts?: SubYearDisplayOpts
): string {
  const before = (beforeLabel ?? '').trim();
  const after = (afterLabel ?? '').trim();
  const yr = showSubYear ? Math.floor(value + 1e-9) : Math.round(value);
  const frac = showSubYear ? Math.max(0, value - yr) : 0;

  let base: string;
  if (yr < 0) {
    base = before ? `${Math.abs(yr)} ${before}` : `${yr}`;
  } else if (yr > 0) {
    base = after ? `${yr} ${after}` : `${yr}`;
  } else {
    base = after ? `0 ${after}` : '0';
  }

  if (!showSubYear) return base;
  return `${base} · ${formatSubYear(frac, subYearOpts)}`;
}

function getPathTravelers(path: MapJourneyPath): string[] {
  if (path.travelerIds && path.travelerIds.length > 0) return path.travelerIds;
  if (path.characterId) return [path.characterId];
  return [];
}

/**
 * Interpolate a position along a polyline by arc-length progress [0..1].
 */
function interpolateByProgress(points: MapJourneyPoint[], progress: number): MapJourneyPoint {
  if (points.length === 0) return {x: 50, y: 50};
  if (points.length === 1 || progress <= 0) return points[0];
  if (progress >= 1) return points[points.length - 1];

  const lengths: number[] = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const len = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    lengths.push(len);
    total += len;
  }
  if (total === 0) return points[0];

  const target = progress * total;
  let acc = 0;
  for (let i = 0; i < lengths.length; i++) {
    const seg = lengths[i];
    if (acc + seg >= target) {
      const t = seg > 0 ? (target - acc) / seg : 0;
      return {
        x: points[i].x + (points[i + 1].x - points[i].x) * t,
        y: points[i].y + (points[i + 1].y - points[i].y) * t,
      };
    }
    acc += seg;
  }
  return points[points.length - 1];
}

/**
 * Assign effective years to every waypoint on a path (interpolating missing interior years),
 * or return null when the path has no timed waypoints at all.
 */
function resolvePathTimes(points: MapJourneyPoint[]): number[] | null {
  const timedIndices: number[] = [];
  const rawTimes: (number | undefined)[] = points.map((pt, idx) => {
    const t = getPointTime(pt);
    if (t !== undefined) timedIndices.push(idx);
    return t;
  });
  if (timedIndices.length === 0) return null;

  const times = new Array<number>(points.length);
  // Extrapolate before first timed point
  const firstIdx = timedIndices[0];
  const firstTime = rawTimes[firstIdx] as number;
  for (let i = 0; i <= firstIdx; i++) times[i] = firstTime;

  // Extrapolate after last timed point
  const lastIdx = timedIndices[timedIndices.length - 1];
  const lastTime = rawTimes[lastIdx] as number;
  for (let i = lastIdx; i < points.length; i++) times[i] = lastTime;

  // Interpolate between each pair of timed waypoints by arc length
  for (let k = 0; k < timedIndices.length - 1; k++) {
    const a = timedIndices[k];
    const b = timedIndices[k + 1];
    const yA = rawTimes[a] as number;
    const yB = rawTimes[b] as number;
    times[a] = yA;
    times[b] = yB;
    if (b - a <= 1) continue;

    let totalLen = 0;
    const segs: number[] = [];
    for (let i = a; i < b; i++) {
      const l = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
      segs.push(l);
      totalLen += l;
    }
    let acc = 0;
    for (let i = a + 1; i < b; i++) {
      acc += segs[i - a - 1];
      const frac = totalLen > 0 ? acc / totalLen : (i - a) / (b - a);
      times[i] = yA + (yB - yA) * frac;
    }
  }
  return times;
}

/**
 * Compute normalized arc-length progress [0..1] for each waypoint index.
 */
function computeArcProgress(points: MapJourneyPoint[]): number[] {
  if (points.length === 0) return [];
  const res: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    res.push(total);
  }
  if (total <= 0) {
    return points.map((_, i) => (points.length > 1 ? i / (points.length - 1) : 0));
  }
  return res.map((d) => d / total);
}

/**
 * Resolve the root anchor waypoint when a branch start or rejoin end is welded to another path.
 * Includes a cycle guard so circular links cannot infinite-loop.
 */
function resolveJunctionRoot(
  paths: MapJourneyPath[],
  pathId: string,
  pointIndex: number
): {pathId: string; pointIndex: number} {
  let curPathId = pathId;
  let curIdx = pointIndex;
  const visited = new Set<string>();
  const byId = new Map(paths.map((p) => [p.id, p]));

  while (true) {
    const key = `${curPathId}:${curIdx}`;
    if (visited.has(key)) break;
    visited.add(key);

    const p = byId.get(curPathId);
    if (!p) break;

    if (curIdx === 0 && p.parentPathId !== undefined && p.parentPointIndex !== undefined) {
      const parent = byId.get(p.parentPathId);
      if (parent && parent.points[p.parentPointIndex]) {
        curPathId = parent.id;
        curIdx = p.parentPointIndex;
        continue;
      }
    }

    if (
      curIdx === p.points.length - 1 &&
      p.rejoinPathId !== undefined &&
      p.rejoinPointIndex !== undefined
    ) {
      const target = byId.get(p.rejoinPathId);
      if (target && target.points[p.rejoinPointIndex]) {
        curPathId = target.id;
        curIdx = p.rejoinPointIndex;
        continue;
      }
    }

    break;
  }

  return {pathId: curPathId, pointIndex: curIdx};
}

/**
 * Keep every branch's start (parentPathId) and rejoin end (rejoinPathId) welded to its
 * target waypoint's coordinates and year. Runs multiple passes for nested branches.
 */
function syncConnectedEndpoints(paths: MapJourneyPath[]): MapJourneyPath[] {
  let next = paths;
  for (let pass = 0; pass < 5; pass++) {
    let changed = false;
    const byId = new Map(next.map((p) => [p.id, p]));
    const updated = next.map((p) => {
      if (p.points.length === 0) return p;
      let pts = p.points;
      let ptsChanged = false;

      // Weld branch start to parent waypoint
      if (p.parentPathId !== undefined && p.parentPointIndex !== undefined) {
        const parent = byId.get(p.parentPathId);
        const anchor = parent?.points[p.parentPointIndex];
        if (anchor) {
          const first = pts[0];
          const nextYear = anchor.year !== undefined ? anchor.year : first.year;
          const nextOffset = anchor.year !== undefined ? anchor.yearOffset : first.yearOffset;
          if (
            first.x !== anchor.x ||
            first.y !== anchor.y ||
            first.year !== nextYear ||
            first.yearOffset !== nextOffset
          ) {
            if (!ptsChanged) {
              pts = [...pts];
              ptsChanged = true;
            }
            pts[0] = {...first, x: anchor.x, y: anchor.y, year: nextYear, yearOffset: nextOffset};
          }
        }
      }

      // Weld branch end to rejoin target waypoint
      if (p.rejoinPathId !== undefined && p.rejoinPointIndex !== undefined) {
        const target = byId.get(p.rejoinPathId);
        const anchor = target?.points[p.rejoinPointIndex];
        if (anchor) {
          const lastIdx = pts.length - 1;
          const last = pts[lastIdx];
          const nextYear = anchor.year !== undefined ? anchor.year : last.year;
          const nextOffset = anchor.year !== undefined ? anchor.yearOffset : last.yearOffset;
          if (
            last.x !== anchor.x ||
            last.y !== anchor.y ||
            last.year !== nextYear ||
            last.yearOffset !== nextOffset
          ) {
            if (!ptsChanged) {
              pts = [...pts];
              ptsChanged = true;
            }
            pts[lastIdx] = {...last, x: anchor.x, y: anchor.y, year: nextYear, yearOffset: nextOffset};
          }
        }
      }

      if (ptsChanged) {
        changed = true;
        return {...p, points: pts};
      }
      return p;
    });
    next = updated;
    if (!changed) break;
  }
  return next;
}

/** Update branch anchor indices after inserting a waypoint at index (afterIdx + 1) on targetPathId. */
function reindexBranchesForInsert(
  paths: MapJourneyPath[],
  targetPathId: string,
  afterIdx: number
): MapJourneyPath[] {
  return paths.map((p) => {
    if (p.id === targetPathId) return p;
    let changed = false;
    let nextParentIdx = p.parentPointIndex;
    let nextRejoinIdx = p.rejoinPointIndex;
    if (
      p.parentPathId === targetPathId &&
      nextParentIdx !== undefined &&
      nextParentIdx > afterIdx
    ) {
      nextParentIdx += 1;
      changed = true;
    }
    if (
      p.rejoinPathId === targetPathId &&
      nextRejoinIdx !== undefined &&
      nextRejoinIdx > afterIdx
    ) {
      nextRejoinIdx += 1;
      changed = true;
    }
    return changed ? {...p, parentPointIndex: nextParentIdx, rejoinPointIndex: nextRejoinIdx} : p;
  });
}

/** Update or detach branch anchors when removing waypoint removeIdx from targetPathId. */
function reindexBranchesForRemove(
  paths: MapJourneyPath[],
  targetPathId: string,
  removeIdx: number
): MapJourneyPath[] {
  return paths.map((p) => {
    if (p.id === targetPathId) return p;
    let changed = false;
    let parentPathId = p.parentPathId;
    let parentPointIndex = p.parentPointIndex;
    let rejoinPathId = p.rejoinPathId;
    let rejoinPointIndex = p.rejoinPointIndex;

    if (parentPathId === targetPathId && parentPointIndex !== undefined) {
      if (parentPointIndex === removeIdx) {
        parentPathId = undefined;
        parentPointIndex = undefined;
        changed = true;
      } else if (parentPointIndex > removeIdx) {
        parentPointIndex -= 1;
        changed = true;
      }
    }
    if (rejoinPathId === targetPathId && rejoinPointIndex !== undefined) {
      if (rejoinPointIndex === removeIdx) {
        rejoinPathId = undefined;
        rejoinPointIndex = undefined;
        changed = true;
      } else if (rejoinPointIndex > removeIdx) {
        rejoinPointIndex -= 1;
        changed = true;
      }
    }
    return changed
      ? {...p, parentPathId, parentPointIndex, rejoinPathId, rejoinPointIndex}
      : p;
  });
}

/** Clear branch references pointing to a deleted path. */
function detachBranchesFromPath(paths: MapJourneyPath[], deletedPathId: string): MapJourneyPath[] {
  return paths.map((p) => {
    const clearParent = p.parentPathId === deletedPathId;
    const clearRejoin = p.rejoinPathId === deletedPathId;
    if (!clearParent && !clearRejoin) return p;
    return {
      ...p,
      parentPathId: clearParent ? undefined : p.parentPathId,
      parentPointIndex: clearParent ? undefined : p.parentPointIndex,
      rejoinPathId: clearRejoin ? undefined : p.rejoinPathId,
      rejoinPointIndex: clearRejoin ? undefined : p.rejoinPointIndex,
    };
  });
}

/** Collect a map of "pathId:pointIndex" -> junction kind for visual rendering. */
function getJunctionMap(
  paths: MapJourneyPath[]
): Map<string, {splits: number; rejoins: number}> {
  const map = new Map<string, {splits: number; rejoins: number}>();
  const bump = (key: string, field: 'splits' | 'rejoins') => {
    const cur = map.get(key) ?? {splits: 0, rejoins: 0};
    cur[field] += 1;
    map.set(key, cur);
  };
  for (const p of paths) {
    if (p.parentPathId !== undefined && p.parentPointIndex !== undefined) {
      bump(`${p.parentPathId}:${p.parentPointIndex}`, 'splits');
    }
    if (p.rejoinPathId !== undefined && p.rejoinPointIndex !== undefined) {
      bump(`${p.rejoinPathId}:${p.rejoinPointIndex}`, 'rejoins');
    }
  }
  return map;
}

interface PathSample {
  x: number;
  y: number;
  active: boolean;
  finished: boolean;
  /** Index of the waypoint most recently passed (or reached). */
  reachedIndex: number;
}

interface PathWindow {
  start: number;
  end: number;
}

/**
 * Sample a path's position and reached waypoint index at the current scrubber value.
 * In percentage mode, `window` maps the branch onto [start..end] of the global 0..1 timeline
 * so it remains hidden (null) until the parent reaches the split point and finishes right at rejoin.
 */
function samplePathAtTime(
  path: MapJourneyPath,
  currentValue: number,
  useYears: boolean,
  window?: PathWindow,
  inheritedTimes?: {start?: number; end?: number}
): PathSample | null {
  if (path.points.length < 2) return null;

  if (!useYears) {
    const globalProgress = Math.max(0, Math.min(1, currentValue / 100));
    const winStart = window?.start ?? 0;
    const winEnd = window?.end ?? 1;

    // Never show a character on a split branch before the parent reaches the split point
    if (path.parentPathId !== undefined && globalProgress < winStart - 1e-6) {
      return null;
    }

    const span = winEnd - winStart;
    const progress =
      span > 1e-6
        ? Math.max(0, Math.min(1, (globalProgress - winStart) / span))
        : globalProgress >= winStart - 1e-6
          ? 1
          : 0;

    const arc = computeArcProgress(path.points);
    let reachedIndex = 0;
    for (let i = 0; i < arc.length; i++) {
      if (progress + 1e-6 >= arc[i]) reachedIndex = i;
    }
    const pt = interpolateByProgress(path.points, progress);
    const active = globalProgress > winStart + 1e-6 && globalProgress < winEnd - 1e-6;
    const finished = globalProgress >= winEnd - 1e-6;
    return {
      x: pt.x,
      y: pt.y,
      active,
      finished,
      reachedIndex,
    };
  }

  const times = resolvePathTimes(path.points);
  if (!times) {
    // Untimed branch attached to a timed parent/rejoin window
    const startYear = inheritedTimes?.start;
    const endYear = inheritedTimes?.end;
    if (startYear !== undefined) {
      if (currentValue < startYear) return null;
      if (endYear !== undefined && endYear > startYear) {
        if (currentValue >= endYear) {
          const last = path.points[path.points.length - 1];
          return {
            x: last.x,
            y: last.y,
            active: false,
            finished: true,
            reachedIndex: path.points.length - 1,
          };
        }
        const progress = Math.max(0, Math.min(1, (currentValue - startYear) / (endYear - startYear)));
        const arc = computeArcProgress(path.points);
        let reachedIndex = 0;
        for (let i = 0; i < arc.length; i++) {
          if (progress + 1e-6 >= arc[i]) reachedIndex = i;
        }
        const pt = interpolateByProgress(path.points, progress);
        return {
          x: pt.x,
          y: pt.y,
          active: currentValue > startYear,
          finished: false,
          reachedIndex,
        };
      }
      return {
        x: path.points[0].x,
        y: path.points[0].y,
        active: false,
        finished: false,
        reachedIndex: 0,
      };
    }

    // Root untimed path on a timed map: wait at start waypoint
    return {
      x: path.points[0].x,
      y: path.points[0].y,
      active: false,
      finished: false,
      reachedIndex: 0,
    };
  }

  // Timed branch must still never appear before its parent reaches the split point
  if (
    path.parentPathId !== undefined &&
    inheritedTimes?.start !== undefined &&
    currentValue < inheritedTimes.start
  ) {
    return null;
  }

  const start = times[0];
  const end = times[times.length - 1];
  if (currentValue < start) return null;
  if (currentValue >= end) {
    const last = path.points[path.points.length - 1];
    return {
      x: last.x,
      y: last.y,
      active: false,
      finished: true,
      reachedIndex: path.points.length - 1,
    };
  }

  let reachedIndex = 0;
  for (let i = 0; i < times.length; i++) {
    if (currentValue >= times[i]) reachedIndex = i;
  }

  for (let i = 0; i < times.length - 1; i++) {
    const t0 = times[i];
    const t1 = times[i + 1];
    if (currentValue >= t0 && currentValue <= t1) {
      const frac = t1 > t0 ? (currentValue - t0) / (t1 - t0) : 0;
      return {
        x: path.points[i].x + (path.points[i + 1].x - path.points[i].x) * frac,
        y: path.points[i].y + (path.points[i + 1].y - path.points[i].y) * frac,
        active: true,
        finished: false,
        reachedIndex,
      };
    }
  }
  return null;
}

/**
 * Determine whether a branch's travelers have departed their parent path at currentValue.
 */
function hasBranchDeparted(
  branch: MapJourneyPath,
  parentSample: PathSample | null,
  pathsById: Map<string, MapJourneyPath>,
  currentValue: number,
  useYears: boolean,
  branchWindow?: PathWindow
): boolean {
  if (branch.parentPathId === undefined || branch.parentPointIndex === undefined) return false;
  const parent = pathsById.get(branch.parentPathId);
  if (!parent) return false;

  if (useYears) {
    const parentTimes = resolvePathTimes(parent.points);
    if (parentTimes && parentTimes[branch.parentPointIndex] !== undefined) {
      return currentValue >= parentTimes[branch.parentPointIndex];
    }
    const branchTimes = resolvePathTimes(branch.points);
    if (branchTimes) {
      return Boolean(parentSample) && currentValue >= branchTimes[0];
    }
    return parentSample ? parentSample.reachedIndex >= branch.parentPointIndex : false;
  }

  const globalProgress = Math.max(0, Math.min(1, currentValue / 100));
  if (branchWindow) {
    return globalProgress >= branchWindow.start - 1e-6;
  }
  return parentSample ? parentSample.reachedIndex >= branch.parentPointIndex : false;
}

/**
 * Compute all animated path markers and their active (non-duplicated) travelers at currentValue:
 * - Before a split branch's parent reaches the split stop, NO character appears on the branch.
 * - When a traveler splits off onto a child branch, they LEAVE the parent path from that stop onward
 *   and begin their journey directly at the split stop.
 * - When a branch reconnects to a target path and both have reached the rejoin stop, the branch's
 *   active travelers MERGE back onto the target path and the branch marker hides to avoid duplicates.
 */
function computeJourneyFrameState(
  paths: MapJourneyPath[],
  currentValue: number,
  useYears: boolean,
  characterMap: Map<string, CharacterProfile>
): {path: MapJourneyPath; sample: PathSample; travelers: CharacterProfile[]}[] {
  const pathsById = new Map(paths.map((p) => [p.id, p]));

  // Compute global [start..end] fraction windows for percentage-mode playback (handles nested splits & rejoins)
  const windowCache = new Map<string, PathWindow>();
  const winVisiting = new Set<string>();

  const getPathWindow = (pathId: string): PathWindow => {
    const cached = windowCache.get(pathId);
    if (cached) return cached;
    if (winVisiting.has(pathId)) return {start: 0, end: 1};
    const p = pathsById.get(pathId);
    if (!p || p.points.length < 2) return {start: 0, end: 1};

    winVisiting.add(pathId);
    let start = 0;
    let end = 1;

    if (p.parentPathId !== undefined && p.parentPointIndex !== undefined) {
      const parent = pathsById.get(p.parentPathId);
      if (parent && parent.points.length >= 2) {
        const parentWin = getPathWindow(parent.id);
        const parentArc = computeArcProgress(parent.points);
        const splitLocal = parentArc[Math.min(p.parentPointIndex, parentArc.length - 1)] ?? 0;
        start = parentWin.start + (parentWin.end - parentWin.start) * splitLocal;
      }
    }

    if (p.rejoinPathId !== undefined && p.rejoinPointIndex !== undefined) {
      const target = pathsById.get(p.rejoinPathId);
      if (target && target.points.length >= 2) {
        const targetWin = getPathWindow(target.id);
        const targetArc = computeArcProgress(target.points);
        const rejoinLocal = targetArc[Math.min(p.rejoinPointIndex, targetArc.length - 1)] ?? 1;
        const candidateEnd = targetWin.start + (targetWin.end - targetWin.start) * rejoinLocal;
        end = candidateEnd > start + 1e-4 ? candidateEnd : 1;
      }
    }

    winVisiting.delete(pathId);
    const win = {start, end};
    windowCache.set(pathId, win);
    return win;
  };

  // Resolve inherited start/end world years for branches anchored to timed paths
  const getInheritedYears = (p: MapJourneyPath): {start?: number; end?: number} => {
    let start: number | undefined;
    let end: number | undefined;
    if (p.parentPathId !== undefined && p.parentPointIndex !== undefined) {
      const parent = pathsById.get(p.parentPathId);
      if (parent) {
        const parentTimes = resolvePathTimes(parent.points);
        if (parentTimes && parentTimes[p.parentPointIndex] !== undefined) {
          start = parentTimes[p.parentPointIndex];
        }
      }
    }
    if (p.rejoinPathId !== undefined && p.rejoinPointIndex !== undefined) {
      const target = pathsById.get(p.rejoinPathId);
      if (target) {
        const targetTimes = resolvePathTimes(target.points);
        if (targetTimes && targetTimes[p.rejoinPointIndex] !== undefined) {
          end = targetTimes[p.rejoinPointIndex];
        }
      }
    }
    return {start, end};
  };

  const samples = new Map<string, PathSample | null>();
  for (const p of paths) {
    const win = useYears ? undefined : getPathWindow(p.id);
    const inherited = useYears ? getInheritedYears(p) : undefined;
    samples.set(p.id, samplePathAtTime(p, currentValue, useYears, win, inherited));
  }

  // Enforce strict rule: if a branch has a parent path, it cannot render before the parent has reached the split
  const isBranchVisible = (p: MapJourneyPath): boolean => {
    const seen = new Set<string>();
    let cur: MapJourneyPath | undefined = p;
    while (cur && cur.parentPathId !== undefined && cur.parentPointIndex !== undefined) {
      if (seen.has(cur.id)) break;
      seen.add(cur.id);
      const parent = pathsById.get(cur.parentPathId);
      if (!parent) break;
      const parentSample = samples.get(parent.id) ?? null;
      const win = useYears ? undefined : getPathWindow(cur.id);
      if (!hasBranchDeparted(cur, parentSample, pathsById, currentValue, useYears, win)) {
        return false;
      }
      cur = parent;
    }
    return true;
  };

  // Memoized active traveler IDs per path at currentValue (handles nested splits & rejoins)
  const activeIdCache = new Map<string, string[]>();
  const visiting = new Set<string>();

  const getActiveIds = (pathId: string): string[] => {
    const cached = activeIdCache.get(pathId);
    if (cached) return cached;
    if (visiting.has(pathId)) return [];
    const p = pathsById.get(pathId);
    if (!p) return [];

    // Before a branch departs its parent, nobody is on the branch yet
    if (p.parentPathId !== undefined && !isBranchVisible(p)) {
      activeIdCache.set(pathId, []);
      return [];
    }

    visiting.add(pathId);
    const pSample = samples.get(pathId) ?? null;
    const set = new Set<string>(getPathTravelers(p));

    // Collect split & rejoin events attached to this path in waypoint order
    const events: {wpIdx: number; order: number; kind: 'split' | 'rejoin'; branch: MapJourneyPath}[] = [];
    for (const other of paths) {
      if (other.id === pathId) continue;
      if (other.parentPathId === pathId && other.parentPointIndex !== undefined) {
        events.push({wpIdx: other.parentPointIndex, order: 1, kind: 'split', branch: other});
      }
      if (other.rejoinPathId === pathId && other.rejoinPointIndex !== undefined) {
        events.push({wpIdx: other.rejoinPointIndex, order: 0, kind: 'rejoin', branch: other});
      }
    }
    events.sort((a, b) => a.wpIdx - b.wpIdx || a.order - b.order);

    for (const ev of events) {
      if (ev.kind === 'split') {
        const win = useYears ? undefined : getPathWindow(ev.branch.id);
        if (hasBranchDeparted(ev.branch, pSample, pathsById, currentValue, useYears, win)) {
          for (const cid of getPathTravelers(ev.branch)) {
            set.delete(cid);
          }
        }
      } else {
        const bSample = samples.get(ev.branch.id) ?? null;
        const targetReached = pSample ? pSample.reachedIndex >= ev.wpIdx : false;
        const branchArrived = Boolean(bSample?.finished) && isBranchVisible(ev.branch);
        if (targetReached && branchArrived) {
          for (const cid of getActiveIds(ev.branch.id)) {
            set.add(cid);
          }
        }
      }
    }

    visiting.delete(pathId);
    const out = Array.from(set);
    activeIdCache.set(pathId, out);
    return out;
  };

  const results: {path: MapJourneyPath; sample: PathSample; travelers: CharacterProfile[]}[] = [];

  for (const path of paths) {
    const sample = samples.get(path.id) ?? null;
    if (!sample) continue;

    // Never show any marker or character on a split branch until the parent reaches the split point
    if (path.parentPathId !== undefined && !isBranchVisible(path)) {
      continue;
    }

    // If this branch has a rejoin target and BOTH the branch finished AND the target reached
    // that rejoin stop, hide this branch marker so its travelers appear only on the target path.
    if (path.rejoinPathId !== undefined && path.rejoinPointIndex !== undefined && sample.finished) {
      const targetSample = samples.get(path.rejoinPathId) ?? null;
      if (targetSample && targetSample.reachedIndex >= path.rejoinPointIndex) {
        continue;
      }
    }

    const baseTravelers = getPathTravelers(path);
    const activeIds = getActiveIds(path.id);

    // If everyone on this path has split off onto child branches, don't show a ghost dot
    if (baseTravelers.length > 0 && activeIds.length === 0) {
      continue;
    }

    const travelers = activeIds
      .map((cid) => characterMap.get(cid))
      .filter((c): c is CharacterProfile => Boolean(c));

    results.push({path, sample, travelers});
  }

  return results;
}

function MapEventSyncBadge({
  timelineName,
  eventTitle,
}: {
  timelineName: string;
  eventTitle: string;
}) {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-emerald-500/12 px-2 py-1 text-[10.5px] font-medium text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200">
      <Link2 className="h-3 w-3 shrink-0" />
      <span className="truncate">
        Synced: {eventTitle} ({timelineName})
      </span>
    </div>
  );
}

export function MapLibraryWorkspace({
  maps,
  activeMapId,
  characters,
  timelines = [],
  worldEntries = [],
  notes = [],
  calendars = [],
  onSelectMap,
  onChangeMaps,
  onDeleteMap,
  onOpenCharacter,
  onOpenWorldEntry,
  onOpenNote,
  onOpenTimelineEvent,
  focusedEventId,
  onClearFocusedEvent,
  onAddEventToTimeline,
  onNotice,
}: MapLibraryWorkspaceProps) {
  const [tool, setTool] = useState<MapTool>('select');
  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [hoveredPin, setHoveredPin] = useState<{kind: 'location' | 'event'; id: string} | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [selectedWaypointIdx, setSelectedWaypointIdx] = useState<number | null>(null);
  const [moveWholePath, setMoveWholePath] = useState(false);
  const [presetMapsOpen, setPresetMapsOpen] = useState(false);
  const [pendingMapCrop, setPendingMapCrop] = useState<{src: string; name: string} | null>(null);

  const [pendingTokenCharId, setPendingTokenCharId] = useState<string>('');
  const [pendingLocColor, setPendingLocColor] = useState(COLOR_SWATCHES[0]);
  const [pendingLocKind, setPendingLocKind] = useState(LOCATION_KINDS[0]);
  const [pendingLocMode, setPendingLocMode] = useState<'new' | 'world'>('new');
  const [pendingLocWorldId, setPendingLocWorldId] = useState<string>('');
  const [pendingEventKind, setPendingEventKind] = useState(EVENT_KINDS[0].label);
  const [pendingEventColor, setPendingEventColor] = useState(EVENT_KINDS[0].color);
  const [pendingEventYear, setPendingEventYear] = useState<string>('0');
  const [pendingEventMode, setPendingEventMode] = useState<'new' | 'timeline'>('new');
  const [pendingEventSourceKey, setPendingEventSourceKey] = useState<string>('');
  const [pendingEventCalendarDate, setPendingEventCalendarDate] = useState<CalendarDateRef | undefined>(
    undefined
  );
  const [draftPoints, setDraftPoints] = useState<MapJourneyPoint[]>([]);
  const [draftBranchMeta, setDraftBranchMeta] = useState<{
    parentPathId: string;
    parentPointIndex: number;
    color: string;
    parentName: string;
    parentTravelerIds: string[];
    travelerIds: string[];
  } | null>(null);
  const [pickingReconnectForPathId, setPickingReconnectForPathId] = useState<string | null>(null);
  const [rulerPoints, setRulerPoints] = useState<{x: number; y: number}[]>([]);
  const [draftRegionPoints, setDraftRegionPoints] = useState<{x: number; y: number}[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [showRegions, setShowRegions] = useState(true);
  const [showMapLabels, setShowMapLabels] = useState(true);
  const [travelPaceId, setTravelPaceId] = useState('walk');
  const [mapAspect, setMapAspect] = useState(1.5);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameDesc, setRenameDesc] = useState('');
  const [eraPopoverOpen, setEraPopoverOpen] = useState(false);

  // Unified timeline scrubber playback across ALL paths & events
  const [simPlaying, setSimPlaying] = useState(false);
  const [simValue, setSimValue] = useState(0);
  const simValueRef = useRef(0);
  simValueRef.current = simValue;
  const [simSpeed, setSimSpeed] = useState<0.5 | 1 | 2 | 4>(1);
  const [pauseOnEvents, setPauseOnEvents] = useState(true);
  const pauseOnEventsRef = useRef(true);
  pauseOnEventsRef.current = pauseOnEvents;
  const [spotlightEventId, setSpotlightEventId] = useState<string | null>(null);
  const [holdingForEvent, setHoldingForEvent] = useState(false);
  const visitedEventIdsRef = useRef<Set<string>>(new Set());
  const eventHoldUntilRef = useRef<number>(0);
  const spotlightClearTimerRef = useRef<number | null>(null);
  const simRafRef = useRef<number | null>(null);
  const simLastTimeRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mapLayerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<
    | {kind: 'location'; id: string}
    | {kind: 'event'; id: string}
    | {kind: 'token'; id: string}
    | {kind: 'waypoint'; pathId: string; pointIndex: number}
    | {kind: 'regionVertex'; regionId: string; pointIndex: number}
    | {
        kind: 'wholePath';
        pathId: string;
        startPt: MapJourneyPoint;
        origPoints: MapJourneyPoint[];
      }
    | null
  >(null);
  const panDragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(
    null
  );
  const dragRafRef = useRef<number | null>(null);
  const pendingPointerRef = useRef<{clientX: number; clientY: number} | null>(null);
  const suppressMapClickRef = useRef(false);

  const sortedWorldEntries = useMemo(
    () =>
      [...worldEntries].sort((a, b) => {
        if (a.kind === 'place' && b.kind !== 'place') return -1;
        if (b.kind === 'place' && a.kind !== 'place') return 1;
        return a.name.localeCompare(b.name);
      }),
    [worldEntries]
  );

  const allTimelineEvents = useMemo(
    () =>
      timelines.flatMap((tl) =>
        tl.events.map((te) => ({tl, te, key: `${tl.id}:${te.id}`}))
      ),
    [timelines]
  );

  const activeMap = useMemo(
    () => (activeMapId ? maps.find((m) => m.id === activeMapId) ?? null : null),
    [maps, activeMapId]
  );

  const activeCalendar = useMemo(
    () => findCalendarOrDefault(calendars, activeMap?.calendarId),
    [calendars, activeMap?.calendarId]
  );

  const activeCalendarEras = useMemo(
    () => (activeCalendar ? sortEras(activeCalendar.eras) : []),
    [activeCalendar]
  );

  const characterMap = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  // Compute global time span (with intra-year precision) across all timed waypoints on the active map
  const timeRange = useMemo(() => {
    if (!activeMap) return {useYears: false, min: 0, max: 100, showSubYear: false};
    let min = Infinity;
    let max = -Infinity;
    let hasSubYearOffset = false;
    const seenWholeYears = new Set<number>();
    let sharesWholeYear = false;
    for (const p of activeMap.paths) {
      for (const pt of p.points) {
        const t = getPointTime(pt);
        if (t !== undefined) {
          if (t < min) min = t;
          if (t > max) max = t;
          if ((pt.yearOffset ?? 0) > 0) hasSubYearOffset = true;
          const yr = pt.year as number;
          if (seenWholeYears.has(yr)) sharesWholeYear = true;
          else seenWholeYears.add(yr);
        }
      }
    }
    for (const ev of activeMap.events ?? []) {
      const t = ev.year + (ev.yearOffset ?? 0);
      if (t < min) min = t;
      if (t > max) max = t;
      if ((ev.yearOffset ?? 0) > 0) hasSubYearOffset = true;
      if (seenWholeYears.has(ev.year)) sharesWholeYear = true;
      else seenWholeYears.add(ev.year);
    }
    if (min !== Infinity && max !== -Infinity) {
      const span = max - min;
      const showSubYear = hasSubYearOffset || sharesWholeYear || span < 12;
      if (span < 1e-6) {
        const baseYear = Math.floor(min);
        return {useYears: true, min: baseYear, max: baseYear + 1, showSubYear: true};
      }
      return {useYears: true, min, max, showSubYear};
    }
    return {useYears: false, min: 0, max: 100, showSubYear: false};
  }, [activeMap]);

  // Keep simValue clamped inside current range when switching maps or editing years
  useEffect(() => {
    setSimValue((prev) => {
      if (prev < timeRange.min) return timeRange.min;
      if (prev > timeRange.max) return timeRange.max;
      return prev;
    });
  }, [timeRange.min, timeRange.max]);

  useEffect(() => {
    if (!pendingTokenCharId && characters.length > 0) {
      setPendingTokenCharId(characters[0].id);
    }
  }, [characters, pendingTokenCharId]);

  useEffect(() => {
    setSelectedLocId(null);
    setSelectedEventId(null);
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setSelectedRegionId(null);
    setDraftRegionPoints([]);
    setSelectedWaypointIdx(null);
    setMoveWholePath(false);
    setDraftPoints([]);
    setDraftBranchMeta(null);
    setPickingReconnectForPathId(null);
    setTool('select');
    setZoom(1);
    setPan({x: 0, y: 0});
    setSimPlaying(false);
    setSpotlightEventId(null);
    setHoldingForEvent(false);
    eventHoldUntilRef.current = 0;
    visitedEventIdsRef.current.clear();
    setEraPopoverOpen(false);
  }, [activeMap?.id]);

  // Per-map in-memory Undo/Redo history (never modifies save format)
  const historyPastRef = useRef<StoryMap[]>([]);
  const historyFutureRef = useRef<StoryMap[]>([]);
  const lastHistoryPushRef = useRef<number>(0);
  const [historyVersion, setHistoryVersion] = useState(0);
  const canUndo = historyVersion >= 0 && historyPastRef.current.length > 0;
  const canRedo = historyVersion >= 0 && historyFutureRef.current.length > 0;

  useEffect(() => {
    historyPastRef.current = [];
    historyFutureRef.current = [];
    lastHistoryPushRef.current = 0;
    setHistoryVersion((v) => v + 1);
  }, [activeMap?.id]);

  // Reset simValue to start when map changes
  useEffect(() => {
    setSimValue(timeRange.min);
  }, [activeMap?.id]);

  // Focus & spotlight a map event when jumping from a Timeline card
  useEffect(() => {
    if (!focusedEventId || !activeMap) return;
    const ev = (activeMap.events ?? []).find((e) => e.id === focusedEventId);
    if (!ev) {
      onClearFocusedEvent?.();
      return;
    }
    const t = ev.year + (ev.yearOffset ?? 0);
    setSimPlaying(false);
    setSimValue(t);
    simValueRef.current = t;
    setSelectedEventId(ev.id);
    setSelectedLocId(null);
    setSelectedRegionId(null);
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setSpotlightEventId(ev.id);
    onClearFocusedEvent?.();
  }, [focusedEventId, activeMap, onClearFocusedEvent]);

  const updateMap = useCallback(
    (updater: (m: StoryMap) => StoryMap) => {
      if (!activeMap) return;
      const nowMs = Date.now();
      // Coalesce continuous drags / rapid typing into a single undo snapshot
      if (nowMs - lastHistoryPushRef.current > 600) {
        historyPastRef.current = [...historyPastRef.current.slice(-39), activeMap];
        historyFutureRef.current = [];
        setHistoryVersion((v) => v + 1);
      }
      lastHistoryPushRef.current = nowMs;
      const now = new Date().toISOString();
      onChangeMaps(maps.map((m) => (m.id === activeMap.id ? {...updater(m), updatedAt: now} : m)));
    },
    [activeMap, maps, onChangeMaps]
  );

  const handleUndo = useCallback(() => {
    if (!activeMap || historyPastRef.current.length === 0) return;
    const previous = historyPastRef.current[historyPastRef.current.length - 1];
    historyPastRef.current = historyPastRef.current.slice(0, -1);
    historyFutureRef.current = [...historyFutureRef.current.slice(-39), activeMap];
    lastHistoryPushRef.current = 0;
    setHistoryVersion((v) => v + 1);
    onChangeMaps(maps.map((m) => (m.id === activeMap.id ? previous : m)));
  }, [activeMap, maps, onChangeMaps]);

  const handleRedo = useCallback(() => {
    if (!activeMap || historyFutureRef.current.length === 0) return;
    const nextSnapshot = historyFutureRef.current[historyFutureRef.current.length - 1];
    historyFutureRef.current = historyFutureRef.current.slice(0, -1);
    historyPastRef.current = [...historyPastRef.current.slice(-39), activeMap];
    lastHistoryPushRef.current = 0;
    setHistoryVersion((v) => v + 1);
    onChangeMaps(maps.map((m) => (m.id === activeMap.id ? nextSnapshot : m)));
  }, [activeMap, maps, onChangeMaps]);

  useEffect(() => {
    if (!activeMap) return;
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (key === 'z' && !e.shiftKey) {
        if (historyPastRef.current.length > 0) {
          e.preventDefault();
          handleUndo();
        }
      } else if ((key === 'z' && e.shiftKey) || key === 'y') {
        if (historyFutureRef.current.length > 0) {
          e.preventDefault();
          handleRedo();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeMap, handleUndo, handleRedo]);

  const updateMapRef = useRef(updateMap);
  updateMapRef.current = updateMap;

  const clientToPercent = useCallback((clientX: number, clientY: number) => {
    const el = mapLayerRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    return {x: Number(x.toFixed(2)), y: Number(y.toFixed(2))};
  }, []);

  // Global Pointer Listeners for locations, tokens, path waypoints, whole-path moves & map pan (RAF-throttled)
  useEffect(() => {
    const flushDrag = (clientX: number, clientY: number) => {
      const drag = dragRef.current;
      if (drag) {
        const pt = clientToPercent(clientX, clientY);
        if (!pt) return;
        suppressMapClickRef.current = true;

        if (drag.kind === 'location') {
          updateMapRef.current((m) => ({
            ...m,
            locations: m.locations.map((loc) =>
              loc.id === drag.id ? {...loc, x: pt.x, y: pt.y} : loc
            ),
          }));
        } else if (drag.kind === 'event') {
          updateMapRef.current((m) => ({
            ...m,
            events: (m.events ?? []).map((ev) =>
              ev.id === drag.id ? {...ev, x: pt.x, y: pt.y} : ev
            ),
          }));
        } else if (drag.kind === 'token') {
          updateMapRef.current((m) => ({
            ...m,
            tokens: m.tokens.map((tk) => (tk.id === drag.id ? {...tk, x: pt.x, y: pt.y} : tk)),
          }));
        } else if (drag.kind === 'waypoint') {
          updateMapRef.current((m) => {
            const root = resolveJunctionRoot(m.paths, drag.pathId, drag.pointIndex);
            const moved = m.paths.map((p) =>
              p.id === root.pathId
                ? {
                    ...p,
                    points: p.points.map((wp, idx) =>
                      idx === root.pointIndex ? {...wp, x: pt.x, y: pt.y} : wp
                    ),
                  }
                : p
            );
            return {...m, paths: syncConnectedEndpoints(moved)};
          });
        } else if (drag.kind === 'wholePath') {
          const dx = pt.x - drag.startPt.x;
          const dy = pt.y - drag.startPt.y;
          updateMapRef.current((m) => {
            const moved = m.paths.map((p) =>
              p.id === drag.pathId
                ? {
                    ...p,
                    points: drag.origPoints.map((wp) => ({
                      ...wp,
                      x: Number(Math.max(0, Math.min(100, wp.x + dx)).toFixed(2)),
                      y: Number(Math.max(0, Math.min(100, wp.y + dy)).toFixed(2)),
                    })),
                  }
                : p
            );
            return {...m, paths: syncConnectedEndpoints(moved)};
          });
        } else if (drag.kind === 'regionVertex') {
          updateMapRef.current((m) => ({
            ...m,
            regions: (m.regions ?? []).map((r) =>
              r.id === drag.regionId
                ? {
                    ...r,
                    points: r.points.map((rp, idx) =>
                      idx === drag.pointIndex ? {x: pt.x, y: pt.y} : rp
                    ),
                  }
                : r
            ),
          }));
        }
        return;
      }

      if (panDragRef.current) {
        const p = panDragRef.current;
        const dx = clientX - p.startX;
        const dy = clientY - p.startY;
        if (Math.hypot(dx, dy) > 3) suppressMapClickRef.current = true;
        setPan({x: p.origX + dx, y: p.origY + dy});
      }
    };

    const handleMove = (e: PointerEvent) => {
      if (!dragRef.current && !panDragRef.current) return;
      pendingPointerRef.current = {clientX: e.clientX, clientY: e.clientY};
      if (dragRafRef.current === null) {
        dragRafRef.current = window.requestAnimationFrame(() => {
          dragRafRef.current = null;
          const pending = pendingPointerRef.current;
          pendingPointerRef.current = null;
          if (pending) flushDrag(pending.clientX, pending.clientY);
        });
      }
    };

    const handleUp = () => {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      const pending = pendingPointerRef.current;
      pendingPointerRef.current = null;
      if (pending) flushDrag(pending.clientX, pending.clientY);
      if (dragRef.current || panDragRef.current) {
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      }
      dragRef.current = null;
      panDragRef.current = null;
      window.setTimeout(() => {
        suppressMapClickRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
      pendingPointerRef.current = null;
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [clientToPercent]);

  // Smooth simultaneous playback loop across all paths & timed map events
  useEffect(() => {
    const hasPaths = Boolean(activeMap && activeMap.paths.length > 0);
    const hasEvents = Boolean(activeMap && (activeMap.events ?? []).length > 0);
    if (!simPlaying || !activeMap || (!hasPaths && !hasEvents)) {
      if (simRafRef.current !== null) {
        window.cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
      eventHoldUntilRef.current = 0;
      setHoldingForEvent(false);
      return;
    }

    simLastTimeRef.current = performance.now();
    const span = Math.max(1e-4, timeRange.max - timeRange.min);
    const baseDurationMs = 9000 / simSpeed;
    const sortedEvents = [...(activeMap.events ?? [])]
      .map((ev) => ({ev, t: ev.year + (ev.yearOffset ?? 0)}))
      .sort((a, b) => a.t - b.t);

    const tick = (now: number) => {
      if (eventHoldUntilRef.current > 0) {
        if (now < eventHoldUntilRef.current) {
          simLastTimeRef.current = now;
          simRafRef.current = window.requestAnimationFrame(tick);
          return;
        }
        eventHoldUntilRef.current = 0;
        setHoldingForEvent(false);
        setSpotlightEventId(null);
        simLastTimeRef.current = now;
      }

      const dt = now - simLastTimeRef.current;
      simLastTimeRef.current = now;
      const prev = simValueRef.current;
      const next = prev + (dt / baseDurationMs) * span;

      // Check if playback reaches or crosses an unvisited timed event
      const crossed = sortedEvents.find(
        ({ev, t}) =>
          !visitedEventIdsRef.current.has(ev.id) &&
          t >= prev - 1e-6 &&
          t <= next
      );
      if (crossed) {
        visitedEventIdsRef.current.add(crossed.ev.id);
        simValueRef.current = crossed.t;
        setSimValue(crossed.t);
        setSpotlightEventId(crossed.ev.id);
        if (spotlightClearTimerRef.current !== null) {
          window.clearTimeout(spotlightClearTimerRef.current);
          spotlightClearTimerRef.current = null;
        }
        if (pauseOnEventsRef.current && crossed.ev.pauseOnEvent !== false) {
          eventHoldUntilRef.current = now + 1700;
          setHoldingForEvent(true);
        } else {
          spotlightClearTimerRef.current = window.setTimeout(() => {
            setSpotlightEventId((curr) => (curr === crossed.ev.id ? null : curr));
            spotlightClearTimerRef.current = null;
          }, 1700);
        }
        simRafRef.current = window.requestAnimationFrame(tick);
        return;
      }

      if (next >= timeRange.max) {
        simValueRef.current = timeRange.max;
        setSimValue(timeRange.max);
        setSimPlaying(false);
        setHoldingForEvent(false);
        simRafRef.current = null;
        return;
      }
      simValueRef.current = next;
      setSimValue(next);
      simRafRef.current = window.requestAnimationFrame(tick);
    };

    simRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (simRafRef.current !== null) {
        window.cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
      if (spotlightClearTimerRef.current !== null) {
        window.clearTimeout(spotlightClearTimerRef.current);
        spotlightClearTimerRef.current = null;
      }
    };
  }, [simPlaying, activeMap, timeRange.min, timeRange.max, simSpeed]);

  const handleUploadMap = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const rawUrl = await readFileAsRawDataUrl(file);
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'New Map';
      setPendingMapCrop({src: rawUrl, name: baseName});
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Could not upload map.', 'error');
    }
  };

  const handleAddPresetMap = (preset: MapPreset) => {
    const now = new Date().toISOString();
    const created: StoryMap = {
      id: generateId('map'),
      name: preset.label,
      description: preset.subtitle,
      imageUrl: preset.url,
      locations: [],
      tokens: [],
      paths: [],
      createdAt: now,
      updatedAt: now,
    };
    onChangeMaps([created, ...maps]);
    onSelectMap(created.id);
    setPresetMapsOpen(false);
    onNotice(`Added "${preset.label}" map.`);
  };

  const handleMapClick = (e: React.MouseEvent) => {
    if (!activeMap || suppressMapClickRef.current) return;
    const pt = clientToPercent(e.clientX, e.clientY);
    if (!pt) return;

    if (tool === 'location') {
      if (pendingLocMode === 'world') {
        const entry =
          worldEntries.find((w) => w.id === pendingLocWorldId) ??
          worldEntries.find((w) => w.kind === 'place') ??
          worldEntries[0];
        if (!entry) {
          onNotice('Add a place or entry in World DB first, or switch to New Pin.', 'error');
          return;
        }
        const pin: MapLocationPin = {
          id: generateId('loc'),
          name: entry.name,
          kind: entry.subtype || (entry.kind === 'place' ? 'Landmark' : entry.kind),
          icon: entry.kind === 'place' ? 'city' : 'star',
          x: pt.x,
          y: pt.y,
          color: entry.color || pendingLocColor,
          notes: [entry.summary, entry.origin ? `Origin: ${entry.origin}` : '']
            .filter(Boolean)
            .join('\n'),
          linkedWorldEntryId: entry.id,
        };
        updateMap((m) => ({...m, locations: [...m.locations, pin]}));
        setSelectedLocId(pin.id);
        setSelectedEventId(null);
        setSelectedTokenId(null);
        setSelectedPathId(null);
        setSelectedWaypointIdx(null);
        setTool('select');
        onNotice(`Placed "${entry.name}" from World DB.`);
        return;
      }

      const pin: MapLocationPin = {
        id: generateId('loc'),
        name: `New ${pendingLocKind === 'Custom' ? 'Location' : pendingLocKind}`,
        kind: pendingLocKind,
        x: pt.x,
        y: pt.y,
        color: pendingLocColor,
        notes: '',
      };
      updateMap((m) => ({...m, locations: [...m.locations, pin]}));
      setSelectedLocId(pin.id);
      setSelectedEventId(null);
      setSelectedTokenId(null);
      setSelectedPathId(null);
      setSelectedWaypointIdx(null);
      setTool('select');
      return;
    }

    if (tool === 'event') {
      if (pendingEventMode === 'timeline') {
        const allTlEvents = timelines.flatMap((tl) =>
          tl.events.map((te) => ({tl, te, key: `${tl.id}:${te.id}`}))
        );
        const picked =
          allTlEvents.find((x) => x.key === pendingEventSourceKey) ?? allTlEvents[0];
        if (!picked) {
          onNotice('Add an event on a Timeline first, or switch to New Event.', 'error');
          return;
        }
        const linkedCalDate = picked.te.calendarDate;
        const parsedFromLabel = parseYearFromDateLabel(picked.te.dateLabel);
        const parsedInput = Number(pendingEventYear);
        const yr = linkedCalDate
          ? linkedCalDate.worldYear
          : parsedFromLabel !== null && pendingEventYear === String(parsedFromLabel)
            ? parsedFromLabel
            : Number.isFinite(parsedInput)
              ? Math.round(parsedInput)
              : (parsedFromLabel ?? Math.round(simValue));
        const yrOffset = linkedCalDate
          ? getYearOffsetFromDate(calendars, linkedCalDate)
          : undefined;
        const lowerTitle = `${picked.te.title} ${picked.te.summary ?? ''}`.toLowerCase();
        const inferredMeta =
          /battle|war|siege|raid|ambush|clash/.test(lowerTitle)
            ? EVENT_KINDS[0]
            : /treaty|pact|truce|peace|alliance/.test(lowerTitle)
              ? EVENT_KINDS[1]
              : /fire|quake|storm|flood|burn|disaster|fall|ruin/.test(lowerTitle)
                ? EVENT_KINDS[2]
                : /found|built|establish|born/.test(lowerTitle)
                  ? EVENT_KINDS[3]
                  : /crown|king|queen|coronation|throne/.test(lowerTitle)
                    ? EVENT_KINDS[5]
                    : /death|died|murder|assass/.test(lowerTitle)
                      ? EVENT_KINDS[6]
                      : EVENT_KINDS[0];
        const ev: MapEvent = {
          id: generateId('mapev'),
          title: picked.te.title,
          kind: inferredMeta.label,
          year: yr,
          ...(yrOffset && yrOffset > 0 ? {yearOffset: yrOffset} : {}),
          ...(linkedCalDate ? {calendarDate: linkedCalDate} : {}),
          x: pt.x,
          y: pt.y,
          color: picked.te.color || inferredMeta.color,
          icon: inferredMeta.icon,
          customEmoji: inferredMeta.emoji,
          notes: [picked.te.summary, picked.te.notes].filter(Boolean).join('\n'),
          pauseOnEvent: true,
          linkedTimelineId: picked.tl.id,
          linkedTimelineEventId: picked.te.id,
        };
        updateMap((m) => ({...m, events: [...(m.events ?? []), ev]}));
        setSelectedEventId(ev.id);
        setSelectedLocId(null);
        setSelectedRegionId(null);
        setSelectedTokenId(null);
        setSelectedPathId(null);
        setSelectedWaypointIdx(null);
        setTool('select');
        onNotice(`Placed "${ev.title}" from timeline "${picked.tl.name}".`);
        return;
      }

      const meta = EVENT_KINDS.find((k) => k.label === pendingEventKind) ?? EVENT_KINDS[0];
      const parsedYear = Number(pendingEventYear);
      const yr = pendingEventCalendarDate
        ? pendingEventCalendarDate.worldYear
        : Number.isFinite(parsedYear)
          ? Math.round(parsedYear)
          : Math.round(simValue);
      const yrOffset = pendingEventCalendarDate
        ? getYearOffsetFromDate(calendars, pendingEventCalendarDate)
        : undefined;
      const ev: MapEvent = {
        id: generateId('mapev'),
        title: `New ${pendingEventKind === 'Custom' ? 'Event' : pendingEventKind}`,
        kind: pendingEventKind,
        year: yr,
        ...(yrOffset && yrOffset > 0 ? {yearOffset: yrOffset} : {}),
        ...(pendingEventCalendarDate ? {calendarDate: pendingEventCalendarDate} : {}),
        x: pt.x,
        y: pt.y,
        color: pendingEventColor,
        icon: meta.icon,
        customEmoji: meta.emoji,
        notes: '',
        pauseOnEvent: true,
      };
      updateMap((m) => ({...m, events: [...(m.events ?? []), ev]}));
      setSelectedEventId(ev.id);
      setSelectedLocId(null);
      setSelectedRegionId(null);
      setSelectedTokenId(null);
      setSelectedPathId(null);
      setSelectedWaypointIdx(null);
      setTool('select');
      const addedLabel = pendingEventCalendarDate
        ? formatCalendarDate(calendars, pendingEventCalendarDate)
        : activeCalendar
          ? formatWorldTimeWithCalendar(activeCalendar, yr, false)
          : `year ${yr}`;
      onNotice(`Added "${ev.title}" (${addedLabel}). Customize its date, icon, or notes on the right.`);
      return;
    }

    if (tool === 'token') {
      if (!pendingTokenCharId) {
        onNotice('Add a character first in the Characters tab to drop tokens.', 'error');
        return;
      }
      const token: MapCharacterToken = {
        id: generateId('tok'),
        characterId: pendingTokenCharId,
        x: pt.x,
        y: pt.y,
        note: '',
      };
      updateMap((m) => ({...m, tokens: [...m.tokens, token]}));
      setSelectedTokenId(token.id);
      setSelectedLocId(null);
      setSelectedEventId(null);
      setSelectedPathId(null);
      setSelectedWaypointIdx(null);
      setTool('select');
      return;
    }

    if (tool === 'path') {
      setDraftPoints((prev) => [...prev, pt]);
      return;
    }

    if (tool === 'region') {
      setDraftRegionPoints((prev) => [...prev, pt]);
      return;
    }

    if (tool === 'ruler') {
      setRulerPoints((prev) => [...prev, pt]);
      return;
    }

    if (pickingReconnectForPathId) {
      setPickingReconnectForPathId(null);
      return;
    }

    setSelectedLocId(null);
    setSelectedEventId(null);
    setSelectedRegionId(null);
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setMoveWholePath(false);
    setEraPopoverOpen(false);
  };

  const handleFinishRegion = () => {
    if (!activeMap || draftRegionPoints.length < 3) {
      onNotice('Click at least 3 points on the map to create a region.', 'error');
      return;
    }
    const count = (activeMap.regions ?? []).length;
    const region: MapRegion = {
      id: generateId('region'),
      name: `Region ${count + 1}`,
      color: COLOR_SWATCHES[count % COLOR_SWATCHES.length],
      opacity: 0.24,
      points: draftRegionPoints,
    };
    updateMap((m) => ({...m, regions: [...(m.regions ?? []), region]}));
    setDraftRegionPoints([]);
    setSelectedRegionId(region.id);
    setSelectedLocId(null);
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setTool('select');
    onNotice(`Created region "${region.name}".`);
  };

  const handleFinishPath = (rejoinTarget?: {pathId: string; pointIndex: number}) => {
    if (!activeMap) return;
    let pts = draftPoints;
    if (rejoinTarget) {
      const targetPath = activeMap.paths.find((p) => p.id === rejoinTarget.pathId);
      const targetWp = targetPath?.points[rejoinTarget.pointIndex];
      if (targetWp) {
        pts = [
          ...pts,
          {
            x: targetWp.x,
            y: targetWp.y,
            year: targetWp.year,
            yearOffset: targetWp.yearOffset,
            label: targetWp.label,
          },
        ];
      }
    }
    if (pts.length < 2) {
      setDraftPoints([]);
      setDraftBranchMeta(null);
      setTool('select');
      return;
    }
    const branch = draftBranchMeta;
    const travelers = branch
      ? branch.travelerIds
      : pendingTokenCharId
        ? [pendingTokenCharId]
        : [];
    const newPath: MapJourneyPath = {
      id: generateId('path'),
      name: branch ? `${branch.parentName} Branch` : `Journey ${activeMap.paths.length + 1}`,
      color: branch
        ? branch.color
        : COLOR_SWATCHES[activeMap.paths.length % COLOR_SWATCHES.length],
      dashed: true,
      characterId: travelers[0],
      travelerIds: travelers,
      parentPathId: branch?.parentPathId,
      parentPointIndex: branch?.parentPointIndex,
      rejoinPathId: rejoinTarget?.pathId,
      rejoinPointIndex: rejoinTarget?.pointIndex,
      points: pts,
      notes: '',
    };
    updateMap((m) => ({
      ...m,
      paths: syncConnectedEndpoints([...m.paths, newPath]),
    }));
    setDraftPoints([]);
    setDraftBranchMeta(null);
    setSelectedPathId(newPath.id);
    setSelectedWaypointIdx(null);
    setSelectedLocId(null);
    setSelectedTokenId(null);
    setTool('select');
    onNotice(
      rejoinTarget
        ? `Saved "${newPath.name}" and reconnected it to the journey.`
        : branch
          ? `Saved "${newPath.name}". Selected travelers split off at this stop.`
          : `Saved "${newPath.name}". Drag dots to reshape or add years!`
    );
  };

  const handleStartBranch = (path: MapJourneyPath, wpIdx: number) => {
    const wp = path.points[wpIdx];
    if (!wp) return;
    const nextColor =
      COLOR_SWATCHES[(COLOR_SWATCHES.indexOf(path.color) + 2) % COLOR_SWATCHES.length];
    const parentTravelers = getPathTravelers(path);
    setDraftBranchMeta({
      parentPathId: path.id,
      parentPointIndex: wpIdx,
      color: nextColor,
      parentName: path.name,
      parentTravelerIds: parentTravelers,
      travelerIds: parentTravelers.length > 0 ? [parentTravelers[0]] : [],
    });
    setDraftPoints([{x: wp.x, y: wp.y, year: wp.year, yearOffset: wp.yearOffset, label: wp.label}]);
    setPickingReconnectForPathId(null);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setTool('path');
    onNotice('Draw the branch stops. Click any stop on another path to reconnect later.');
  };

  const handleAttachRejoin = (branchPathId: string, targetPathId: string, targetPointIndex: number) => {
    updateMap((m) => {
      const next = m.paths.map((p) =>
        p.id === branchPathId
          ? {
              ...p,
              rejoinPathId: targetPathId,
              rejoinPointIndex: targetPointIndex,
            }
          : p
      );
      return {...m, paths: syncConnectedEndpoints(next)};
    });
    setPickingReconnectForPathId(null);
    setSelectedPathId(branchPathId);
    onNotice('Branch reconnected — its travelers will rejoin at that stop.');
  };

  const handleInsertMidpoint = (pathId: string, afterIdx: number) => {
    updateMap((m) => {
      const inserted = m.paths.map((p) => {
        if (p.id !== pathId) return p;
        const a = p.points[afterIdx];
        const b = p.points[afterIdx + 1];
        if (!a || !b) return p;
        const tA = getPointTime(a);
        const tB = getPointTime(b);
        const midTime =
          tA !== undefined && tB !== undefined ? splitTimeToYearOffset((tA + tB) / 2) : null;
        const mid: MapJourneyPoint = {
          x: Number(((a.x + b.x) / 2).toFixed(2)),
          y: Number(((a.y + b.y) / 2).toFixed(2)),
          ...(midTime ? midTime : {}),
        };
        const nextPts = [...p.points];
        nextPts.splice(afterIdx + 1, 0, mid);
        return {...p, points: nextPts};
      });
      return {...m, paths: reindexBranchesForInsert(inserted, pathId, afterIdx)};
    });
    setSelectedWaypointIdx(afterIdx + 1);
  };

  const toggleTravelerOnPath = (pathId: string, charId: string) => {
    updateMap((m) => ({
      ...m,
      paths: m.paths.map((p) => {
        if (p.id !== pathId) return p;
        const current = getPathTravelers(p);
        const next = current.includes(charId)
          ? current.filter((id) => id !== charId)
          : [...current, charId];
        return {...p, travelerIds: next, characterId: next[0]};
      }),
    }));
  };

  const startStagePan = (e: React.PointerEvent) => {
    if (tool !== 'select') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-map-interactive]')) return;
    panDragRef.current = {startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y};
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
  };

  const selectedLoc = activeMap?.locations.find((l) => l.id === selectedLocId) ?? null;
  const selectedEvent = (activeMap?.events ?? []).find((ev) => ev.id === selectedEventId) ?? null;
  const selectedRegion = activeMap?.regions?.find((r) => r.id === selectedRegionId) ?? null;
  const selectedToken = activeMap?.tokens.find((t) => t.id === selectedTokenId) ?? null;
  const selectedTokenChar = selectedToken ? characterMap.get(selectedToken.characterId) : undefined;
  const selectedPath = activeMap?.paths.find((p) => p.id === selectedPathId) ?? null;
  const selectedWaypoint =
    selectedPath && selectedWaypointIdx !== null
      ? selectedPath.points[selectedWaypointIdx] ?? null
      : null;

  const junctionMap = useMemo(
    () => (activeMap ? getJunctionMap(activeMap.paths) : new Map()),
    [activeMap]
  );

  // Live animated positions for ALL paths at current scrubber value
  // (split-off travelers leave their parent path and rejoin seamlessly on reconnect)
  const activeMarkers = useMemo(() => {
    if (!activeMap || activeMap.paths.length === 0) return [];
    const showAlways = simPlaying || simValue > timeRange.min;
    if (!showAlways) return [];
    return computeJourneyFrameState(
      activeMap.paths,
      simValue,
      timeRange.useYears,
      characterMap
    );
  }, [activeMap, simPlaying, simValue, timeRange, characterMap]);

  // --- Map Library Shelf View ---
  if (!activeMap) {
    return (
      <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUploadMap}
        />

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/35 px-6 py-4 dark:border-white/10">
          <div>
            <h2
              className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              Map Library
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
              Upload world maps, pin key locations, and animate multi-traveler journeys across the years.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPresetMapsOpen(true)}
              className="glass-btn px-3.5 py-2 text-xs font-medium"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Preset Maps
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="glass-btn-primary px-4 py-2 text-xs font-medium"
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Map
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {maps.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-16 text-center">
              <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
                <MapIcon className="h-6 w-6" />
              </span>
              <h3
                className="mt-4 text-xl font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                No maps yet
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
                Upload your own map image or start with our illustrated parchment world map.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setPresetMapsOpen(true)}
                  className="glass-btn px-4 py-2 text-sm font-medium"
                >
                  Browse Preset Maps
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="glass-btn-primary px-5 py-2 text-sm font-medium"
                >
                  <Upload className="h-4 w-4" />
                  Upload Map
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {maps.map((m) => (
                <article
                  key={m.id}
                  onClick={() => onSelectMap(m.id)}
                  className="project-card group cursor-pointer overflow-hidden rounded-2xl border border-white/55 bg-white/62 transition-all hover:-translate-y-0.5 hover:bg-white/80 dark:border-white/14 dark:bg-zinc-900/58 dark:hover:bg-zinc-900/76"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-200/60 dark:bg-zinc-800/60">
                    <img
                      src={m.imageUrl}
                      alt={m.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex items-start justify-between gap-2 p-3.5">
                    <div className="min-w-0 flex-1">
                      <h3
                        className="truncate text-[15px] font-semibold text-zinc-900 dark:text-zinc-50"
                        style={{fontFamily: 'var(--font-display)'}}
                      >
                        {m.name}
                      </h3>
                      <p className="mt-0.5 text-[11.5px] text-zinc-500 tabular-nums dark:text-zinc-400">
                        {m.locations.length} {m.locations.length === 1 ? 'pin' : 'pins'} ·{' '}
                        {m.tokens.length} {m.tokens.length === 1 ? 'token' : 'tokens'} ·{' '}
                        {m.paths.length} {m.paths.length === 1 ? 'path' : 'paths'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMap(m);
                      }}
                      aria-label={`Delete ${m.name}`}
                      className="glass-icon-btn h-7 w-7 opacity-60 hover:!bg-red-500/20 hover:!text-red-600 hover:opacity-100 dark:hover:!text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        {/* Preset Maps Gallery Modal */}
        {presetMapsOpen && (
          <div
            className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            onClick={() => setPresetMapsOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-glass-modal flex max-h-[86vh] w-full max-w-3xl flex-col overflow-hidden rounded-[26px] border border-white/60 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
            >
              <div className="flex items-center justify-between border-b border-zinc-900/10 px-6 py-4 dark:border-white/10">
                <div>
                  <h3
                    className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                    style={{fontFamily: 'var(--font-display)'}}
                  >
                    Preset Maps
                  </h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-300/80">
                    Pick a ready-made atlas chart to start plotting locations and journeys.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPresetMapsOpen(false)}
                  aria-label="Close preset maps"
                  className="glass-icon-btn h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {MAP_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleAddPresetMap(preset)}
                      className="group overflow-hidden rounded-2xl border border-zinc-900/12 bg-white/70 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#007AFF] hover:shadow-lg dark:border-white/14 dark:bg-zinc-800/70"
                    >
                      <div className="aspect-[16/10] w-full overflow-hidden bg-zinc-200 dark:bg-zinc-900">
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-3">
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                          {preset.label}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {preset.subtitle}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // --- Interactive Map Canvas View ---
  return (
    <div className="animate-glass-note relative flex h-full min-h-0 flex-col overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleUploadMap}
      />

      {/* Minimal, Intuitive Toolbar */}
      <div className="shrink-0 border-b border-white/35 px-4 py-2.5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => onSelectMap(null)}
              title="Back to Map Library"
              aria-label="Back to Map Library"
              className="glass-icon-btn h-8 w-8 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            {(() => {
              const parentMap = maps.find((pm) =>
                pm.id !== activeMap.id &&
                pm.locations.some((loc) => loc.linkedSubMapId === activeMap.id)
              );
              if (!parentMap) return null;
              return (
                <button
                  type="button"
                  onClick={() => {
                    onSelectMap(parentMap.id);
                    onNotice(`Returned to "${parentMap.name}".`);
                  }}
                  title={`Up to parent map: ${parentMap.name}`}
                  className="hidden shrink-0 items-center gap-1 rounded-full border border-[#007AFF]/25 bg-[#007AFF]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0058B8] transition hover:bg-[#007AFF]/18 sm:inline-flex dark:border-[#5AC8FA]/30 dark:bg-[#5AC8FA]/14 dark:text-[#7DD3FC]"
                >
                  ← {parentMap.name}
                </button>
              );
            })()}
            <h2
              className="truncate text-sm font-semibold text-zinc-900 sm:text-base dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {activeMap.name}
            </h2>
            <button
              type="button"
              onClick={() => {
                setRenameDraft(activeMap.name);
                setRenameDesc(activeMap.description ?? '');
                setRenameOpen(true);
              }}
              aria-label="Edit map details"
              className="glass-icon-btn h-7 w-7 shrink-0"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-xl bg-zinc-900/[0.06] p-1 sm:flex-wrap sm:overflow-visible dark:bg-white/[0.08]">
            {(
              [
                {id: 'select', label: 'Select', Icon: MousePointer2},
                {id: 'location', label: 'Pin', Icon: MapPin},
                {id: 'event', label: 'Event', Icon: Swords},
                {id: 'token', label: 'Character', Icon: UserPlus},
                {id: 'path', label: 'New Path', Icon: Route},
                {id: 'region', label: 'Region', Icon: Pentagon},
                {id: 'ruler', label: 'Ruler', Icon: Ruler},
              ] as const
            ).map(({id, label, Icon}) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTool(id);
                  setPickingReconnectForPathId(null);
                  if (id === 'event' && timeRange.useYears) {
                    setPendingEventYear(String(Math.round(simValue)));
                  }
                  if (id !== 'select') {
                    setSelectedLocId(null);
                    setSelectedEventId(null);
                    setSelectedRegionId(null);
                    setSelectedTokenId(null);
                    setSelectedPathId(null);
                    setSelectedWaypointIdx(null);
                    setMoveWholePath(false);
                  }
                  if (id !== 'path') {
                    setDraftPoints([]);
                    setDraftBranchMeta(null);
                  }
                  if (id !== 'region') {
                    setDraftRegionPoints([]);
                  }
                  if (id !== 'ruler') {
                    setRulerPoints([]);
                  }
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  tool === id
                    ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
            {(activeMap.regions ?? []).length > 0 && (
              <button
                type="button"
                onClick={() => setShowRegions((v) => !v)}
                title={showRegions ? 'Hide regions' : 'Show regions'}
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                  showRegions
                    ? 'text-[#0058B8] dark:text-[#5AC8FA]'
                    : 'text-zinc-400 line-through'
                }`}
              >
                Areas
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMapLabels((v) => !v)}
              title={showMapLabels ? 'Hide all marker names' : 'Show marker names'}
              className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                showMapLabels
                  ? 'text-[#0058B8] dark:text-[#5AC8FA]'
                  : 'text-zinc-400 line-through'
              }`}
            >
              <Tag className="h-3 w-3" />
              <span className="hidden sm:inline">Names</span>
            </button>
          </div>

          <div className="hidden items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 md:flex dark:bg-white/[0.08]">
            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              title="Undo (Ctrl/Cmd+Z)"
              aria-label="Undo map edit"
              className="glass-icon-btn h-6 w-6 disabled:opacity-35"
            >
              <Undo2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={!canRedo}
              title="Redo (Ctrl/Cmd+Shift+Z)"
              aria-label="Redo map edit"
              className="glass-icon-btn h-6 w-6 disabled:opacity-35"
            >
              <Redo2 className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
              aria-label="Zoom out"
              className="glass-icon-btn h-6 w-6"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="w-10 text-center text-[11px] font-medium tabular-nums">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.15).toFixed(2))))}
              aria-label="Zoom in"
              className="glass-icon-btn h-6 w-6"
            >
              <Plus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({x: 0, y: 0});
              }}
              aria-label="Reset zoom"
              className="glass-icon-btn h-6 w-6"
            >
              <Crosshair className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.onload = () => {
                  const w = Math.min(2400, img.naturalWidth || 1600);
                  const h = Math.round(w * ((img.naturalHeight || 1000) / (img.naturalWidth || 1600)));
                  const canvas = document.createElement('canvas');
                  canvas.width = w;
                  canvas.height = h;
                  const ctx = canvas.getContext('2d');
                  if (!ctx) return;
                  ctx.drawImage(img, 0, 0, w, h);

                  // Polygon regions
                  if (showRegions) {
                    for (const reg of activeMap.regions ?? []) {
                      if (reg.points.length < 3) continue;
                      ctx.save();
                      ctx.beginPath();
                      reg.points.forEach((pt, i) => {
                        const px = (pt.x / 100) * w;
                        const py = (pt.y / 100) * h;
                        if (i === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                      });
                      ctx.closePath();
                      ctx.globalAlpha = reg.opacity ?? 0.24;
                      ctx.fillStyle = reg.color;
                      ctx.fill();
                      ctx.globalAlpha = 0.85;
                      ctx.strokeStyle = reg.color;
                      ctx.lineWidth = Math.max(2, w * 0.0022);
                      ctx.setLineDash([8, 6]);
                      ctx.stroke();
                      ctx.setLineDash([]);
                      if (showMapLabels && reg.showLabel !== false) {
                        const cx =
                          reg.points.reduce((acc, p) => acc + (p.x / 100) * w, 0) / reg.points.length;
                        const cy =
                          reg.points.reduce((acc, p) => acc + (p.y / 100) * h, 0) / reg.points.length;
                        ctx.font = `700 ${Math.max(14, Math.round(w * 0.013))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
                        ctx.textAlign = 'center';
                        ctx.textBaseline = 'middle';
                        ctx.lineWidth = 4;
                        ctx.strokeStyle = 'rgba(15,23,42,0.75)';
                        ctx.strokeText(reg.name.toUpperCase(), cx, cy);
                        ctx.fillStyle = '#ffffff';
                        ctx.fillText(reg.name.toUpperCase(), cx, cy);
                      }
                      ctx.restore();
                    }
                  }

                  // Journey paths
                  for (const path of activeMap.paths) {
                    if (path.points.length < 2) continue;
                    ctx.save();
                    ctx.strokeStyle = path.color;
                    ctx.lineWidth = Math.max(3, w * 0.003);
                    ctx.lineCap = 'round';
                    ctx.lineJoin = 'round';
                    ctx.beginPath();
                    path.points.forEach((pt, i) => {
                      const px = (pt.x / 100) * w;
                      const py = (pt.y / 100) * h;
                      if (i === 0) ctx.moveTo(px, py);
                      else ctx.lineTo(px, py);
                    });
                    ctx.stroke();
                    ctx.restore();
                  }

                  // Location pins
                  for (const loc of activeMap.locations) {
                    const px = (loc.x / 100) * w;
                    const py = (loc.y / 100) * h;
                    const r = Math.max(7, w * 0.006);
                    ctx.save();
                    ctx.fillStyle = loc.color;
                    ctx.strokeStyle = '#ffffff';
                    ctx.lineWidth = Math.max(2, r * 0.3);
                    ctx.beginPath();
                    ctx.arc(px, py, r, 0, Math.PI * 2);
                    ctx.fill();
                    ctx.stroke();

                    if (showMapLabels && loc.showLabel !== false) {
                      ctx.font = `600 ${Math.max(13, Math.round(w * 0.011))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
                      const tw = ctx.measureText(loc.name).width;
                      const lh = Math.max(20, Math.round(w * 0.017));
                      ctx.fillStyle = 'rgba(15,23,42,0.78)';
                      ctx.beginPath();
                      ctx.roundRect(px - tw / 2 - 7, py + r + 4, tw + 14, lh, 8);
                      ctx.fill();
                      ctx.fillStyle = '#ffffff';
                      ctx.textAlign = 'center';
                      ctx.textBaseline = 'middle';
                      ctx.fillText(loc.name, px, py + r + 4 + lh / 2);
                    }
                    ctx.restore();
                  }

                  try {
                    canvas.toBlob((blob) => {
                      if (!blob) {
                        onNotice('Could not export map PNG.', 'error');
                        return;
                      }
                      const slug =
                        activeMap.name
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-|-$/g, '') || 'map';
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${slug}.png`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      URL.revokeObjectURL(url);
                      onNotice(`Exported ${slug}.png.`);
                    }, 'image/png');
                  } catch {
                    onNotice('External map image blocked PNG export. Try uploading the image directly.', 'error');
                  }
                };
                img.onerror = () => onNotice('Could not load map image for PNG export.', 'error');
                img.src = activeMap.imageUrl;
              }}
              title="Export map as PNG"
              aria-label="Export map as PNG"
              className="glass-icon-btn h-6 w-6"
            >
              <Download className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* Minimal Context Strip */}
        {tool === 'location' && (() => {
          const placeEntries = worldEntries.filter((w) => w.kind === 'place');
          const otherEntries = worldEntries.filter((w) => w.kind !== 'place');
          const activeWorldId =
            pendingLocWorldId || placeEntries[0]?.id || otherEntries[0]?.id || '';
          return (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <div className="flex items-center gap-0.5 rounded-lg bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPendingLocMode('new')}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    pendingLocMode === 'new'
                      ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  New Pin
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingLocMode('world');
                    if (!pendingLocWorldId && (placeEntries[0] || otherEntries[0])) {
                      setPendingLocWorldId((placeEntries[0] ?? otherEntries[0]).id);
                    }
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    pendingLocMode === 'world'
                      ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  From World DB{worldEntries.length > 0 ? ` (${worldEntries.length})` : ''}
                </button>
              </div>

              {pendingLocMode === 'new' ? (
                <>
                  <span>Tap map to drop:</span>
                  <select
                    value={pendingLocKind}
                    onChange={(e) => setPendingLocKind(e.target.value)}
                    className="glass-input cursor-pointer px-2 py-1 text-xs outline-none"
                  >
                    {LOCATION_KINDS.map((k) => (
                      <option key={k} value={k} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        {k}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setPendingLocColor(swatch)}
                        aria-label={`Pin color ${swatch}`}
                        className={`h-5 w-5 rounded-full ${pendingLocColor === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                        style={{backgroundColor: swatch}}
                      />
                    ))}
                  </div>
                </>
              ) : worldEntries.length > 0 ? (
                <>
                  <span>Tap map to place:</span>
                  <select
                    value={activeWorldId}
                    onChange={(e) => setPendingLocWorldId(e.target.value)}
                    className="glass-input max-w-[260px] cursor-pointer px-2.5 py-1 text-xs outline-none"
                  >
                    {placeEntries.length > 0 && (
                      <optgroup label="Places">
                        {placeEntries.map((w) => (
                          <option key={w.id} value={w.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                            {w.name}{w.subtype ? ` · ${w.subtype}` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherEntries.length > 0 && (
                      <optgroup label="Other World Entries">
                        {otherEntries.map((w) => (
                          <option key={w.id} value={w.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                            {w.name} ({w.kind})
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">
                  Add a place in World DB first to insert it here.
                </span>
              )}
            </div>
          );
        })()}

        {tool === 'event' && (() => {
          const totalTlEvents = allTimelineEvents.length;
          const allTlEvents = allTimelineEvents;
          const activeSourceKey = pendingEventSourceKey || allTlEvents[0]?.key || '';
          return (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <div className="flex items-center gap-0.5 rounded-lg bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setPendingEventMode('new')}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    pendingEventMode === 'new'
                      ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  New Event
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingEventMode('timeline');
                    if (allTlEvents[0] && !pendingEventSourceKey) {
                      const first = allTlEvents[0];
                      setPendingEventSourceKey(first.key);
                      const calYr = first.te.calendarDate?.worldYear;
                      const parsed = calYr ?? parseYearFromDateLabel(first.te.dateLabel);
                      if (parsed !== null) setPendingEventYear(String(parsed));
                    }
                  }}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                    pendingEventMode === 'timeline'
                      ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                      : 'text-zinc-600 dark:text-zinc-300'
                  }`}
                >
                  From Timeline{totalTlEvents > 0 ? ` (${totalTlEvents})` : ''}
                </button>
              </div>

              {pendingEventMode === 'new' ? (
                <>
                  <span>Tap map:</span>
                  <select
                    value={pendingEventKind}
                    onChange={(e) => {
                      const next = e.target.value;
                      setPendingEventKind(next);
                      const meta = EVENT_KINDS.find((k) => k.label === next);
                      if (meta) setPendingEventColor(meta.color);
                    }}
                    className="glass-input cursor-pointer px-2 py-1 text-xs outline-none"
                  >
                    {EVENT_KINDS.map((k) => (
                      <option key={k.label} value={k.label} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        {k.emoji} {k.label}
                      </option>
                    ))}
                  </select>
                  {activeCalendar ? (
                    <CalendarDatePicker
                      calendars={calendars}
                      value={pendingEventCalendarDate}
                      compact
                      label={`Date (${formatWorldTimeWithCalendar(activeCalendar, Number(pendingEventYear) || Math.round(simValue), false)})`}
                      onChange={(ref) => {
                        setPendingEventCalendarDate(ref);
                        if (ref) setPendingEventYear(String(ref.worldYear));
                      }}
                    />
                  ) : (
                    <label className="flex items-center gap-1">
                      <span className="text-[11px] text-zinc-500">Year</span>
                      <input
                        type="number"
                        value={pendingEventYear}
                        onChange={(e) => setPendingEventYear(e.target.value)}
                        className="glass-input w-20 px-2 py-1 text-xs tabular-nums outline-none"
                      />
                    </label>
                  )}
                  <div className="flex items-center gap-1">
                    {COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch}
                        type="button"
                        onClick={() => setPendingEventColor(swatch)}
                        aria-label={`Event color ${swatch}`}
                        className={`h-5 w-5 rounded-full ${pendingEventColor === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                        style={{backgroundColor: swatch}}
                      />
                    ))}
                  </div>
                </>
              ) : totalTlEvents > 0 ? (
                <>
                  <span>Tap map to place:</span>
                  <select
                    value={activeSourceKey}
                    onChange={(e) => {
                      const key = e.target.value;
                      setPendingEventSourceKey(key);
                      const found = allTlEvents.find((x) => x.key === key);
                      const parsed =
                        found?.te.calendarDate?.worldYear ??
                        parseYearFromDateLabel(found?.te.dateLabel);
                      if (parsed !== null) setPendingEventYear(String(parsed));
                    }}
                    className="glass-input max-w-[260px] cursor-pointer px-2.5 py-1 text-xs outline-none"
                  >
                    {timelines
                      .filter((tl) => tl.events.length > 0)
                      .map((tl) => (
                        <optgroup key={tl.id} label={tl.name}>
                          {tl.events.map((te) => (
                            <option key={`${tl.id}:${te.id}`} value={`${tl.id}:${te.id}`} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                              {te.title}{te.dateLabel ? ` · ${te.dateLabel}` : ''}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                  </select>
                  <label className="flex items-center gap-1">
                    <span className="text-[11px] text-zinc-500">Year</span>
                    <input
                      type="number"
                      value={pendingEventYear}
                      onChange={(e) => setPendingEventYear(e.target.value)}
                      className="glass-input w-20 px-2 py-1 text-xs tabular-nums outline-none"
                    />
                  </label>
                </>
              ) : (
                <span className="text-amber-600 dark:text-amber-400">
                  Add an event in the Timeline tab first to place it here.
                </span>
              )}
            </div>
          );
        })()}

        {tool === 'token' && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
            <span>Tap map to place:</span>
            {characters.length > 0 ? (
              <select
                value={pendingTokenCharId}
                onChange={(e) => setPendingTokenCharId(e.target.value)}
                className="glass-input cursor-pointer px-2.5 py-1 text-xs outline-none"
              >
                {characters.map((c) => (
                  <option key={c.id} value={c.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    {c.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">Create a character first.</span>
            )}
          </div>
        )}

        {tool === 'region' && (
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#007AFF]/25 bg-white/85 px-3.5 py-2 text-xs shadow-sm backdrop-blur-md dark:border-[#5AC8FA]/25 dark:bg-zinc-900/85">
            <span className="font-medium text-zinc-700 dark:text-zinc-200">
              <Pentagon className="mr-1.5 inline h-3.5 w-3.5 text-[#007AFF]" />
              Click map corners to draw a region ({draftRegionPoints.length} point
              {draftRegionPoints.length === 1 ? '' : 's'})
            </span>
            <div className="flex items-center gap-1.5">
              {draftRegionPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDraftRegionPoints((p) => p.slice(0, -1))}
                  className="glass-btn px-2 py-1 text-[11px]"
                >
                  <Undo2 className="h-3 w-3" />
                  Undo
                </button>
              )}
              <button
                type="button"
                onClick={handleFinishRegion}
                disabled={draftRegionPoints.length < 3}
                className="btn-glass-primary px-2.5 py-1 text-[11px] font-semibold disabled:opacity-40"
              >
                <Check className="h-3 w-3" />
                Finish Region
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraftRegionPoints([]);
                  setTool('select');
                }}
                className="glass-btn px-2 py-1 text-[11px]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
        {tool === 'ruler' && (() => {
          const scaleW = activeMap.scaleWidth ?? 1000;
          const unit = activeMap.scaleUnit ?? 'mi';
          let totalDist = 0;
          for (let i = 1; i < rulerPoints.length; i++) {
            const dx = ((rulerPoints[i].x - rulerPoints[i - 1].x) / 100) * scaleW;
            const dy = ((rulerPoints[i].y - rulerPoints[i - 1].y) / 100) * (scaleW / Math.max(0.25, mapAspect));
            totalDist += Math.hypot(dx, dy);
          }
          const pace = TRAVEL_PACES.find((p) => p.id === travelPaceId) ?? TRAVEL_PACES[1];
          const distInMiles = unit === 'km' ? totalDist * 0.621371 : totalDist;
          const days = distInMiles / pace.miPerDay;
          const etaLabel = formatTravelEta(days);
          const walkEta = formatTravelEta(distInMiles / 20);
          const horseEta = formatTravelEta(distInMiles / 40);
          const shipEta = formatTravelEta(distInMiles / 120);
          return (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-700 dark:text-zinc-200">
              <span className="font-medium">Measure:</span>
              <label className="flex items-center gap-1">
                <span className="text-[11px] text-zinc-500">Map width</span>
                <input
                  type="number"
                  min={1}
                  value={scaleW}
                  onChange={(e) => {
                    const v = Math.max(1, Number(e.target.value) || 100);
                    updateMap((m) => ({...m, scaleWidth: v}));
                  }}
                  className="glass-input w-20 px-2 py-0.5 text-xs tabular-nums outline-none"
                />
              </label>
              <select
                value={unit}
                onChange={(e) => updateMap((m) => ({...m, scaleUnit: e.target.value as 'mi' | 'km'}))}
                className="glass-input cursor-pointer px-2 py-0.5 text-xs outline-none"
              >
                <option value="mi" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">mi</option>
                <option value="km" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">km</option>
              </select>
              <select
                value={travelPaceId}
                onChange={(e) => setTravelPaceId(e.target.value)}
                className="glass-input cursor-pointer px-2 py-0.5 text-xs outline-none"
              >
                {TRAVEL_PACES.map((p) => (
                  <option key={p.id} value={p.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    {p.label}
                  </option>
                ))}
              </select>
              {activeMap.locations.length >= 2 && (
                <select
                  value=""
                  aria-label="Add pin to ruler"
                  onChange={(e) => {
                    const loc = activeMap.locations.find((l) => l.id === e.target.value);
                    if (loc) setRulerPoints((prev) => [...prev, {x: loc.x, y: loc.y}]);
                  }}
                  className="glass-input cursor-pointer px-2 py-0.5 text-xs outline-none"
                >
                  <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    + Snap to pin...
                  </option>
                  {activeMap.locations.map((loc) => (
                    <option key={loc.id} value={loc.id} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                      {loc.name}
                    </option>
                  ))}
                </select>
              )}
              {rulerPoints.length >= 2 && (
                <span className="inline-flex flex-wrap items-center gap-1.5 rounded-full bg-[#007AFF]/12 px-2.5 py-0.5 font-semibold tabular-nums text-[#0058B8] dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]">
                  <span>
                    {Math.round(totalDist).toLocaleString()} {unit} · ~{etaLabel}
                  </span>
                  <span className="hidden text-[10.5px] font-normal opacity-80 sm:inline">
                    (Walk {walkEta} · Horse {horseEta} · Ship {shipEta})
                  </span>
                </span>
              )}
              {rulerPoints.length > 0 && (
                <button
                  type="button"
                  onClick={() => setRulerPoints([])}
                  className="glass-btn px-2 py-0.5 text-[11px]"
                >
                  Clear
                </button>
              )}
            </div>
          );
        })()}

        {tool === 'path' && (
          <div className="mt-2 space-y-2 text-xs text-zinc-600 dark:text-zinc-300">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                {draftBranchMeta
                  ? `Branch from ${draftBranchMeta.parentName} (${draftPoints.length} pts) · click a stop on any path to reconnect`
                  : `Tap stops on the map (${draftPoints.length} placed)`}
              </span>
              <div className="flex items-center gap-1.5">
                {draftPoints.length > (draftBranchMeta ? 1 : 0) && (
                  <button
                    type="button"
                    onClick={() => setDraftPoints((prev) => prev.slice(0, -1))}
                    className="glass-btn px-2.5 py-1 text-xs"
                  >
                    <Undo2 className="h-3 w-3" />
                    Undo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleFinishPath()}
                  disabled={draftPoints.length < 2}
                  className="glass-btn-primary px-3 py-1 text-xs font-medium disabled:opacity-45"
                >
                  <Check className="h-3 w-3" />
                  Save Path
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftPoints([]);
                    setDraftBranchMeta(null);
                    setTool('select');
                  }}
                  className="glass-btn px-2.5 py-1 text-xs"
                >
                  Cancel
                </button>
              </div>
            </div>

            {draftBranchMeta && draftBranchMeta.parentTravelerIds.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  Who splits off:
                </span>
                {draftBranchMeta.parentTravelerIds.map((cid) => {
                  const c = characterMap.get(cid);
                  if (!c) return null;
                  const active = draftBranchMeta.travelerIds.includes(cid);
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() =>
                        setDraftBranchMeta((prev) => {
                          if (!prev) return prev;
                          const next = prev.travelerIds.includes(cid)
                            ? prev.travelerIds.filter((x) => x !== cid)
                            : [...prev.travelerIds, cid];
                          return {...prev, travelerIds: next};
                        })
                      }
                      className={`inline-flex items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] transition-colors ${
                        active
                          ? 'border-[#007AFF] bg-[#007AFF]/14 font-medium text-[#0058B8] dark:border-[#5AC8FA] dark:text-white'
                          : 'border-zinc-900/12 bg-white/60 text-zinc-600 dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-300'
                      }`}
                    >
                      <CharacterAvatar
                        name={c.name}
                        avatarUrl={c.avatarUrl}
                        avatarFrame={c.avatarFrame}
                        accentColor={c.accentColor}
                        className="h-4.5 w-4.5 rounded-full"
                        textClassName="text-[7.5px]"
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {pickingReconnectForPathId && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#0058B8] dark:text-[#5AC8FA]">
            <span className="font-medium">
              Click a glowing stop on another path to reconnect the end of this branch.
            </span>
            <button
              type="button"
              onClick={() => setPickingReconnectForPathId(null)}
              className="glass-btn px-2.5 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      {/* Map Viewport */}
      <div
        onPointerDown={startStagePan}
        onWheel={(e) => {
          e.preventDefault();
          const factor = e.deltaY < 0 ? 1.1 : 0.91;
          setZoom((prev) => Math.max(0.5, Math.min(3, Number((prev * factor).toFixed(2)))));
        }}
        className={`relative flex min-h-0 flex-1 items-center justify-center overflow-hidden bg-zinc-900/[0.06] dark:bg-black/30 ${
          tool === 'select' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
        style={{touchAction: 'none'}}
      >
        <div
          ref={mapLayerRef}
          onClick={handleMapClick}
          className="relative inline-block max-h-full max-w-full select-none shadow-[0_24px_60px_-20px_rgba(0,0,0,0.45)]"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
          }}
        >
          <img
            src={activeMap.imageUrl}
            alt={activeMap.name}
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                setMapAspect(el.naturalWidth / el.naturalHeight);
              }
            }}
            className="block max-h-[calc(100vh-205px)] max-w-full rounded-xl object-contain"
          />

          {/* SVG Paths, Regions & Ruler Overlay */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {showRegions &&
              (activeMap.regions ?? []).map((reg) => {
                if (reg.points.length < 3) return null;
                const isSel = selectedRegionId === reg.id;
                const canSelect = tool === 'select' && !pickingReconnectForPathId;
                const ptsAttr = reg.points.map((p) => `${p.x},${p.y}`).join(' ');
                return (
                  <g
                    key={reg.id}
                    data-map-interactive={canSelect ? '' : undefined}
                    className={canSelect ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}
                  >
                    <polygon
                      points={ptsAttr}
                      fill={reg.color}
                      fillOpacity={reg.opacity ?? 0.24}
                      stroke={reg.color}
                      strokeWidth={isSel ? 0.85 : 0.45}
                      strokeDasharray={isSel ? undefined : '1.4 0.9'}
                      onClick={(e) => {
                        if (!canSelect) return;
                        e.stopPropagation();
                        setSelectedRegionId(reg.id);
                        setSelectedLocId(null);
                        setSelectedTokenId(null);
                        setSelectedPathId(null);
                      }}
                    />
                  </g>
                );
              })}
            {draftRegionPoints.length > 0 && (
              <g>
                {draftRegionPoints.length >= 2 && (
                  <polygon
                    points={draftRegionPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="#007AFF"
                    fillOpacity={0.18}
                    stroke="#007AFF"
                    strokeWidth={0.55}
                    strokeDasharray="1.4 1"
                  />
                )}
                {draftRegionPoints.map((pt, idx) => (
                  <circle
                    key={`regdraft-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === 0 ? 1.05 : 0.75}
                    fill={idx === 0 ? '#ffffff' : '#007AFF'}
                    stroke="#007AFF"
                    strokeWidth={0.35}
                  />
                ))}
              </g>
            )}
            {rulerPoints.length > 0 && (
              <g>
                {rulerPoints.length >= 2 && (
                  <polyline
                    points={rulerPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                    fill="none"
                    stroke="#007AFF"
                    strokeWidth={0.7}
                    strokeDasharray="1.8 1.2"
                    strokeLinecap="round"
                  />
                )}
                {rulerPoints.map((pt, idx) => (
                  <circle
                    key={`rp-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={0.9}
                    fill="#007AFF"
                    stroke="#ffffff"
                    strokeWidth={0.35}
                  />
                ))}
              </g>
            )}
            {activeMap.paths.map((path) => {
              if (path.points.length < 2) return null;
              const pointsAttr = path.points.map((p) => `${p.x},${p.y}`).join(' ');
              const isSel = selectedPathId === path.id;
              const canSelect = tool === 'select' && !pickingReconnectForPathId;
              return (
                <g
                  key={path.id}
                  className={canSelect ? 'pointer-events-auto cursor-pointer' : 'pointer-events-none'}
                  data-map-interactive={canSelect ? '' : undefined}
                >
                  <polyline
                    points={pointsAttr}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    onPointerDown={(e) => {
                      if (!canSelect || !moveWholePath || !isSel) return;
                      e.stopPropagation();
                      const pt = clientToPercent(e.clientX, e.clientY);
                      if (!pt) return;
                      dragRef.current = {
                        kind: 'wholePath',
                        pathId: path.id,
                        startPt: pt,
                        origPoints: path.points.map((wp) => ({...wp})),
                      };
                      document.body.style.userSelect = 'none';
                      document.body.style.cursor = 'grabbing';
                    }}
                    onClick={(e) => {
                      if (!canSelect) return;
                      e.stopPropagation();
                      if (suppressMapClickRef.current) return;
                      setSelectedPathId(path.id);
                      setSelectedWaypointIdx(null);
                      setSelectedLocId(null);
                      setSelectedRegionId(null);
                      setSelectedTokenId(null);
                    }}
                  />
                  {isSel && (
                    <polyline
                      points={pointsAttr}
                      fill="none"
                      stroke={path.color}
                      strokeWidth={2}
                      strokeOpacity={0.32}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <polyline
                    points={pointsAttr}
                    fill="none"
                    stroke={path.color}
                    strokeWidth={isSel ? 0.9 : 0.65}
                    strokeDasharray={path.dashed ? '2.2 1.6' : undefined}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              );
            })}

            {draftPoints.length >= 2 && (
              <polyline
                points={draftPoints.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={draftBranchMeta?.color ?? '#007AFF'}
                strokeWidth={0.8}
                strokeDasharray="2 1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </svg>

          {/* Connected Split / Rejoin Junction Rings */}
          {activeMap.paths.map((path) =>
            path.points.map((wp, idx) => {
              const info = junctionMap.get(`${path.id}:${idx}`);
              if (!info) return null;
              return (
                <span
                  key={`junc-${path.id}-${idx}`}
                  title={
                    info.splits > 0 && info.rejoins > 0
                      ? 'Split & Rejoin junction'
                      : info.splits > 0
                        ? `Branch split junction (${info.splits})`
                        : `Branch rejoin junction (${info.rejoins})`
                  }
                  className="pointer-events-none absolute z-10 flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-white/85 shadow-[0_2px_8px_rgba(0,0,0,0.45)]"
                  style={{left: `${wp.x}%`, top: `${wp.y}%`}}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{backgroundColor: path.color}}
                  />
                </span>
              );
            })
          )}

          {/* Clickable snap targets while drawing a branch or picking a reconnect stop */}
          {(pickingReconnectForPathId || (tool === 'path' && Boolean(draftBranchMeta) && draftPoints.length >= 1)) &&
            activeMap.paths.map((path) => {
              if (pickingReconnectForPathId && path.id === pickingReconnectForPathId) return null;
              return path.points.map((wp, idx) => {
                // Prevent reconnecting right back to the exact same start split point
                if (
                  draftBranchMeta &&
                  path.id === draftBranchMeta.parentPathId &&
                  idx === draftBranchMeta.parentPointIndex
                ) {
                  return null;
                }
                return (
                  <button
                    key={`snap-${path.id}-${idx}`}
                    type="button"
                    data-map-interactive
                    title={
                      pickingReconnectForPathId
                        ? `Reconnect to ${path.name} · Stop #${idx + 1}`
                        : `Snap & reconnect to ${path.name} · Stop #${idx + 1}`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      if (pickingReconnectForPathId) {
                        handleAttachRejoin(pickingReconnectForPathId, path.id, idx);
                      } else {
                        handleFinishPath({pathId: path.id, pointIndex: idx});
                      }
                    }}
                    style={{left: `${wp.x}%`, top: `${wp.y}%`}}
                    className="absolute z-30 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-2 border-white bg-[#007AFF]/85 shadow-[0_0_0_4px_rgba(0,122,255,0.32)] transition hover:scale-125"
                  >
                    <Link2 className="h-3 w-3 text-white" />
                  </button>
                );
              });
            })}

          {/* Draft path dots */}
          {draftPoints.map((pt, i) => (
            <span
              key={i}
              className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow"
              style={{
                left: `${pt.x}%`,
                top: `${pt.y}%`,
                backgroundColor: draftBranchMeta?.color ?? '#007AFF',
              }}
            />
          ))}

          {/* Editable Waypoint Handles & Midpoint Inserts for Selected Path */}
          {selectedPath && tool === 'select' && (
            <>
              {/* Midpoint '+' dots to insert bends */}
              {!moveWholePath &&
                selectedPath.points.slice(0, -1).map((pt, idx) => {
                  const next = selectedPath.points[idx + 1];
                  return (
                    <button
                      key={`mid-${idx}`}
                      type="button"
                      data-map-interactive
                      title="Insert waypoint here"
                      aria-label="Insert waypoint"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleInsertMidpoint(selectedPath.id, idx);
                      }}
                      style={{
                        left: `${(pt.x + next.x) / 2}%`,
                        top: `${(pt.y + next.y) / 2}%`,
                      }}
                      className="absolute z-10 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-zinc-900/65 text-white opacity-70 shadow transition hover:scale-125 hover:bg-[#007AFF] hover:opacity-100"
                    >
                      <Plus className="h-2.5 w-2.5" />
                    </button>
                  );
                })}

              {/* Draggable Waypoint Nodes */}
              {selectedPath.points.map((pt, idx) => {
                const isWpSel = selectedWaypointIdx === idx;
                const hasYear = typeof pt.year === 'number';
                return (
                  <button
                    key={`wp-${idx}`}
                    type="button"
                    data-map-interactive
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      const startPt = clientToPercent(e.clientX, e.clientY);
                      if (moveWholePath || e.shiftKey) {
                        if (startPt) {
                          dragRef.current = {
                            kind: 'wholePath',
                            pathId: selectedPath.id,
                            startPt,
                            origPoints: selectedPath.points.map((w) => ({...w})),
                          };
                        }
                      } else {
                        dragRef.current = {
                          kind: 'waypoint',
                          pathId: selectedPath.id,
                          pointIndex: idx,
                        };
                      }
                      setSelectedWaypointIdx(idx);
                      document.body.style.userSelect = 'none';
                      document.body.style.cursor = 'grabbing';
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedWaypointIdx(idx);
                    }}
                    style={{
                      left: `${pt.x}%`,
                      top: `${pt.y}%`,
                      touchAction: 'none',
                      backgroundColor: isWpSel ? selectedPath.color : '#ffffff',
                      borderColor: selectedPath.color,
                    }}
                    title={moveWholePath ? 'Drag to move entire path' : 'Drag to reshape · Tap to edit year or split branch'}
                    className={`group absolute z-20 flex h-4.5 w-4.5 -translate-x-1/2 -translate-y-1/2 cursor-grab items-center justify-center rounded-full border-[2.5px] shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform active:cursor-grabbing ${
                      isWpSel ? 'scale-125 ring-2 ring-white/80' : 'hover:scale-115'
                    }`}
                  >
                    {showMapLabels && pt.showLabel !== false && (hasYear || pt.label) && (
                      <span className="pointer-events-none absolute -top-6 whitespace-nowrap rounded-md bg-zinc-950/88 px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow">
                        {pt.label ? `${pt.label}` : ''}
                        {pt.label && hasYear ? ' · ' : ''}
                        {hasYear
                          ? activeCalendar
                            ? formatWorldTimeWithCalendar(
                                activeCalendar,
                                getPointTime(pt)!,
                                timeRange.showSubYear || (pt.yearOffset ?? 0) > 0
                              )
                            : formatWorldYear(
                                getPointTime(pt)!,
                                activeMap.eraBeforeLabel,
                                activeMap.eraAfterLabel,
                                timeRange.showSubYear || (pt.yearOffset ?? 0) > 0,
                                {
                                  mode: activeMap.subYearFormat ?? 'percent',
                                  divisions: activeMap.subYearDivisions,
                                  labels: activeMap.subYearLabels,
                                }
                              )
                          : ''}
                      </span>
                    )}
                  </button>
                );
              })}
            </>
          )}

          {/* Editable Vertex Handles & Midpoint Inserts for Selected Region */}
          {showRegions && selectedRegion && tool === 'select' && !pickingReconnectForPathId && (
            <>
              {selectedRegion.points.map((pt, idx) => {
                const next = selectedRegion.points[(idx + 1) % selectedRegion.points.length];
                return (
                  <button
                    key={`reg-mid-${idx}`}
                    type="button"
                    data-map-interactive
                    title="Insert corner here"
                    aria-label="Insert region corner"
                    onClick={(e) => {
                      e.stopPropagation();
                      const mid = {
                        x: Number(((pt.x + next.x) / 2).toFixed(2)),
                        y: Number(((pt.y + next.y) / 2).toFixed(2)),
                      };
                      updateMap((m) => ({
                        ...m,
                        regions: (m.regions ?? []).map((r) => {
                          if (r.id !== selectedRegion.id) return r;
                          const nextPts = [...r.points];
                          nextPts.splice(idx + 1, 0, mid);
                          return {...r, points: nextPts};
                        }),
                      }));
                    }}
                    style={{
                      left: `${(pt.x + next.x) / 2}%`,
                      top: `${(pt.y + next.y) / 2}%`,
                    }}
                    className="absolute z-10 flex h-4 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/90 bg-zinc-900/65 text-white opacity-70 shadow transition hover:scale-125 hover:bg-[#007AFF] hover:opacity-100"
                  >
                    <Plus className="h-2.5 w-2.5" />
                  </button>
                );
              })}
              {selectedRegion.points.map((pt, idx) => (
                <button
                  key={`reg-vtx-${idx}`}
                  type="button"
                  data-map-interactive
                  title="Drag to reshape corner · Double-click to remove"
                  aria-label={`Region corner ${idx + 1}`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    dragRef.current = {
                      kind: 'regionVertex',
                      regionId: selectedRegion.id,
                      pointIndex: idx,
                    };
                    document.body.style.userSelect = 'none';
                    document.body.style.cursor = 'grabbing';
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (selectedRegion.points.length <= 3) {
                      onNotice('A region needs at least 3 corners.', 'error');
                      return;
                    }
                    updateMap((m) => ({
                      ...m,
                      regions: (m.regions ?? []).map((r) =>
                        r.id === selectedRegion.id
                          ? {...r, points: r.points.filter((_, i) => i !== idx)}
                          : r
                      ),
                    }));
                  }}
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    left: `${pt.x}%`,
                    top: `${pt.y}%`,
                    touchAction: 'none',
                    borderColor: selectedRegion.color,
                  }}
                  className="absolute z-20 h-4 w-4 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-[2.5px] bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform hover:scale-125 active:cursor-grabbing"
                />
              ))}
            </>
          )}

          {/* Region Centroid Labels */}
          {showRegions &&
            showMapLabels &&
            (activeMap.regions ?? []).map((reg) => {
              if (reg.points.length < 3 || reg.showLabel === false) return null;
              const cx = reg.points.reduce((acc, p) => acc + p.x, 0) / reg.points.length;
              const cy = reg.points.reduce((acc, p) => acc + p.y, 0) / reg.points.length;
              const canSelect = tool === 'select' && !pickingReconnectForPathId;
              return (
                <button
                  key={`reglbl-${reg.id}`}
                  type="button"
                  data-map-interactive={canSelect ? '' : undefined}
                  onClick={(e) => {
                    if (!canSelect) return;
                    e.stopPropagation();
                    setSelectedRegionId(reg.id);
                    setSelectedLocId(null);
                    setSelectedTokenId(null);
                    setSelectedPathId(null);
                  }}
                  style={{left: `${cx}%`, top: `${cy}%`}}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-zinc-950/72 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white/95 shadow transition ${
                    canSelect ? 'pointer-events-auto hover:bg-zinc-950/90' : 'pointer-events-none opacity-80'
                  }`}
                >
                  {reg.name}
                </button>
              );
            })}

          {/* Key Location Pins */}
          {activeMap.locations.map((loc) => {
            const isSel = selectedLocId === loc.id;
            const PinGlyph = getPinIconComponent(loc.icon);
            const hasCustomIcon = Boolean(loc.icon && loc.icon !== 'pin');
            const canSelect = tool === 'select' && !pickingReconnectForPathId;
            return (
              <button
                key={loc.id}
                type="button"
                data-map-interactive={canSelect ? '' : undefined}
                onPointerDown={(e) => {
                  if (!canSelect) return;
                  e.stopPropagation();
                  e.preventDefault();
                  dragRef.current = {kind: 'location', id: loc.id};
                  setSelectedLocId(loc.id);
                  setSelectedEventId(null);
                  setSelectedRegionId(null);
                  setSelectedTokenId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                onMouseEnter={() => setHoveredPin({kind: 'location', id: loc.id})}
                onMouseLeave={() =>
                  setHoveredPin((prev) =>
                    prev?.kind === 'location' && prev.id === loc.id ? null : prev
                  )
                }
                onClick={(e) => {
                  if (!canSelect) return;
                  e.stopPropagation();
                  setSelectedLocId(loc.id);
                  setSelectedEventId(null);
                  setSelectedRegionId(null);
                  setSelectedTokenId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                onDoubleClick={(e) => {
                  if (!loc.linkedSubMapId) return;
                  const sub = maps.find((m) => m.id === loc.linkedSubMapId);
                  if (!sub) return;
                  e.stopPropagation();
                  setSelectedLocId(null);
                  onSelectMap(sub.id);
                  onNotice(`Opened sub-map "${sub.name}".`);
                }}
                title={`${loc.name}${loc.kind ? ` (${loc.kind})` : ''}${
                  loc.linkedSubMapId && maps.some((m) => m.id === loc.linkedSubMapId)
                    ? ' · Double-click to open sub-map'
                    : ''
                }`}
                style={{left: `${loc.x}%`, top: `${loc.y}%`, touchAction: 'none'}}
                className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${
                  canSelect ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none opacity-90'
                }`}
              >
                {loc.linkedSubMapId && maps.some((m) => m.id === loc.linkedSubMapId) && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-1.5 -top-1.5 z-10 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white bg-[#007AFF] text-[8px] font-bold text-white shadow-sm dark:bg-[#5AC8FA] dark:text-zinc-950"
                  >
                    ↗
                  </span>
                )}
                {loc.customImageUrl ? (
                  <img
                    src={loc.customImageUrl}
                    alt={loc.name}
                    style={getImageFrameStyle(loc.customImageFrame)}
                    className={`h-7 w-7 rounded-full border-2 border-white object-cover shadow-[0_2px_10px_rgba(0,0,0,0.5)] transition-transform ${
                      isSel ? 'scale-125 ring-2 ring-white/80' : 'group-hover:scale-110'
                    }`}
                  />
                ) : loc.customEmoji ? (
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-sm leading-none shadow-[0_2px_10px_rgba(0,0,0,0.48)] transition-transform ${
                      isSel ? 'scale-125 ring-2 ring-white/80' : 'group-hover:scale-110'
                    }`}
                    style={{backgroundColor: loc.color}}
                  >
                    {loc.customEmoji}
                  </span>
                ) : hasCustomIcon ? (
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white text-white shadow-[0_2px_10px_rgba(0,0,0,0.48)] transition-transform ${
                      isSel ? 'scale-125 ring-2 ring-white/80' : 'group-hover:scale-110'
                    }`}
                    style={{backgroundColor: loc.color}}
                  >
                    <PinGlyph className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <span
                    className={`h-4 w-4 rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform ${
                      isSel ? 'scale-125 ring-2 ring-white/80' : 'group-hover:scale-115'
                    }`}
                    style={{backgroundColor: loc.color}}
                  />
                )}
                {showMapLabels && loc.showLabel !== false && (
                  <span className="mt-1 whitespace-nowrap rounded-md bg-zinc-950/85 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                    {loc.name}
                  </span>
                )}
              </button>
            );
          })}

          {/* Timed Map Events (Battles, Treaties, Disasters, etc.) */}
          {(activeMap.events ?? []).map((ev) => {
            const evTime = ev.year + (ev.yearOffset ?? 0);
            const atTimelineStart = !simPlaying && simValue <= timeRange.min + 1e-6;
            const isSpotlight = spotlightEventId === ev.id;
            const isNearScrub =
              !atTimelineStart && Math.abs(evTime - simValue) <= Math.max(0.01, (timeRange.max - timeRange.min) * 0.012);
            const isFuture = !atTimelineStart && evTime > simValue + 1e-6;
            if (isFuture && selectedEventId !== ev.id) return null;

            const isSel = selectedEventId === ev.id;
            const showCard = isSpotlight || (isNearScrub && !simPlaying);
            const EvGlyph = getPinIconComponent(ev.icon ?? 'swords');
            const canSelect = tool === 'select' && !pickingReconnectForPathId;
            const yearLabel = ev.calendarDate
              ? formatCalendarDate(calendars, ev.calendarDate, {shortMonth: true})
              : activeCalendar
                ? formatWorldTimeWithCalendar(
                    activeCalendar,
                    evTime,
                    timeRange.showSubYear || (ev.yearOffset ?? 0) > 0
                  )
                : formatWorldYear(
                    evTime,
                    activeMap.eraBeforeLabel,
                    activeMap.eraAfterLabel,
                    timeRange.showSubYear || (ev.yearOffset ?? 0) > 0,
                    {
                      mode: activeMap.subYearFormat ?? 'percent',
                      divisions: activeMap.subYearDivisions,
                      labels: activeMap.subYearLabels,
                    }
                  );

            return (
              <div
                key={ev.id}
                style={{left: `${ev.x}%`, top: `${ev.y}%`}}
                className={`absolute -translate-x-1/2 -translate-y-1/2 transition-opacity duration-300 ${
                  isSpotlight || showCard ? 'z-40' : isSel ? 'z-30' : 'z-20'
                } ${showCard ? 'animate-map-event-pop' : ''}`}
              >
                {showCard && (
                  <span
                    className="animate-map-event-ring pointer-events-none absolute inset-0 rounded-full"
                    style={{border: `2.5px solid ${ev.color}`}}
                  />
                )}
                <button
                  type="button"
                  data-map-interactive={canSelect ? '' : undefined}
                  onPointerDown={(e) => {
                    if (!canSelect) return;
                    e.stopPropagation();
                    e.preventDefault();
                    dragRef.current = {kind: 'event', id: ev.id};
                    setSelectedEventId(ev.id);
                    setSelectedLocId(null);
                    setSelectedRegionId(null);
                    setSelectedTokenId(null);
                    setSelectedPathId(null);
                    setSelectedWaypointIdx(null);
                  }}
                  onMouseEnter={() => setHoveredPin({kind: 'event', id: ev.id})}
                  onMouseLeave={() =>
                    setHoveredPin((prev) =>
                      prev?.kind === 'event' && prev.id === ev.id ? null : prev
                    )
                  }
                  onClick={(e) => {
                    if (!canSelect) return;
                    e.stopPropagation();
                    setSelectedEventId(ev.id);
                    setSelectedLocId(null);
                    setSelectedRegionId(null);
                    setSelectedTokenId(null);
                    setSelectedPathId(null);
                    setSelectedWaypointIdx(null);
                  }}
                  title={`${ev.title} (${yearLabel})`}
                  style={{touchAction: 'none'}}
                  className={`group relative flex flex-col items-center ${
                    canSelect ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
                  } ${!atTimelineStart && !showCard && !isSel ? 'opacity-75 hover:opacity-100' : 'opacity-100'}`}
                >
                  {ev.customImageUrl ? (
                    <img
                      src={ev.customImageUrl}
                      alt={ev.title}
                      style={getImageFrameStyle(ev.customImageFrame)}
                      className={`rounded-lg border-2 border-white object-cover shadow-[0_3px_14px_rgba(0,0,0,0.5)] transition-transform ${
                        showCard ? 'h-9 w-9 scale-110' : isSel ? 'h-8 w-8 scale-115 ring-2 ring-white/85' : 'h-7 w-7 group-hover:scale-110'
                      }`}
                    />
                  ) : ev.customEmoji ? (
                    <span
                      className={`flex items-center justify-center rounded-lg border-2 border-white leading-none shadow-[0_3px_14px_rgba(0,0,0,0.48)] transition-transform ${
                        showCard ? 'h-9 w-9 text-lg scale-110' : isSel ? 'h-8 w-8 text-base scale-115 ring-2 ring-white/85' : 'h-7 w-7 text-sm group-hover:scale-110'
                      }`}
                      style={{backgroundColor: ev.color}}
                    >
                      {ev.customEmoji}
                    </span>
                  ) : (
                    <span
                      className={`flex items-center justify-center rounded-lg border-2 border-white text-white shadow-[0_3px_14px_rgba(0,0,0,0.48)] transition-transform ${
                        showCard ? 'h-9 w-9 scale-110' : isSel ? 'h-8 w-8 scale-115 ring-2 ring-white/85' : 'h-7 w-7 group-hover:scale-110'
                      }`}
                      style={{backgroundColor: ev.color}}
                    >
                      <EvGlyph className={showCard ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
                    </span>
                  )}
                  {!showCard && showMapLabels && ev.showLabel !== false && (
                    <span className="mt-1 whitespace-nowrap rounded-md bg-zinc-950/86 px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow">
                      {ev.title} · {yearLabel}
                    </span>
                  )}
                </button>

                {showCard && (
                  <div
                    className="animate-map-event-card pointer-events-none absolute bottom-full left-1/2 mb-3 w-52 rounded-2xl border border-white/70 bg-white/95 p-2.5 text-left shadow-[0_18px_40px_-10px_rgba(0,0,0,0.5)] backdrop-blur-md dark:border-white/18 dark:bg-zinc-900/95"
                  >
                    <div className="mb-1 flex items-center justify-between gap-1.5">
                      <span
                        className="rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white"
                        style={{backgroundColor: ev.color}}
                      >
                        {ev.kind || 'Event'}
                      </span>
                      <span className="text-[10px] font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
                        {yearLabel}
                      </span>
                    </div>
                    <p className="text-xs font-bold leading-snug text-zinc-900 dark:text-zinc-50">
                      {ev.title}
                    </p>
                    {ev.notes && (
                      <p className="mt-1 line-clamp-3 text-[10.5px] leading-snug text-zinc-600 dark:text-zinc-300">
                        {ev.notes}
                      </p>
                    )}
                    {isSpotlight && holdingForEvent && (
                      <div className="mt-1.5 flex items-center gap-1 text-[9.5px] font-medium text-[#0058B8] dark:text-[#5AC8FA]">
                        <Timer className="h-2.5 w-2.5" />
                        <span>Paused briefly to highlight…</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {/* Static Character Tokens */}
          {activeMap.tokens.map((tk) => {
            const char = characterMap.get(tk.characterId);
            if (!char) return null;
            const isSel = selectedTokenId === tk.id;
            const canSelect = tool === 'select' && !pickingReconnectForPathId;
            return (
              <button
                key={tk.id}
                type="button"
                data-map-interactive={canSelect ? '' : undefined}
                onPointerDown={(e) => {
                  if (!canSelect) return;
                  e.stopPropagation();
                  e.preventDefault();
                  dragRef.current = {kind: 'token', id: tk.id};
                  setSelectedTokenId(tk.id);
                  setSelectedRegionId(null);
                  setSelectedLocId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                onClick={(e) => {
                  if (!canSelect) return;
                  e.stopPropagation();
                  setSelectedTokenId(tk.id);
                  setSelectedRegionId(null);
                  setSelectedLocId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                title={char.name}
                style={{left: `${tk.x}%`, top: `${tk.y}%`, touchAction: 'none'}}
                className={`absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${
                  canSelect ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none opacity-85'
                }`}
              >
                <span
                  className={`rounded-full border-2 border-white shadow-[0_4px_14px_rgba(0,0,0,0.5)] transition-transform ${
                    isSel ? 'scale-115 ring-2 ring-[#007AFF]' : 'hover:scale-110'
                  }`}
                >
                  <CharacterAvatar
                    name={char.name}
                    avatarUrl={char.avatarUrl}
                    avatarFrame={char.avatarFrame}
                    accentColor={char.accentColor}
                    className="h-8 w-8 rounded-full"
                    textClassName="text-[10px]"
                  />
                </span>
                {showMapLabels && tk.showLabel !== false && (
                  <span className="mt-1 whitespace-nowrap rounded-md bg-zinc-950/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow">
                    {char.name}
                  </span>
                )}
              </button>
            );
          })}

          {/* Simultaneous Animated Multi-Traveler Markers */}
          {activeMarkers.map(({path, sample, travelers}) => (
            <div
              key={`sim-${path.id}`}
              className="pointer-events-none absolute z-30 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{left: `${sample.x}%`, top: `${sample.y}%`}}
            >
              {travelers.length > 0 ? (
                <div className="flex -space-x-2">
                  {travelers.slice(0, 4).map((c) => (
                    <div
                      key={c.id}
                      className="rounded-full border-2 border-white shadow-[0_0_12px_rgba(255,255,255,0.75)]"
                    >
                      <CharacterAvatar
                        name={c.name}
                        avatarUrl={c.avatarUrl}
                        avatarFrame={c.avatarFrame}
                        accentColor={c.accentColor}
                        className="h-6.5 w-6.5 rounded-full"
                        textClassName="text-[8.5px]"
                      />
                    </div>
                  ))}
                  {travelers.length > 4 && (
                    <span className="flex h-6.5 w-6.5 items-center justify-center rounded-full border-2 border-white bg-zinc-900 text-[9px] font-bold text-white shadow">
                      +{travelers.length - 4}
                    </span>
                  )}
                </div>
              ) : (
                <span
                  className="block h-4.5 w-4.5 rounded-full border-2 border-white shadow-[0_0_16px_rgba(255,255,255,0.95)]"
                  style={{backgroundColor: path.color}}
                />
              )}
              {sample.active && showMapLabels && path.showLabel !== false && (
                <span className="mt-0.5 whitespace-nowrap rounded bg-zinc-950/84 px-1 py-0.5 text-[9px] font-medium text-white shadow">
                  {path.name}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Floating Bottom Scrubber Bar for ALL Journeys & Events Across the Years */}
        {(activeMap.paths.length > 0 || (activeMap.events ?? []).length > 0) && (
          <div
            data-map-interactive
            className="absolute bottom-3 left-1/2 z-30 flex w-[min(96%,760px)] -translate-x-1/2 flex-col gap-2"
          >
            {/* Compact Calendar & Era Settings Popover */}
            {eraPopoverOpen && (
              <div className="ml-auto w-80 rounded-2xl border border-white/60 bg-white/95 p-3 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/95">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    <CalendarDays className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
                    {activeCalendar ? 'Calendar & Eras' : 'Era Labels'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEraPopoverOpen(false)}
                    className="glass-icon-btn h-6 w-6"
                    aria-label="Close era settings"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {calendars.length > 0 && (
                  <label className="mb-2.5 block text-[10.5px] text-zinc-500">
                    Linked Custom Calendar
                    <select
                      value={activeMap.calendarId ?? ''}
                      onChange={(e) =>
                        updateMap((m) => ({
                          ...m,
                          calendarId: e.target.value || undefined,
                        }))
                      }
                      className="glass-input mt-0.5 w-full px-2 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                    >
                      <option value="" className="bg-white dark:bg-zinc-900">
                        Use book default calendar
                      </option>
                      {calendars.map((c) => (
                        <option key={c.id} value={c.id} className="bg-white dark:bg-zinc-900">
                          {c.name} ({c.eras.length} {c.eras.length === 1 ? 'era' : 'eras'})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {activeCalendar && activeCalendarEras.length > 0 && (
                  <div className="mb-2.5 space-y-1.5 rounded-xl border border-zinc-900/10 bg-zinc-900/[0.03] p-2 dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                      <span>Eras (click to jump)</span>
                      <span>{activeCalendarEras.length} total</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {activeCalendarEras.map((era) => {
                        const target =
                          era.endYear !== undefined && era.startYear < timeRange.min
                            ? Math.min(era.endYear, Math.max(era.startYear, timeRange.min))
                            : Math.max(era.startYear, Math.min(timeRange.max, era.endYear ?? era.startYear));
                        const inRange =
                          timeRange.useYears &&
                          era.startYear <= timeRange.max &&
                          (era.endYear === undefined || era.endYear >= timeRange.min);
                        return (
                          <button
                            key={era.id}
                            type="button"
                            disabled={!inRange}
                            onClick={() => {
                              setSimPlaying(false);
                              setSimValue(target);
                              simValueRef.current = target;
                            }}
                            title={`${era.name}: ${formatEraRangeLabel(era)} · ${era.months.length} months/yr`}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10.5px] font-medium text-white transition ${
                              inRange ? 'hover:opacity-90' : 'opacity-45 cursor-not-allowed'
                            }`}
                            style={{backgroundColor: era.color}}
                          >
                            <span>{era.abbrev || era.name}</span>
                            <span className="text-[9.5px] opacity-85">{era.months.length}m</span>
                          </button>
                        );
                      })}
                    </div>
                    {activeCalendar.currentDate && (() => {
                      const pT =
                        activeCalendar.currentDate.worldYear +
                        getYearOffsetFromDate(calendars, activeCalendar.currentDate);
                      const inRange = timeRange.useYears && pT >= timeRange.min && pT <= timeRange.max;
                      return (
                        <button
                          type="button"
                          disabled={!inRange}
                          onClick={() => {
                            setSimPlaying(false);
                            setSimValue(pT);
                            simValueRef.current = pT;
                          }}
                          className="glass-btn mt-1 w-full py-1 text-[10.5px] font-medium disabled:opacity-45"
                        >
                          Jump to Story Present ({formatCalendarDate(calendars, activeCalendar.currentDate)})
                        </button>
                      );
                    })()}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[10.5px] text-zinc-500">
                    Before 0 (negative)
                    <input
                      type="text"
                      value={activeMap.eraBeforeLabel ?? ''}
                      onChange={(e) =>
                        updateMap((m) => ({...m, eraBeforeLabel: e.target.value}))
                      }
                      placeholder="e.g. BR"
                      className="glass-input mt-0.5 w-full px-2.5 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                  <label className="text-[10.5px] text-zinc-500">
                    After 0 (positive)
                    <input
                      type="text"
                      value={activeMap.eraAfterLabel ?? ''}
                      onChange={(e) =>
                        updateMap((m) => ({...m, eraAfterLabel: e.target.value}))
                      }
                      placeholder="e.g. AR"
                      className="glass-input mt-0.5 w-full px-2.5 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                    />
                  </label>
                </div>
                <div className="mt-2.5 space-y-2">
                  <span className="block text-[10.5px] text-zinc-500">
                    Year slider style
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
                    {(
                      [
                        {id: 'percent', label: 'Percent'},
                        {id: 'custom', label: 'Custom'},
                        {id: 'months', label: 'Jan–Dec'},
                      ] as const
                    ).map((opt) => {
                      const active = (activeMap.subYearFormat ?? 'percent') === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateMap((m) => ({...m, subYearFormat: opt.id}))}
                          className={`rounded-lg py-1 text-[10.5px] font-medium transition-colors ${
                            active
                              ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                              : 'text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {(activeMap.subYearFormat ?? 'percent') === 'custom' && (
                    <div className="space-y-1.5 pt-0.5">
                      <label className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-500">
                        <span>Parts / months per year</span>
                        <input
                          type="number"
                          min={2}
                          max={36}
                          value={activeMap.subYearDivisions ?? 4}
                          onChange={(e) => {
                            const val = Math.max(2, Math.min(36, Math.round(Number(e.target.value) || 4)));
                            updateMap((m) => ({...m, subYearDivisions: val}));
                          }}
                          className="glass-input w-14 px-2 py-0.5 text-center text-xs tabular-nums text-zinc-900 outline-none dark:text-zinc-100"
                        />
                      </label>
                      <label className="block text-[10.5px] text-zinc-500">
                        Custom names (optional, comma-separated)
                        <input
                          type="text"
                          value={(activeMap.subYearLabels ?? []).join(', ')}
                          onChange={(e) => {
                            const labels = e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean)
                              .slice(0, 36);
                            updateMap((m) => ({
                              ...m,
                              subYearLabels: labels.length > 0 ? labels : undefined,
                              ...(labels.length >= 2 ? {subYearDivisions: labels.length} : {}),
                            }));
                          }}
                          placeholder="e.g. Frost, Bloom, Ember, Ash"
                          className="glass-input mt-0.5 w-full px-2.5 py-1 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                        />
                      </label>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Quick path selector pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto px-1">
              {activeMap.paths.map((p) => {
                const isSel = selectedPathId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPathId(isSel ? null : p.id);
                      setSelectedWaypointIdx(null);
                      setSelectedLocId(null);
                      setSelectedTokenId(null);
                    }}
                    className={`flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium shadow-sm backdrop-blur-xl transition-all ${
                      isSel
                        ? 'border-[#007AFF] bg-white text-[#0058B8] dark:border-[#5AC8FA] dark:bg-zinc-900 dark:text-[#5AC8FA]'
                        : 'border-white/55 bg-white/80 text-zinc-800 hover:bg-white dark:border-white/15 dark:bg-zinc-900/78 dark:text-zinc-200'
                    }`}
                  >
                    <span className="h-2 w-2 rounded-full" style={{backgroundColor: p.color}} />
                    {p.name}
                    {p.parentPathId && (
                      <GitFork className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Unified Playback Bar */}
            <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white/92 px-3 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.38)] backdrop-blur-md dark:border-white/15 dark:bg-zinc-900/92">
              <button
                type="button"
                onClick={() => {
                  if (simValue >= timeRange.max - 1e-6) {
                    visitedEventIdsRef.current.clear();
                    setSpotlightEventId(null);
                    setSimValue(timeRange.min);
                    simValueRef.current = timeRange.min;
                  }
                  if (simPlaying) {
                    eventHoldUntilRef.current = 0;
                    setHoldingForEvent(false);
                  }
                  setSimPlaying((p) => !p);
                }}
                aria-label={simPlaying ? 'Pause journeys' : 'Play journeys'}
                className="glass-btn-primary h-7 w-7 shrink-0 p-0"
              >
                {simPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSimPlaying(false);
                  setSpotlightEventId(null);
                  setHoldingForEvent(false);
                  eventHoldUntilRef.current = 0;
                  visitedEventIdsRef.current.clear();
                  setSimValue(timeRange.min);
                  simValueRef.current = timeRange.min;
                }}
                aria-label="Reset journeys"
                className="glass-icon-btn h-6 w-6 shrink-0"
              >
                <Square className="h-2.5 w-2.5" />
              </button>

              {(() => {
                const liveInfo =
                  timeRange.useYears && activeCalendar
                    ? getDateFromWorldTime(activeCalendar, simValue)
                    : null;
                return (
                  <div className="flex shrink-0 items-center gap-1.5">
                    {liveInfo && (
                      <span
                        className="hidden items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white sm:inline-flex"
                        style={{backgroundColor: liveInfo.era.color}}
                        title={`${liveInfo.era.name} · ${liveInfo.era.months.length} months/yr`}
                      >
                        {liveInfo.era.abbrev || liveInfo.era.name}
                      </span>
                    )}
                    <span className="min-w-[88px] whitespace-nowrap text-center text-[11.5px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {!timeRange.useYears
                        ? `${Math.round(simValue)}%`
                        : activeCalendar
                          ? formatWorldTimeWithCalendar(activeCalendar, simValue, timeRange.showSubYear)
                          : formatWorldYear(
                              simValue,
                              activeMap.eraBeforeLabel,
                              activeMap.eraAfterLabel,
                              timeRange.showSubYear,
                              {
                                mode: activeMap.subYearFormat ?? 'percent',
                                divisions: activeMap.subYearDivisions,
                                labels: activeMap.subYearLabels,
                              }
                            )}
                    </span>
                    {liveInfo?.season && (
                      <span
                        className="hidden items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-medium md:inline-flex"
                        style={{
                          backgroundColor: `${liveInfo.season.color}22`,
                          color: liveInfo.season.color,
                        }}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{backgroundColor: liveInfo.season.color}}
                        />
                        {liveInfo.season.name}
                      </span>
                    )}
                  </div>
                );
              })()}

              <div className="relative flex min-w-0 flex-1 items-center">
                {/* Multi-era color track when map crosses multiple eras */}
                {activeCalendar &&
                  timeRange.useYears &&
                  timeRange.max > timeRange.min &&
                  activeCalendarEras.length > 1 && (
                    <div className="pointer-events-none absolute inset-x-0 -bottom-1.5 flex h-1 overflow-hidden rounded-full opacity-80">
                      {activeCalendarEras.map((era) => {
                        const segStart = Math.max(timeRange.min, era.startYear);
                        const segEnd = Math.min(
                          timeRange.max,
                          era.endYear !== undefined ? era.endYear + 1 : timeRange.max
                        );
                        if (segEnd <= segStart) return null;
                        const left = ((segStart - timeRange.min) / (timeRange.max - timeRange.min)) * 100;
                        const width = ((segEnd - segStart) / (timeRange.max - timeRange.min)) * 100;
                        return (
                          <span
                            key={`era-band-${era.id}`}
                            style={{
                              position: 'absolute',
                              left: `${left}%`,
                              width: `${width}%`,
                              height: '100%',
                              backgroundColor: era.color,
                            }}
                          />
                        );
                      })}
                    </div>
                  )}

                <input
                  type="range"
                  min={timeRange.min}
                  max={timeRange.max}
                  step={
                    timeRange.useYears
                      ? Math.max(0.0001, (timeRange.max - timeRange.min) / 400)
                      : 0.5
                  }
                  value={simValue}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setSimPlaying(false);
                    eventHoldUntilRef.current = 0;
                    setHoldingForEvent(false);
                    visitedEventIdsRef.current = new Set(
                      (activeMap.events ?? [])
                        .filter((ev) => ev.year + (ev.yearOffset ?? 0) < nextVal - 1e-6)
                        .map((ev) => ev.id)
                    );
                    setSimValue(nextVal);
                    simValueRef.current = nextVal;
                  }}
                  aria-label="Journey timeline scrubber"
                  className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-900/15 accent-[#007AFF] dark:bg-white/18 dark:accent-[#5AC8FA]"
                />

                {/* Story Present marker on scrubber */}
                {activeCalendar?.currentDate && timeRange.useYears && timeRange.max > timeRange.min && (() => {
                  const pT =
                    activeCalendar.currentDate.worldYear +
                    getYearOffsetFromDate(calendars, activeCalendar.currentDate);
                  if (pT < timeRange.min || pT > timeRange.max) return null;
                  const pct = ((pT - timeRange.min) / (timeRange.max - timeRange.min)) * 100;
                  return (
                    <button
                      type="button"
                      title={`Story Present: ${formatCalendarDate(calendars, activeCalendar.currentDate)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSimPlaying(false);
                        setSimValue(pT);
                        simValueRef.current = pT;
                      }}
                      style={{left: `${pct}%`}}
                      className="pointer-events-auto absolute top-1/2 h-3 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500 ring-1 ring-white transition hover:scale-y-125"
                      aria-label="Jump to Story Present"
                    />
                  );
                })()}

                {(activeMap.events ?? []).length > 0 && timeRange.max > timeRange.min && (
                  <div className="pointer-events-none absolute inset-x-1.5 top-1/2 -translate-y-1/2">
                    {(activeMap.events ?? []).map((ev) => {
                      const evT = ev.year + (ev.yearOffset ?? 0);
                      const pct = Math.max(
                        0,
                        Math.min(100, ((evT - timeRange.min) / (timeRange.max - timeRange.min)) * 100)
                      );
                      const evDateStr = ev.calendarDate
                        ? formatCalendarDate(calendars, ev.calendarDate, {shortMonth: true})
                        : activeCalendar
                          ? formatWorldTimeWithCalendar(activeCalendar, evT, timeRange.showSubYear)
                          : formatWorldYear(evT, activeMap.eraBeforeLabel, activeMap.eraAfterLabel, timeRange.showSubYear);
                      return (
                        <button
                          key={`tick-${ev.id}`}
                          type="button"
                          title={`${ev.title} (${evDateStr})`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSimPlaying(false);
                            eventHoldUntilRef.current = 0;
                            setHoldingForEvent(false);
                            setSimValue(evT);
                            simValueRef.current = evT;
                            setSpotlightEventId(ev.id);
                            setSelectedEventId(ev.id);
                          }}
                          style={{left: `${pct}%`, backgroundColor: ev.color}}
                          className="pointer-events-auto absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border border-white shadow transition hover:scale-125"
                        />
                      );
                    })}
                  </div>
                )}
              </div>

              {(activeMap.events ?? []).length > 0 && (
                <button
                  type="button"
                  onClick={() => setPauseOnEvents((p) => !p)}
                  title={pauseOnEvents ? 'Pause briefly at each event (on)' : 'Glide past events without pausing (off)'}
                  aria-label="Toggle pause on events"
                  aria-pressed={pauseOnEvents}
                  className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold transition ${
                    pauseOnEvents
                      ? 'bg-[#007AFF]/14 text-[#0058B8] ring-1 ring-[#007AFF]/35 dark:bg-[#5AC8FA]/18 dark:text-[#5AC8FA]'
                      : 'text-zinc-500 hover:bg-zinc-900/[0.06] dark:text-zinc-400 dark:hover:bg-white/[0.08]'
                  }`}
                >
                  <Timer className="h-3 w-3" />
                  <span className="hidden sm:inline">Pause</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setSimSpeed((prev) => {
                    const i = SPEED_OPTIONS.indexOf(prev);
                    return SPEED_OPTIONS[(i + 1) % SPEED_OPTIONS.length];
                  })
                }
                title="Playback speed"
                className="glass-btn px-2 py-0.5 text-[10.5px] font-semibold tabular-nums"
              >
                {simSpeed}x
              </button>
              <button
                type="button"
                onClick={() => setEraPopoverOpen((o) => !o)}
                title={activeCalendar ? `Calendar: ${activeCalendar.name}` : 'Customize era labels'}
                aria-label="Calendar and era settings"
                className={`glass-icon-btn h-6 w-6 shrink-0 ${
                  activeCalendar ? 'text-[#007AFF] dark:text-[#5AC8FA]' : ''
                }`}
              >
                {activeCalendar ? (
                  <CalendarDays className="h-3.5 w-3.5" />
                ) : (
                  <Settings2 className="h-3 w-3" />
                )}
              </button>
            </div>
          </div>
        )}

        {/* Live Floating Inline Lore & Chapter Preview on Hover */}
        {(() => {
          if (!hoveredPin || !activeMap) return null;
          if (hoveredPin.kind === 'location') {
            const loc = activeMap.locations.find((l) => l.id === hoveredPin.id);
            if (!loc || selectedLocId === loc.id) return null;
            const linkedEntry = loc.linkedWorldEntryId
              ? worldEntries.find((w) => w.id === loc.linkedWorldEntryId)
              : undefined;
            const chapters = findChaptersForMapPin(loc.name, loc.linkedNoteIds, linkedEntry, notes);
            if (!linkedEntry && chapters.length === 0 && !loc.notes?.trim()) return null;
            return (
              <div
                data-map-interactive
                className="pointer-events-none absolute left-3 top-3 z-40"
              >
                <FloatingMapPinPreviewCard
                  title={loc.name}
                  subtitle={loc.kind || 'Location'}
                  color={loc.color}
                  notes={loc.notes}
                  linkedEntry={linkedEntry}
                  chapters={chapters}
                />
              </div>
            );
          }
          const ev = (activeMap.events ?? []).find((item) => item.id === hoveredPin.id);
          if (!ev || selectedEventId === ev.id) return null;
          const linkedEntry = ev.linkedWorldEntryId
            ? worldEntries.find((w) => w.id === ev.linkedWorldEntryId)
            : undefined;
          const chapters = findChaptersForMapPin(ev.title, ev.linkedNoteIds, linkedEntry, notes);
          if (!linkedEntry && chapters.length === 0 && !ev.notes?.trim()) return null;
          return (
            <div
              data-map-interactive
              className="pointer-events-none absolute left-3 top-3 z-40"
            >
              <FloatingMapPinPreviewCard
                title={ev.title}
                subtitle={ev.kind || `Year ${ev.year}`}
                color={ev.color}
                notes={ev.notes}
                linkedEntry={linkedEntry}
                chapters={chapters}
              />
            </div>
          );
        })()}

        {/* Selected Location Inspector */}
        {selectedLoc && (
          <div
            data-map-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 max-h-[calc(100%-24px)] w-68 overflow-y-auto rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Location
              </span>
              <button type="button" onClick={() => setSelectedLocId(null)} className="glass-icon-btn h-6 w-6" aria-label="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={selectedLoc.name}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    locations: m.locations.map((l) => (l.id === selectedLoc.id ? {...l, name: e.target.value} : l)),
                  }))
                }
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium outline-none"
              />
              <select
                value={selectedLoc.kind ?? 'City'}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    locations: m.locations.map((l) => (l.id === selectedLoc.id ? {...l, kind: e.target.value} : l)),
                  }))
                }
                className="glass-input w-full cursor-pointer px-2.5 py-1.5 text-xs outline-none"
              >
                {LOCATION_KINDS.map((k) => (
                  <option key={k} value={k} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                    {k}
                  </option>
                ))}
              </select>
              <MapSymbolPicker
                icon={selectedLoc.icon}
                customEmoji={selectedLoc.customEmoji}
                customImageUrl={selectedLoc.customImageUrl}
                customImageFrame={selectedLoc.customImageFrame}
                onNotice={onNotice}
                onChange={(patch) =>
                  updateMap((m) => ({
                    ...m,
                    locations: m.locations.map((l) =>
                      l.id === selectedLoc.id ? {...l, ...patch} : l
                    ),
                  }))
                }
              />
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() =>
                      updateMap((m) => ({
                        ...m,
                        locations: m.locations.map((l) => (l.id === selectedLoc.id ? {...l, color: swatch} : l)),
                      }))
                    }
                    className={`h-5 w-5 rounded-full ${selectedLoc.color === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                    style={{backgroundColor: swatch}}
                    aria-label={`Color ${swatch}`}
                  />
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedLoc.showLabel !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      locations: m.locations.map((l) =>
                        l.id === selectedLoc.id ? {...l, showLabel: e.target.checked} : l
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Show name on map
              </label>
              <textarea
                rows={2}
                value={selectedLoc.notes ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    locations: m.locations.map((l) => (l.id === selectedLoc.id ? {...l, notes: e.target.value} : l)),
                  }))
                }
                placeholder="Notes..."
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs outline-none"
              />
              {worldEntries.length > 0 && (
                <div className="space-y-1">
                  <label className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    Linked World DB Entry
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedLoc.linkedWorldEntryId ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || undefined;
                        updateMap((m) => ({
                          ...m,
                          locations: m.locations.map((l) =>
                            l.id === selectedLoc.id ? {...l, linkedWorldEntryId: val} : l
                          ),
                        }));
                      }}
                      className="glass-input min-w-0 flex-1 px-2 py-1 text-[11px] outline-none"
                    >
                      <option value="">None</option>
                      {sortedWorldEntries.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.kind})
                        </option>
                      ))}
                    </select>
                    {selectedLoc.linkedWorldEntryId && onOpenWorldEntry && (
                      <button
                        type="button"
                        onClick={() => onOpenWorldEntry(selectedLoc.linkedWorldEntryId!)}
                        title="Open in World DB"
                        aria-label="Open linked World DB entry"
                        className="glass-icon-btn h-7 w-7 shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {(() => {
                    const entry = selectedLoc.linkedWorldEntryId
                      ? worldEntries.find((w) => w.id === selectedLoc.linkedWorldEntryId)
                      : undefined;
                    if (!entry) return null;
                    return (
                      <div className="pt-1">
                        <InlineLorePreviewCard entry={entry} onOpen={onOpenWorldEntry} />
                      </div>
                    );
                  })()}
                </div>
              )}
              {/* Linked & Auto-Detected Chapters */}
              {notes.length > 0 && (() => {
                const linkedEntry = selectedLoc.linkedWorldEntryId
                  ? worldEntries.find((w) => w.id === selectedLoc.linkedWorldEntryId)
                  : undefined;
                const chapterMatches = findChaptersForMapPin(
                  selectedLoc.name,
                  selectedLoc.linkedNoteIds,
                  linkedEntry,
                  notes
                );
                const manualIds = new Set(selectedLoc.linkedNoteIds ?? []);
                return (
                  <div className="space-y-1.5 border-t border-zinc-900/10 pt-2 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                        Linked & Mentioned Chapters
                      </label>
                      {chapterMatches.length > 0 && (
                        <span className="text-[10px] tabular-nums text-zinc-400">
                          {chapterMatches.length}
                        </span>
                      )}
                    </div>
                    <select
                      value=""
                      onChange={(e) => {
                        const nid = e.target.value;
                        if (!nid || manualIds.has(nid)) return;
                        updateMap((m) => ({
                          ...m,
                          locations: m.locations.map((l) =>
                            l.id === selectedLoc.id
                              ? {...l, linkedNoteIds: [...(l.linkedNoteIds ?? []), nid]}
                              : l
                          ),
                        }));
                      }}
                      className="glass-input w-full px-2 py-1 text-[11px] outline-none"
                    >
                      <option value="">+ Link a chapter…</option>
                      {notes
                        .filter((n) => !manualIds.has(n.node.id))
                        .map((n) => (
                          <option key={n.node.id} value={n.node.id}>
                            {n.node.name}
                          </option>
                        ))}
                    </select>
                    {chapterMatches.length > 0 && (
                      <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
                        {chapterMatches.map((m) => (
                          <div
                            key={m.note.node.id}
                            className="rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] p-2 dark:border-white/10 dark:bg-white/[0.04]"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenNote?.(m.note.node.id)}
                                disabled={!onOpenNote}
                                className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold text-[#0058B8] hover:underline disabled:text-zinc-800 dark:text-[#5AC8FA]"
                              >
                                {m.note.node.name}
                              </button>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className="text-[9.5px] tabular-nums text-zinc-500">
                                  {m.isManual
                                    ? m.mentions > 0
                                      ? `Linked · ${m.mentions}×`
                                      : 'Linked'
                                    : `${m.mentions}×`}
                                </span>
                                {m.isManual && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateMap((mp) => ({
                                        ...mp,
                                        locations: mp.locations.map((l) =>
                                          l.id === selectedLoc.id
                                            ? {
                                                ...l,
                                                linkedNoteIds: (l.linkedNoteIds ?? []).filter(
                                                  (id) => id !== m.note.node.id
                                                ),
                                              }
                                            : l
                                        ),
                                      }))
                                    }
                                    aria-label="Unlink chapter"
                                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-900/10 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            {m.snippet && (
                              <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                                {m.snippet}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              {/* Nested Sub-Map Link (City Map / Building / Floor Plan) */}
              {maps.length > 1 && (
                <div className="space-y-1">
                  <label className="block text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                    Linked Sub-Map (City / Floor Plan)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedLoc.linkedSubMapId ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || undefined;
                        updateMap((m) => ({
                          ...m,
                          locations: m.locations.map((l) =>
                            l.id === selectedLoc.id ? {...l, linkedSubMapId: val} : l
                          ),
                        }));
                      }}
                      className="glass-input min-w-0 flex-1 px-2 py-1 text-[11px] outline-none"
                    >
                      <option value="" className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                        None
                      </option>
                      {maps
                        .filter((m) => m.id !== activeMap.id)
                        .map((m) => (
                          <option
                            key={m.id}
                            value={m.id}
                            className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {m.name}
                          </option>
                        ))}
                    </select>
                    {selectedLoc.linkedSubMapId && maps.some((m) => m.id === selectedLoc.linkedSubMapId) && (
                      <button
                        type="button"
                        onClick={() => {
                          const sub = maps.find((m) => m.id === selectedLoc.linkedSubMapId);
                          if (!sub) return;
                          setSelectedLocId(null);
                          onSelectMap(sub.id);
                          onNotice(`Opened sub-map "${sub.name}".`);
                        }}
                        title="Open sub-map"
                        className="glass-btn-primary shrink-0 px-2 py-1 text-[11px] font-medium"
                      >
                        Open
                      </button>
                    )}
                  </div>
                  {selectedLoc.linkedSubMapId && (
                    <p className="text-[10px] text-zinc-400">
                      Tip: double-click this pin on the map to zoom into it.
                    </p>
                  )}
                </div>
              )}
              <div className="flex gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    onAddEventToTimeline({
                      title: selectedLoc.name,
                      summary: `${selectedLoc.kind ? selectedLoc.kind + ' · ' : ''}From map "${activeMap.name}"${selectedLoc.notes ? ' — ' + selectedLoc.notes : ''}`,
                      color: selectedLoc.color,
                      characterIds: [],
                    })
                  }
                  className="glass-btn flex-1 py-1.5 text-xs font-medium"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  To Timeline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMap((m) => ({...m, locations: m.locations.filter((l) => l.id !== selectedLoc.id)}));
                    setSelectedLocId(null);
                  }}
                  aria-label="Delete location"
                  className="glass-btn h-8 w-8 p-0 text-red-600 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Selected Map Event Inspector */}
        {selectedEvent && (
          <div
            data-map-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 max-h-[calc(100%-24px)] w-68 overflow-y-auto rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Map Event
              </span>
              <button
                type="button"
                onClick={() => setSelectedEventId(null)}
                className="glass-icon-btn h-6 w-6"
                aria-label="Close event inspector"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={selectedEvent.title}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    events: (m.events ?? []).map((ev) =>
                      ev.id === selectedEvent.id ? {...ev, title: e.target.value} : ev
                    ),
                  }))
                }
                placeholder="Event title (e.g. Battle of Ashridge)"
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium outline-none"
              />
              <div className="grid grid-cols-2 gap-1.5">
                <select
                  value={selectedEvent.kind ?? 'Battle'}
                  onChange={(e) => {
                    const nextKind = e.target.value;
                    updateMap((m) => ({
                      ...m,
                      events: (m.events ?? []).map((ev) =>
                        ev.id === selectedEvent.id ? {...ev, kind: nextKind} : ev
                      ),
                    }));
                  }}
                  className="glass-input w-full cursor-pointer px-2 py-1.5 text-xs outline-none"
                >
                  {EVENT_KINDS.map((k) => (
                    <option key={k.label} value={k.label} className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100">
                      {k.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={selectedEvent.year}
                  onChange={(e) => {
                    const yr = Math.round(Number(e.target.value) || 0);
                    updateMap((m) => ({
                      ...m,
                      events: (m.events ?? []).map((ev) =>
                        ev.id === selectedEvent.id ? {...ev, year: yr} : ev
                      ),
                    }));
                  }}
                  placeholder="Year"
                  aria-label="Event year"
                  className="glass-input w-full px-2 py-1.5 text-xs tabular-nums outline-none"
                />
              </div>
              <label className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-600 dark:text-zinc-300">
                <span>Within year</span>
                <span className="tabular-nums font-semibold">
                  {Math.round((selectedEvent.yearOffset ?? 0) * 100)}%
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={99}
                value={Math.round((selectedEvent.yearOffset ?? 0) * 100)}
                onChange={(e) => {
                  const off = Number(e.target.value) / 100;
                  updateMap((m) => ({
                    ...m,
                    events: (m.events ?? []).map((ev) =>
                      ev.id === selectedEvent.id
                        ? {...ev, yearOffset: off > 0 ? off : undefined}
                        : ev
                    ),
                  }));
                }}
                className="w-full accent-[#007AFF]"
              />
              {calendars.length > 0 && (
                <CalendarDatePicker
                  calendars={calendars}
                  value={selectedEvent.calendarDate}
                  compact
                  label="Link calendar date"
                  onChange={(ref) => {
                    if (!ref) {
                      updateMap((m) => ({
                        ...m,
                        events: (m.events ?? []).map((ev) =>
                          ev.id === selectedEvent.id ? {...ev, calendarDate: undefined} : ev
                        ),
                      }));
                      return;
                    }
                    const offset = getYearOffsetFromDate(calendars, ref);
                    updateMap((m) => ({
                      ...m,
                      events: (m.events ?? []).map((ev) =>
                        ev.id === selectedEvent.id
                          ? {
                              ...ev,
                              calendarDate: ref,
                              year: ref.worldYear,
                              yearOffset: offset > 0 ? offset : undefined,
                            }
                          : ev
                      ),
                    }));
                  }}
                />
              )}
              <MapSymbolPicker
                icon={selectedEvent.icon ?? 'swords'}
                customEmoji={selectedEvent.customEmoji}
                customImageUrl={selectedEvent.customImageUrl}
                customImageFrame={selectedEvent.customImageFrame}
                onNotice={onNotice}
                onChange={(patch) =>
                  updateMap((m) => ({
                    ...m,
                    events: (m.events ?? []).map((ev) =>
                      ev.id === selectedEvent.id ? {...ev, ...patch} : ev
                    ),
                  }))
                }
              />
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() =>
                      updateMap((m) => ({
                        ...m,
                        events: (m.events ?? []).map((ev) =>
                          ev.id === selectedEvent.id ? {...ev, color: swatch} : ev
                        ),
                      }))
                    }
                    className={`h-5 w-5 rounded-full ${selectedEvent.color === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                    style={{backgroundColor: swatch}}
                    aria-label={`Event color ${swatch}`}
                  />
                ))}
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedEvent.showLabel !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      events: (m.events ?? []).map((ev) =>
                        ev.id === selectedEvent.id ? {...ev, showLabel: e.target.checked} : ev
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Show name on map
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedEvent.pauseOnEvent !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      events: (m.events ?? []).map((ev) =>
                        ev.id === selectedEvent.id ? {...ev, pauseOnEvent: e.target.checked} : ev
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Pause briefly during playback
              </label>
              <textarea
                rows={2}
                value={selectedEvent.notes ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    events: (m.events ?? []).map((ev) =>
                      ev.id === selectedEvent.id ? {...ev, notes: e.target.value} : ev
                    ),
                  }))
                }
                placeholder="What happened here?"
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs outline-none"
              />
              {worldEntries.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5">
                    <select
                      value={selectedEvent.linkedWorldEntryId ?? ''}
                      onChange={(e) => {
                        const val = e.target.value || undefined;
                        updateMap((m) => ({
                          ...m,
                          events: (m.events ?? []).map((ev) =>
                            ev.id === selectedEvent.id ? {...ev, linkedWorldEntryId: val} : ev
                          ),
                        }));
                      }}
                      className="glass-input min-w-0 flex-1 px-2 py-1 text-[11px] outline-none"
                    >
                      <option value="">No World DB link</option>
                      {worldEntries.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name} ({w.kind})
                        </option>
                      ))}
                    </select>
                    {selectedEvent.linkedWorldEntryId && onOpenWorldEntry && (
                      <button
                        type="button"
                        onClick={() => onOpenWorldEntry(selectedEvent.linkedWorldEntryId!)}
                        title="Open in World DB"
                        className="glass-icon-btn h-7 w-7 shrink-0"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  {(() => {
                    const entry = selectedEvent.linkedWorldEntryId
                      ? worldEntries.find((w) => w.id === selectedEvent.linkedWorldEntryId)
                      : undefined;
                    if (!entry) return null;
                    return <InlineLorePreviewCard entry={entry} onOpen={onOpenWorldEntry} />;
                  })()}
                </div>
              )}
              {notes.length > 0 && (() => {
                const linkedEntry = selectedEvent.linkedWorldEntryId
                  ? worldEntries.find((w) => w.id === selectedEvent.linkedWorldEntryId)
                  : undefined;
                const chapterMatches = findChaptersForMapPin(
                  selectedEvent.title,
                  selectedEvent.linkedNoteIds,
                  linkedEntry,
                  notes
                );
                const manualIds = new Set(selectedEvent.linkedNoteIds ?? []);
                return (
                  <div className="space-y-1.5 border-t border-zinc-900/10 pt-2 dark:border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10.5px] font-medium text-zinc-500 dark:text-zinc-400">
                        Linked & Mentioned Chapters
                      </label>
                      {chapterMatches.length > 0 && (
                        <span className="text-[10px] tabular-nums text-zinc-400">
                          {chapterMatches.length}
                        </span>
                      )}
                    </div>
                    <select
                      value=""
                      onChange={(e) => {
                        const nid = e.target.value;
                        if (!nid || manualIds.has(nid)) return;
                        updateMap((m) => ({
                          ...m,
                          events: (m.events ?? []).map((ev) =>
                            ev.id === selectedEvent.id
                              ? {...ev, linkedNoteIds: [...(ev.linkedNoteIds ?? []), nid]}
                              : ev
                          ),
                        }));
                      }}
                      className="glass-input w-full px-2 py-1 text-[11px] outline-none"
                    >
                      <option value="">+ Link a chapter…</option>
                      {notes
                        .filter((n) => !manualIds.has(n.node.id))
                        .map((n) => (
                          <option key={n.node.id} value={n.node.id}>
                            {n.node.name}
                          </option>
                        ))}
                    </select>
                    {chapterMatches.length > 0 && (
                      <div className="max-h-40 space-y-1.5 overflow-y-auto pr-0.5">
                        {chapterMatches.map((m) => (
                          <div
                            key={m.note.node.id}
                            className="rounded-xl border border-zinc-900/8 bg-zinc-900/[0.025] p-2 dark:border-white/10 dark:bg-white/[0.04]"
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => onOpenNote?.(m.note.node.id)}
                                disabled={!onOpenNote}
                                className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold text-[#0058B8] hover:underline disabled:text-zinc-800 dark:text-[#5AC8FA]"
                              >
                                {m.note.node.name}
                              </button>
                              <div className="flex shrink-0 items-center gap-1">
                                <span className="text-[9.5px] tabular-nums text-zinc-500">
                                  {m.isManual
                                    ? m.mentions > 0
                                      ? `Linked · ${m.mentions}×`
                                      : 'Linked'
                                    : `${m.mentions}×`}
                                </span>
                                {m.isManual && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateMap((mp) => ({
                                        ...mp,
                                        events: (mp.events ?? []).map((ev) =>
                                          ev.id === selectedEvent.id
                                            ? {
                                                ...ev,
                                                linkedNoteIds: (ev.linkedNoteIds ?? []).filter(
                                                  (id) => id !== m.note.node.id
                                                ),
                                              }
                                            : ev
                                        ),
                                      }))
                                    }
                                    aria-label="Unlink chapter"
                                    className="rounded p-0.5 text-zinc-400 hover:bg-zinc-900/10 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            </div>
                            {m.snippet && (
                              <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                                {m.snippet}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}
              <button
                type="button"
                onClick={() => {
                  const t = selectedEvent.year + (selectedEvent.yearOffset ?? 0);
                  setSimPlaying(false);
                  setSimValue(t);
                  simValueRef.current = t;
                  setSpotlightEventId(selectedEvent.id);
                }}
                className="glass-btn w-full py-1.5 text-xs font-medium"
              >
                <Play className="h-3 w-3" />
                Preview Event on Scrubber
              </button>
              {(() => {
                const linkedTl = selectedEvent.linkedTimelineId
                  ? timelines.find((t) => t.id === selectedEvent.linkedTimelineId)
                  : undefined;
                const linkedTlEv =
                  linkedTl && selectedEvent.linkedTimelineEventId
                    ? linkedTl.events.find((te) => te.id === selectedEvent.linkedTimelineEventId)
                    : undefined;
                if (linkedTl && linkedTlEv) {
                  return (
                    <div className="space-y-1.5 pt-0.5">
                      <MapEventSyncBadge timelineName={linkedTl.name} eventTitle={linkedTlEv.title} />
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenTimelineEvent?.(linkedTl.id, linkedTlEv.id)}
                          className="glass-btn flex-1 py-1.5 text-xs font-medium"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Open on Timeline
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateMap((m) => ({
                              ...m,
                              events: (m.events ?? []).map((ev) =>
                                ev.id === selectedEvent.id
                                  ? {
                                      ...ev,
                                      linkedTimelineId: undefined,
                                      linkedTimelineEventId: undefined,
                                    }
                                  : ev
                              ),
                            }));
                            onNotice('Unlinked from timeline event.');
                          }}
                          title="Unlink from timeline"
                          aria-label="Unlink from timeline"
                          className="glass-btn h-8 w-8 p-0"
                        >
                          <Unlink2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            updateMap((m) => ({
                              ...m,
                              events: (m.events ?? []).filter((ev) => ev.id !== selectedEvent.id),
                            }));
                            setSelectedEventId(null);
                          }}
                          aria-label="Delete event"
                          className="glass-btn h-8 w-8 p-0 text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="flex gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        const linkedCal = findCalendarOrDefault(calendars, activeMap.calendarId);
                        const yrLabel = selectedEvent.calendarDate
                          ? formatCalendarDate(calendars, selectedEvent.calendarDate)
                          : linkedCal
                            ? formatWorldTimeWithCalendar(
                                linkedCal,
                                selectedEvent.year + (selectedEvent.yearOffset ?? 0),
                                Boolean(selectedEvent.yearOffset)
                              )
                            : formatWorldYear(
                                selectedEvent.year + (selectedEvent.yearOffset ?? 0),
                                activeMap.eraBeforeLabel,
                                activeMap.eraAfterLabel,
                                Boolean(selectedEvent.yearOffset)
                              );
                        onAddEventToTimeline({
                          title: selectedEvent.title,
                          dateLabel: yrLabel,
                          ...(selectedEvent.calendarDate
                            ? {calendarDate: selectedEvent.calendarDate}
                            : {}),
                          summary:
                            selectedEvent.notes ||
                            `${selectedEvent.kind ? selectedEvent.kind + ' · ' : ''}From map "${activeMap.name}"`,
                          color: selectedEvent.color,
                          characterIds: [],
                          sourceMapId: activeMap.id,
                          sourceMapEventId: selectedEvent.id,
                        });
                      }}
                      className="glass-btn flex-1 py-1.5 text-xs font-medium"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Sync to Timeline
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        updateMap((m) => ({
                          ...m,
                          events: (m.events ?? []).filter((ev) => ev.id !== selectedEvent.id),
                        }));
                        setSelectedEventId(null);
                      }}
                      aria-label="Delete event"
                      className="glass-btn h-8 w-8 p-0 text-red-600 dark:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        {/* Selected Region Inspector */}
        {selectedRegion && (
          <div
            data-map-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Region
              </span>
              <button
                type="button"
                onClick={() => setSelectedRegionId(null)}
                className="glass-icon-btn h-6 w-6"
                aria-label="Close region inspector"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                type="text"
                value={selectedRegion.name}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    regions: (m.regions ?? []).map((r) =>
                      r.id === selectedRegion.id ? {...r, name: e.target.value} : r
                    ),
                  }))
                }
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium outline-none"
              />
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() =>
                      updateMap((m) => ({
                        ...m,
                        regions: (m.regions ?? []).map((r) =>
                          r.id === selectedRegion.id ? {...r, color: swatch} : r
                        ),
                      }))
                    }
                    className={`h-5 w-5 rounded-full ${selectedRegion.color === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                    style={{backgroundColor: swatch}}
                    aria-label={`Region color ${swatch}`}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between gap-2 text-[11px] text-zinc-600 dark:text-zinc-300">
                <span>Fill opacity</span>
                <span className="tabular-nums font-semibold">
                  {Math.round((selectedRegion.opacity ?? 0.24) * 100)}%
                </span>
              </label>
              <input
                type="range"
                min={8}
                max={70}
                value={Math.round((selectedRegion.opacity ?? 0.24) * 100)}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    regions: (m.regions ?? []).map((r) =>
                      r.id === selectedRegion.id
                        ? {...r, opacity: Number(e.target.value) / 100}
                        : r
                    ),
                  }))
                }
                className="w-full accent-[#007AFF]"
              />
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedRegion.showLabel !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      regions: (m.regions ?? []).map((r) =>
                        r.id === selectedRegion.id ? {...r, showLabel: e.target.checked} : r
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Show name on map
              </label>
              <textarea
                rows={2}
                value={selectedRegion.notes ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    regions: (m.regions ?? []).map((r) =>
                      r.id === selectedRegion.id ? {...r, notes: e.target.value} : r
                    ),
                  }))
                }
                placeholder="Region lore, borders, climate..."
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs outline-none"
              />
              {worldEntries.length > 0 && (
                <div className="flex items-center gap-1.5">
                  <select
                    value={selectedRegion.linkedWorldEntryId ?? ''}
                    onChange={(e) => {
                      const val = e.target.value || undefined;
                      updateMap((m) => ({
                        ...m,
                        regions: (m.regions ?? []).map((r) =>
                          r.id === selectedRegion.id ? {...r, linkedWorldEntryId: val} : r
                        ),
                      }));
                    }}
                    className="glass-input min-w-0 flex-1 px-2 py-1 text-[11px] outline-none"
                  >
                    <option value="">No World DB link</option>
                    {worldEntries.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name} ({w.kind})
                      </option>
                    ))}
                  </select>
                  {selectedRegion.linkedWorldEntryId && onOpenWorldEntry && (
                    <button
                      type="button"
                      onClick={() => onOpenWorldEntry(selectedRegion.linkedWorldEntryId!)}
                      className="glass-icon-btn h-7 w-7 shrink-0"
                      title="Open in World DB"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  updateMap((m) => ({
                    ...m,
                    regions: (m.regions ?? []).filter((r) => r.id !== selectedRegion.id),
                  }));
                  setSelectedRegionId(null);
                  onNotice('Deleted region.');
                }}
                className="glass-btn w-full justify-center py-1.5 text-xs font-medium text-red-600 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Region
              </button>
            </div>
          </div>
        )}

        {/* Selected Token Inspector */}
        {selectedToken && selectedTokenChar && (
          <div
            data-map-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <CharacterAvatar
                  name={selectedTokenChar.name}
                  avatarUrl={selectedTokenChar.avatarUrl}
                  avatarFrame={selectedTokenChar.avatarFrame}
                  accentColor={selectedTokenChar.accentColor}
                  className="h-7 w-7 shrink-0 rounded-full"
                  textClassName="text-[10px]"
                />
                <span className="truncate text-sm font-semibold">{selectedTokenChar.name}</span>
              </div>
              <button type="button" onClick={() => setSelectedTokenId(null)} className="glass-icon-btn h-6 w-6" aria-label="Close">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedToken.showLabel !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      tokens: m.tokens.map((t) =>
                        t.id === selectedToken.id ? {...t, showLabel: e.target.checked} : t
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Show name on map
              </label>
              <textarea
                rows={2}
                value={selectedToken.note ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    tokens: m.tokens.map((t) => (t.id === selectedToken.id ? {...t, note: e.target.value} : t)),
                  }))
                }
                placeholder="Note..."
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs outline-none"
              />
              <button type="button" onClick={() => onOpenCharacter(selectedTokenChar.id)} className="glass-btn w-full py-1.5 text-xs font-medium">
                Open Character
                <ExternalLink className="h-3 w-3 opacity-65" />
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddEventToTimeline({
                      title: `${selectedTokenChar.name} on ${activeMap.name}`,
                      summary: selectedToken.note || `Marked on map "${activeMap.name}".`,
                      color: selectedTokenChar.accentColor,
                      characterIds: [selectedTokenChar.id],
                    })
                  }
                  className="glass-btn flex-1 py-1.5 text-xs font-medium"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  To Timeline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMap((m) => ({...m, tokens: m.tokens.filter((t) => t.id !== selectedToken.id)}));
                    setSelectedTokenId(null);
                  }}
                  aria-label="Remove token"
                  className="glass-btn h-8 w-8 p-0 text-red-600 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Selected Path & Waypoint Inspector */}
        {selectedPath && (
          <div
            data-map-interactive
            className="animate-drawer-right absolute right-3 top-3 z-20 max-h-[calc(100%-96px)] w-72 overflow-y-auto rounded-2xl border border-white/60 bg-white/95 p-3.5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                Journey Path
              </span>
              <button
                type="button"
                onClick={() => {
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                  setMoveWholePath(false);
                }}
                className="glass-icon-btn h-6 w-6"
                aria-label="Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2.5">
              <input
                type="text"
                value={selectedPath.name}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    paths: m.paths.map((p) => (p.id === selectedPath.id ? {...p, name: e.target.value} : p)),
                  }))
                }
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium outline-none"
              />

              {/* Move whole path toggle + style */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMoveWholePath((v) => !v)}
                  className={`glass-btn flex-1 py-1 text-[11px] font-medium ${
                    moveWholePath ? '!border-[#007AFF] !bg-[#007AFF]/14 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                  }`}
                >
                  <Move className="h-3 w-3" />
                  {moveWholePath ? 'Moving Whole Path' : 'Move Whole Path'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateMap((m) => ({
                      ...m,
                      paths: m.paths.map((p) => (p.id === selectedPath.id ? {...p, dashed: !p.dashed} : p)),
                    }))
                  }
                  className="glass-btn px-2.5 py-1 text-[11px] font-medium"
                >
                  {selectedPath.dashed ? 'Dashed' : 'Solid'}
                </button>
              </div>
              <label className="flex cursor-pointer items-center gap-2 text-[11px] text-zinc-700 dark:text-zinc-200">
                <input
                  type="checkbox"
                  checked={selectedPath.showLabel !== false}
                  onChange={(e) =>
                    updateMap((m) => ({
                      ...m,
                      paths: m.paths.map((p) =>
                        p.id === selectedPath.id ? {...p, showLabel: e.target.checked} : p
                      ),
                    }))
                  }
                  className="accent-[#007AFF]"
                />
                Show journey name while animating
              </label>

              {/* Colors */}
              <div className="flex flex-wrap gap-1.5">
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() =>
                      updateMap((m) => ({
                        ...m,
                        paths: m.paths.map((p) => (p.id === selectedPath.id ? {...p, color: swatch} : p)),
                      }))
                    }
                    className={`h-5 w-5 rounded-full ${selectedPath.color === swatch ? 'ring-2 ring-zinc-900/70 dark:ring-white' : ''}`}
                    style={{backgroundColor: swatch}}
                    aria-label={`Path color ${swatch}`}
                  />
                ))}
              </div>

              {/* Live Distance & Travel Estimate */}
              {selectedPath.points.length >= 2 && (() => {
                const scaleW = activeMap.scaleWidth ?? 1000;
                const unit = activeMap.scaleUnit ?? 'mi';
                const aspect = Math.max(0.25, mapAspect);
                let totalDist = 0;
                for (let i = 1; i < selectedPath.points.length; i++) {
                  const dx = ((selectedPath.points[i].x - selectedPath.points[i - 1].x) / 100) * scaleW;
                  const dy = ((selectedPath.points[i].y - selectedPath.points[i - 1].y) / 100) * (scaleW / aspect);
                  totalDist += Math.hypot(dx, dy);
                }
                const distMi = unit === 'km' ? totalDist * 0.621371 : totalDist;
                const firstPt = selectedPath.points[0];
                const lastPt = selectedPath.points[selectedPath.points.length - 1];
                const hasSpan = firstPt.year !== undefined && lastPt.year !== undefined;
                const spanDays = hasSpan
                  ? (lastPt.year! + (lastPt.yearOffset ?? 0) - (firstPt.year! + (firstPt.yearOffset ?? 0))) * 365.25
                  : null;
                const avgSpeed = spanDays && spanDays > 0.01 ? totalDist / spanDays : null;
                const isFast = avgSpeed !== null && avgSpeed > (unit === 'km' ? 195 : 120);
                return (
                  <div className="space-y-1.5 rounded-xl border border-zinc-900/10 bg-zinc-900/[0.03] p-2.5 text-[11px] dark:border-white/10 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-zinc-700 dark:text-zinc-200">
                        Distance &amp; Travel
                      </span>
                      <span className="font-bold tabular-nums text-[#0058B8] dark:text-[#5AC8FA]">
                        {Math.round(totalDist).toLocaleString()} {unit}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1 text-center text-[10px]">
                      <div className="rounded-lg bg-white/70 px-1 py-1 dark:bg-white/[0.06]">
                        <div className="text-zinc-500">Walk</div>
                        <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                          {formatTravelEta(distMi / 20)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white/70 px-1 py-1 dark:bg-white/[0.06]">
                        <div className="text-zinc-500">Horse</div>
                        <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                          {formatTravelEta(distMi / 40)}
                        </div>
                      </div>
                      <div className="rounded-lg bg-white/70 px-1 py-1 dark:bg-white/[0.06]">
                        <div className="text-zinc-500">Ship</div>
                        <div className="font-semibold tabular-nums text-zinc-800 dark:text-zinc-100">
                          {formatTravelEta(distMi / 120)}
                        </div>
                      </div>
                    </div>
                    {avgSpeed !== null && (
                      <div
                        className={`text-[10.5px] tabular-nums ${
                          isFast
                            ? 'font-medium text-amber-700 dark:text-amber-300'
                            : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        Implied pace: ~{Math.round(avgSpeed).toLocaleString()} {unit}/day
                        {isFast ? ' (faster than ship!)' : ''}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Linked Branch / Rejoin Status Badges */}
              {(selectedPath.parentPathId || selectedPath.rejoinPathId) && (
                <div className="space-y-1.5 rounded-xl bg-[#007AFF]/[0.08] p-2 text-[11px] dark:bg-[#5AC8FA]/[0.1]">
                  {selectedPath.parentPathId && (() => {
                    const parent = activeMap.paths.find((p) => p.id === selectedPath.parentPathId);
                    if (!parent) return null;
                    return (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-zinc-700 dark:text-zinc-200">
                          Splits from{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPathId(parent.id);
                              setSelectedWaypointIdx(selectedPath.parentPointIndex ?? null);
                            }}
                            className="font-semibold text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                          >
                            {parent.name}
                          </button>{' '}
                          #{(selectedPath.parentPointIndex ?? 0) + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateMap((m) => ({
                              ...m,
                              paths: m.paths.map((p) =>
                                p.id === selectedPath.id
                                  ? {...p, parentPathId: undefined, parentPointIndex: undefined}
                                  : p
                              ),
                            }))
                          }
                          title="Detach start from parent"
                          className="glass-icon-btn h-5 w-5 shrink-0"
                        >
                          <Unlink2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })()}
                  {selectedPath.rejoinPathId && (() => {
                    const target = activeMap.paths.find((p) => p.id === selectedPath.rejoinPathId);
                    if (!target) return null;
                    return (
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-zinc-700 dark:text-zinc-200">
                          Rejoins{' '}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPathId(target.id);
                              setSelectedWaypointIdx(selectedPath.rejoinPointIndex ?? null);
                            }}
                            className="font-semibold text-[#0058B8] hover:underline dark:text-[#5AC8FA]"
                          >
                            {target.name}
                          </button>{' '}
                          #{(selectedPath.rejoinPointIndex ?? 0) + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateMap((m) => ({
                              ...m,
                              paths: m.paths.map((p) =>
                                p.id === selectedPath.id
                                  ? {...p, rejoinPathId: undefined, rejoinPointIndex: undefined}
                                  : p
                              ),
                            }))
                          }
                          title="Disconnect end from target"
                          className="glass-icon-btn h-5 w-5 shrink-0"
                        >
                          <Unlink2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Child branches splitting off this path */}
              {(() => {
                const kids = activeMap.paths.filter((p) => p.parentPathId === selectedPath.id);
                if (kids.length === 0) return null;
                return (
                  <div className="space-y-1">
                    <span className="block text-[10.5px] font-medium text-zinc-500">
                      Branches ({kids.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {kids.map((kid) => (
                        <button
                          key={kid.id}
                          type="button"
                          onClick={() => {
                            setSelectedPathId(kid.id);
                            setSelectedWaypointIdx(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-zinc-900/10 bg-white/60 px-2 py-0.5 text-[10.5px] font-medium text-zinc-700 hover:bg-white dark:border-white/12 dark:bg-white/[0.06] dark:text-zinc-200"
                        >
                          <span className="h-2 w-2 rounded-full" style={{backgroundColor: kid.color}} />
                          {kid.name} (#{(kid.parentPointIndex ?? 0) + 1})
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Multiple Travelers Selector */}
              {characters.length > 0 && (
                <div>
                  <span className="mb-1 block text-[10.5px] font-medium text-zinc-500">
                    {selectedPath.parentPathId
                      ? `Split-Off Travelers (${getPathTravelers(selectedPath).length})`
                      : `Travelers (${getPathTravelers(selectedPath).length})`}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {characters.map((c) => {
                      const active = getPathTravelers(selectedPath).includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleTravelerOnPath(selectedPath.id, c.id)}
                          className={`inline-flex items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] transition-colors ${
                            active
                              ? 'border-[#007AFF] bg-[#007AFF]/14 font-medium text-[#0058B8] dark:border-[#5AC8FA] dark:text-white'
                              : 'border-zinc-900/10 bg-white/50 text-zinc-600 dark:border-white/12 dark:bg-white/[0.05] dark:text-zinc-300'
                          }`}
                        >
                          <CharacterAvatar
                            name={c.name}
                            avatarUrl={c.avatarUrl}
                            avatarFrame={c.avatarFrame}
                            accentColor={c.accentColor}
                            className="h-4.5 w-4.5 rounded-full"
                            textClassName="text-[7.5px]"
                          />
                          <span className="max-w-[78px] truncate">{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Reconnect End button for any unlinked path end */}
              {!selectedPath.rejoinPathId && activeMap.paths.length > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setPickingReconnectForPathId(
                      pickingReconnectForPathId === selectedPath.id ? null : selectedPath.id
                    );
                  }}
                  className={`glass-btn w-full py-1.5 text-[11px] font-medium ${
                    pickingReconnectForPathId === selectedPath.id
                      ? '!border-[#007AFF] !bg-[#007AFF]/14 !text-[#0058B8] dark:!text-[#5AC8FA]'
                      : ''
                  }`}
                >
                  <Link2 className="h-3.5 w-3.5" />
                  {pickingReconnectForPathId === selectedPath.id
                    ? 'Picking Target Stop...'
                    : 'Reconnect End to Another Path'}
                </button>
              )}

              {/* Selected Waypoint Year / Label / Branch Section */}
              {selectedWaypoint && selectedWaypointIdx !== null ? (
                <div className="space-y-2 rounded-xl bg-zinc-900/[0.05] p-2.5 dark:bg-white/[0.07]">
                  <div className="flex items-center justify-between text-[10.5px] font-semibold text-zinc-600 dark:text-zinc-300">
                    <span>Stop #{selectedWaypointIdx + 1}</span>
                    {selectedPath.points.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateMap((m) => {
                            const updated = m.paths.map((p) =>
                              p.id === selectedPath.id
                                ? {...p, points: p.points.filter((_, i) => i !== selectedWaypointIdx)}
                                : p
                            );
                            const reindexed = reindexBranchesForRemove(
                              updated,
                              selectedPath.id,
                              selectedWaypointIdx
                            );
                            return {...m, paths: syncConnectedEndpoints(reindexed)};
                          });
                          setSelectedWaypointIdx(null);
                        }}
                        className="text-red-500 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-[88px_1fr] gap-1.5">
                    <input
                      type="number"
                      value={selectedWaypoint.year ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const yr = raw === '' ? undefined : Number(raw);
                        updateMap((m) => {
                          const root = resolveJunctionRoot(
                            m.paths,
                            selectedPath.id,
                            selectedWaypointIdx
                          );
                          const updated = m.paths.map((p) =>
                            p.id === root.pathId
                              ? {
                                  ...p,
                                  points: p.points.map((wp, i) =>
                                    i === root.pointIndex
                                      ? {
                                          ...wp,
                                          year: Number.isFinite(yr) ? yr : undefined,
                                          yearOffset: Number.isFinite(yr) ? wp.yearOffset : undefined,
                                        }
                                      : wp
                                  ),
                                }
                              : p
                          );
                          return {...m, paths: syncConnectedEndpoints(updated)};
                        });
                      }}
                      placeholder="Year"
                      className="glass-input px-2 py-1 text-xs tabular-nums outline-none"
                    />
                    <input
                      type="text"
                      value={selectedWaypoint.label ?? ''}
                      onChange={(e) =>
                        updateMap((m) => ({
                          ...m,
                          paths: m.paths.map((p) =>
                            p.id === selectedPath.id
                              ? {
                                  ...p,
                                  points: p.points.map((wp, i) =>
                                    i === selectedWaypointIdx ? {...wp, label: e.target.value} : wp
                                  ),
                                }
                              : p
                          ),
                        }))
                      }
                      placeholder="Stop label..."
                      className="glass-input px-2 py-1 text-xs outline-none"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-[10.5px] text-zinc-700 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      checked={selectedWaypoint.showLabel !== false}
                      onChange={(e) =>
                        updateMap((m) => ({
                          ...m,
                          paths: m.paths.map((p) =>
                            p.id === selectedPath.id
                              ? {
                                  ...p,
                                  points: p.points.map((wp, i) =>
                                    i === selectedWaypointIdx
                                      ? {...wp, showLabel: e.target.checked}
                                      : wp
                                  ),
                                }
                              : p
                          ),
                        }))
                      }
                      className="accent-[#007AFF]"
                    />
                    Show stop label on map
                  </label>
                  {activeCalendar && (
                    <CalendarDatePicker
                      calendars={calendars}
                      compact
                      label={
                        typeof selectedWaypoint.year === 'number'
                          ? formatWorldTimeWithCalendar(
                              activeCalendar,
                              selectedWaypoint.year + (selectedWaypoint.yearOffset ?? 0),
                              (selectedWaypoint.yearOffset ?? 0) > 0
                            )
                          : 'Pick calendar date'
                      }
                      value={
                        typeof selectedWaypoint.year === 'number'
                          ? (() => {
                              const info = getDateFromWorldTime(
                                activeCalendar,
                                selectedWaypoint.year + (selectedWaypoint.yearOffset ?? 0)
                              );
                              return info
                                ? createCalendarDateRef(
                                    activeCalendar,
                                    info.era.id,
                                    info.eraYear,
                                    info.monthIndex,
                                    info.day
                                  ) ?? undefined
                                : undefined;
                            })()
                          : undefined
                      }
                      onChange={(ref) => {
                        updateMap((m) => {
                          const root = resolveJunctionRoot(
                            m.paths,
                            selectedPath.id,
                            selectedWaypointIdx
                          );
                          const nextOffset = ref ? getYearOffsetFromDate(calendars, ref) : undefined;
                          const updated = m.paths.map((p) =>
                            p.id === root.pathId
                              ? {
                                  ...p,
                                  points: p.points.map((wp, i) =>
                                    i === root.pointIndex
                                      ? {
                                          ...wp,
                                          year: ref ? ref.worldYear : undefined,
                                          yearOffset:
                                            nextOffset && nextOffset > 0 ? nextOffset : undefined,
                                        }
                                      : wp
                                  ),
                                }
                              : p
                          );
                          return {...m, paths: syncConnectedEndpoints(updated)};
                        });
                      }}
                    />
                  )}
                  {typeof selectedWaypoint.year === 'number' && Number.isFinite(selectedWaypoint.year) && (
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center justify-between gap-2 text-[10.5px] text-zinc-500 dark:text-zinc-400">
                        <span>Part of year</span>
                        <span className="font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                          {activeCalendar
                            ? formatWorldTimeWithCalendar(
                                activeCalendar,
                                selectedWaypoint.year + (selectedWaypoint.yearOffset ?? 0),
                                true
                              )
                            : formatSubYear(selectedWaypoint.yearOffset ?? 0, {
                                mode: activeMap.subYearFormat ?? 'percent',
                                divisions: activeMap.subYearDivisions,
                                labels: activeMap.subYearLabels,
                              })}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={0.995}
                        step={0.005}
                        value={selectedWaypoint.yearOffset ?? 0}
                        onChange={(e) => {
                          const offset = Number(e.target.value);
                          updateMap((m) => {
                            const root = resolveJunctionRoot(
                              m.paths,
                              selectedPath.id,
                              selectedWaypointIdx
                            );
                            const updated = m.paths.map((p) =>
                              p.id === root.pathId
                                ? {
                                    ...p,
                                    points: p.points.map((wp, i) =>
                                      i === root.pointIndex
                                        ? {
                                            ...wp,
                                            yearOffset: offset > 0.002 ? Number(offset.toFixed(4)) : undefined,
                                          }
                                        : wp
                                    ),
                                  }
                                : p
                            );
                            return {...m, paths: syncConnectedEndpoints(updated)};
                          });
                        }}
                        aria-label="Part of year slider"
                        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-zinc-900/15 accent-[#007AFF] dark:bg-white/18 dark:accent-[#5AC8FA]"
                      />
                      <div className="flex items-center justify-between gap-1">
                        {SUB_YEAR_QUICK_TICKS.map((tick) => {
                          const current = selectedWaypoint.yearOffset ?? 0;
                          const isNear = Math.abs(current - tick.offset) < 0.03;
                          return (
                            <button
                              key={tick.label}
                              type="button"
                              onClick={() => {
                                updateMap((m) => {
                                  const root = resolveJunctionRoot(
                                    m.paths,
                                    selectedPath.id,
                                    selectedWaypointIdx
                                  );
                                  const updated = m.paths.map((p) =>
                                    p.id === root.pathId
                                      ? {
                                          ...p,
                                          points: p.points.map((wp, i) =>
                                            i === root.pointIndex
                                              ? {
                                                  ...wp,
                                                  yearOffset:
                                                    tick.offset > 0
                                                      ? Number(tick.offset.toFixed(4))
                                                      : undefined,
                                                }
                                              : wp
                                          ),
                                        }
                                      : p
                                  );
                                  return {...m, paths: syncConnectedEndpoints(updated)};
                                });
                              }}
                              className={`flex-1 rounded-md py-0.5 text-[10px] font-medium transition-colors ${
                                isNear
                                  ? 'bg-[#007AFF]/15 text-[#0058B8] dark:bg-[#5AC8FA]/20 dark:text-[#7DD3FC]'
                                  : 'bg-zinc-900/[0.05] text-zinc-500 hover:bg-zinc-900/[0.1] hover:text-zinc-800 dark:bg-white/[0.06] dark:text-zinc-400 dark:hover:text-zinc-100'
                              }`}
                            >
                              {tick.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStartBranch(selectedPath, selectedWaypointIdx)}
                    className="glass-btn w-full py-1.5 text-[11px] font-medium"
                  >
                    <GitFork className="h-3.5 w-3.5" />
                    Split Branch Here
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Drag dots to reshape (branches stay connected), click + to add a bend, or tap a stop to set its year or split.
                </p>
              )}

              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddEventToTimeline({
                      title: selectedPath.name,
                      ...(() => {
                        const firstPt = selectedPath.points[0];
                        if (typeof firstPt?.year !== 'number') return {dateLabel: undefined};
                        const t = getPointTime(firstPt)!;
                        if (activeCalendar) {
                          const info = getDateFromWorldTime(activeCalendar, t);
                          const ref = info
                            ? createCalendarDateRef(
                                activeCalendar,
                                info.era.id,
                                info.eraYear,
                                info.monthIndex,
                                info.day
                              )
                            : null;
                          return {
                            dateLabel: ref
                              ? formatCalendarDate(calendars, ref)
                              : formatWorldTimeWithCalendar(activeCalendar, t, (firstPt.yearOffset ?? 0) > 0),
                            ...(ref ? {calendarDate: ref} : {}),
                          };
                        }
                        return {
                          dateLabel: formatWorldYear(
                            t,
                            activeMap.eraBeforeLabel,
                            activeMap.eraAfterLabel,
                            (firstPt.yearOffset ?? 0) > 0 || timeRange.showSubYear,
                            {
                              mode: activeMap.subYearFormat ?? 'percent',
                              divisions: activeMap.subYearDivisions,
                              labels: activeMap.subYearLabels,
                            }
                          ),
                        };
                      })(),
                      summary: `Journey path on "${activeMap.name}" (${selectedPath.points.length} stops).`,
                      color: selectedPath.color,
                      characterIds: getPathTravelers(selectedPath),
                    })
                  }
                  className="glass-btn flex-1 py-1.5 text-xs font-medium"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  To Timeline
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateMap((m) => ({
                      ...m,
                      paths: detachBranchesFromPath(
                        m.paths.filter((p) => p.id !== selectedPath.id),
                        selectedPath.id
                      ),
                    }));
                    setSelectedPathId(null);
                    setSelectedWaypointIdx(null);
                    setPickingReconnectForPathId(null);
                  }}
                  aria-label="Delete path"
                  className="glass-btn h-8 w-8 p-0 text-red-600 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Edit Map Details Modal */}
      {renameOpen && (
        <div
          className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setRenameOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = renameDraft.trim();
              if (!name) return;
              updateMap((m) => ({...m, name, description: renameDesc.trim()}));
              setRenameOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="animate-glass-modal w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/96 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/96"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Edit Map Details
            </h3>
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              placeholder="Map name"
              className="glass-input w-full px-3 py-2 text-sm outline-none"
            />
            <textarea
              rows={2}
              value={renameDesc}
              onChange={(e) => setRenameDesc(e.target.value)}
              placeholder="Optional description..."
              className="glass-input w-full resize-none px-3 py-2 text-xs outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRenameOpen(false)} className="glass-btn px-3.5 py-1.5 text-xs font-medium">
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
                Save
              </button>
            </div>
          </form>
        </div>
      )}
      <ImageCropModal
        open={Boolean(pendingMapCrop)}
        src={pendingMapCrop?.src ?? null}
        title="Prepare Map Image"
        preserveFullCanvas
        defaultMaxDim={1920}
        onCancel={() => setPendingMapCrop(null)}
        onConfirm={(dataUrl) => {
          if (!pendingMapCrop) return;
          const now = new Date().toISOString();
          const newMap: StoryMap = {
            id: generateId('map'),
            name: pendingMapCrop.name,
            description: '',
            imageUrl: dataUrl,
            eraBeforeLabel: '',
            eraAfterLabel: '',
            locations: [],
            tokens: [],
            paths: [],
            createdAt: now,
            updatedAt: now,
          };
          onChangeMaps([newMap, ...maps]);
          onSelectMap(newMap.id);
          onNotice(`Uploaded "${pendingMapCrop.name}".`);
          setPendingMapCrop(null);
        }}
      />
    </div>
  );
}
