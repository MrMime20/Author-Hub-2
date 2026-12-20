import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  Check,
  Crosshair,
  ExternalLink,
  GitFork,
  Map as MapIcon,
  MapPin,
  Minus,
  MousePointer2,
  Move,
  Pause,
  Pencil,
  Play,
  Plus,
  Route,
  Settings2,
  Square,
  Trash2,
  Undo2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  MapCharacterToken,
  MapJourneyPath,
  MapJourneyPoint,
  MapLocationPin,
  StoryMap,
} from '../types.ts';
import {createStarterMap, generateId} from '../utils/storage.ts';
import {resizeWallpaperToDataUrl} from '../utils/wallpapers.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';

interface MapLibraryWorkspaceProps {
  maps: StoryMap[];
  activeMapId: string | null;
  characters: CharacterProfile[];
  onSelectMap: (id: string | null) => void;
  onChangeMaps: (next: StoryMap[]) => void;
  onDeleteMap: (map: StoryMap) => void;
  onOpenCharacter: (characterId: string) => void;
  onAddEventToTimeline: (event: {
    title: string;
    dateLabel?: string;
    summary?: string;
    color: string;
    characterIds: string[];
  }) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

type MapTool = 'select' | 'location' | 'token' | 'path';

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

/** Format a signed world year using customizable neutral era labels (zero BC/AD assumptions). */
function formatWorldYear(
  value: number,
  beforeLabel?: string,
  afterLabel?: string
): string {
  const yr = Math.round(value);
  const before = (beforeLabel ?? '').trim();
  const after = (afterLabel ?? '').trim();
  if (yr < 0) {
    return before ? `${Math.abs(yr)} ${before}` : `${yr}`;
  }
  if (yr > 0) {
    return after ? `${yr} ${after}` : `${yr}`;
  }
  return after ? `0 ${after}` : '0';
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
  points.forEach((pt, idx) => {
    if (typeof pt.year === 'number' && Number.isFinite(pt.year)) timedIndices.push(idx);
  });
  if (timedIndices.length === 0) return null;

  const times = new Array<number>(points.length);
  // Extrapolate before first timed point
  const firstIdx = timedIndices[0];
  const firstYear = points[firstIdx].year as number;
  for (let i = 0; i <= firstIdx; i++) times[i] = firstYear;

  // Extrapolate after last timed point
  const lastIdx = timedIndices[timedIndices.length - 1];
  const lastYear = points[lastIdx].year as number;
  for (let i = lastIdx; i < points.length; i++) times[i] = lastYear;

  // Interpolate between each pair of timed waypoints by arc length
  for (let k = 0; k < timedIndices.length - 1; k++) {
    const a = timedIndices[k];
    const b = timedIndices[k + 1];
    const yA = points[a].year as number;
    const yB = points[b].year as number;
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
 * Given a path and the current scrubber value (year or 0..100 percent),
 * return the active marker position or null if the path hasn't started yet / ended.
 */
function samplePathAtTime(
  path: MapJourneyPath,
  currentValue: number,
  useYears: boolean
): {x: number; y: number; active: boolean; finished: boolean} | null {
  if (path.points.length < 2) return null;
  if (!useYears) {
    const pt = interpolateByProgress(path.points, currentValue / 100);
    return {x: pt.x, y: pt.y, active: currentValue > 0 && currentValue < 100, finished: currentValue >= 100};
  }
  const times = resolvePathTimes(path.points);
  if (!times) {
    // Untimed path: stay visible at start until user assigns years
    return {x: path.points[0].x, y: path.points[0].y, active: false, finished: false};
  }
  const start = times[0];
  const end = times[times.length - 1];
  if (currentValue < start) return null;
  if (currentValue >= end) {
    const last = path.points[path.points.length - 1];
    return {x: last.x, y: last.y, active: false, finished: true};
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
      };
    }
  }
  return null;
}

export function MapLibraryWorkspace({
  maps,
  activeMapId,
  characters,
  onSelectMap,
  onChangeMaps,
  onDeleteMap,
  onOpenCharacter,
  onAddEventToTimeline,
  onNotice,
}: MapLibraryWorkspaceProps) {
  const [tool, setTool] = useState<MapTool>('select');
  const [selectedLocId, setSelectedLocId] = useState<string | null>(null);
  const [selectedTokenId, setSelectedTokenId] = useState<string | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [selectedWaypointIdx, setSelectedWaypointIdx] = useState<number | null>(null);
  const [moveWholePath, setMoveWholePath] = useState(false);

  const [pendingTokenCharId, setPendingTokenCharId] = useState<string>('');
  const [pendingLocColor, setPendingLocColor] = useState(COLOR_SWATCHES[0]);
  const [pendingLocKind, setPendingLocKind] = useState(LOCATION_KINDS[0]);
  const [draftPoints, setDraftPoints] = useState<MapJourneyPoint[]>([]);
  const [draftBranchMeta, setDraftBranchMeta] = useState<{
    parentPathId: string;
    parentPointIndex: number;
    color: string;
    parentName: string;
  } | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameDesc, setRenameDesc] = useState('');
  const [eraPopoverOpen, setEraPopoverOpen] = useState(false);

  // Unified timeline scrubber playback across ALL paths
  const [simPlaying, setSimPlaying] = useState(false);
  const [simValue, setSimValue] = useState(0);
  const [simSpeed, setSimSpeed] = useState<0.5 | 1 | 2 | 4>(1);
  const simRafRef = useRef<number | null>(null);
  const simLastTimeRef = useRef<number>(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mapLayerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<
    | {kind: 'location'; id: string}
    | {kind: 'token'; id: string}
    | {kind: 'waypoint'; pathId: string; pointIndex: number}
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
  const suppressMapClickRef = useRef(false);

  const activeMap = useMemo(
    () => (activeMapId ? maps.find((m) => m.id === activeMapId) ?? null : null),
    [maps, activeMapId]
  );

  const characterMap = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  // Compute global year span across all timed waypoints on the active map
  const timeRange = useMemo(() => {
    if (!activeMap) return {useYears: false, min: 0, max: 100};
    let min = Infinity;
    let max = -Infinity;
    for (const p of activeMap.paths) {
      for (const pt of p.points) {
        if (typeof pt.year === 'number' && Number.isFinite(pt.year)) {
          if (pt.year < min) min = pt.year;
          if (pt.year > max) max = pt.year;
        }
      }
    }
    if (min !== Infinity && max !== -Infinity) {
      if (min === max) return {useYears: true, min: min - 10, max: max + 10};
      return {useYears: true, min, max};
    }
    return {useYears: false, min: 0, max: 100};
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
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setMoveWholePath(false);
    setDraftPoints([]);
    setDraftBranchMeta(null);
    setTool('select');
    setZoom(1);
    setPan({x: 0, y: 0});
    setSimPlaying(false);
    setEraPopoverOpen(false);
  }, [activeMap?.id]);

  // Reset simValue to start when map changes
  useEffect(() => {
    setSimValue(timeRange.min);
  }, [activeMap?.id]);

  const updateMap = useCallback(
    (updater: (m: StoryMap) => StoryMap) => {
      if (!activeMap) return;
      const now = new Date().toISOString();
      onChangeMaps(maps.map((m) => (m.id === activeMap.id ? {...updater(m), updatedAt: now} : m)));
    },
    [activeMap, maps, onChangeMaps]
  );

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

  // Global Pointer Listeners for locations, tokens, path waypoints, whole-path moves & map pan
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (drag) {
        const pt = clientToPercent(e.clientX, e.clientY);
        if (!pt) return;
        suppressMapClickRef.current = true;

        if (drag.kind === 'location') {
          updateMapRef.current((m) => ({
            ...m,
            locations: m.locations.map((loc) =>
              loc.id === drag.id ? {...loc, x: pt.x, y: pt.y} : loc
            ),
          }));
        } else if (drag.kind === 'token') {
          updateMapRef.current((m) => ({
            ...m,
            tokens: m.tokens.map((tk) => (tk.id === drag.id ? {...tk, x: pt.x, y: pt.y} : tk)),
          }));
        } else if (drag.kind === 'waypoint') {
          updateMapRef.current((m) => ({
            ...m,
            paths: m.paths.map((p) =>
              p.id === drag.pathId
                ? {
                    ...p,
                    points: p.points.map((wp, idx) =>
                      idx === drag.pointIndex ? {...wp, x: pt.x, y: pt.y} : wp
                    ),
                  }
                : p
            ),
          }));
        } else if (drag.kind === 'wholePath') {
          const dx = pt.x - drag.startPt.x;
          const dy = pt.y - drag.startPt.y;
          updateMapRef.current((m) => ({
            ...m,
            paths: m.paths.map((p) =>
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
            ),
          }));
        }
        return;
      }

      if (panDragRef.current) {
        const p = panDragRef.current;
        const dx = e.clientX - p.startX;
        const dy = e.clientY - p.startY;
        if (Math.hypot(dx, dy) > 3) suppressMapClickRef.current = true;
        setPan({x: p.origX + dx, y: p.origY + dy});
      }
    };

    const handleUp = () => {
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
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [clientToPercent]);

  // Smooth simultaneous playback loop across all paths
  useEffect(() => {
    if (!simPlaying || !activeMap || activeMap.paths.length === 0) {
      if (simRafRef.current !== null) {
        window.cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
      return;
    }

    simLastTimeRef.current = performance.now();
    const span = Math.max(1, timeRange.max - timeRange.min);
    const baseDurationMs = 9000 / simSpeed;

    const tick = (now: number) => {
      const dt = now - simLastTimeRef.current;
      simLastTimeRef.current = now;
      setSimValue((prev) => {
        const next = prev + (dt / baseDurationMs) * span;
        if (next >= timeRange.max) {
          setSimPlaying(false);
          return timeRange.max;
        }
        return next;
      });
      simRafRef.current = window.requestAnimationFrame(tick);
    };

    simRafRef.current = window.requestAnimationFrame(tick);
    return () => {
      if (simRafRef.current !== null) {
        window.cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
    };
  }, [simPlaying, activeMap, timeRange.min, timeRange.max, simSpeed]);

  const handleUploadMap = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await resizeWallpaperToDataUrl(file);
      const now = new Date().toISOString();
      const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'New Map';
      const newMap: StoryMap = {
        id: generateId('map'),
        name: baseName,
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
      onNotice(`Uploaded "${baseName}".`);
    } catch (err) {
      onNotice(err instanceof Error ? err.message : 'Could not upload map.', 'error');
    }
  };

  const handleAddStarterMap = () => {
    const starter = createStarterMap('World Map');
    onChangeMaps([starter, ...maps]);
    onSelectMap(starter.id);
    onNotice('Added starter parchment world map.');
  };

  const handleMapClick = (e: React.MouseEvent) => {
    if (!activeMap || suppressMapClickRef.current) return;
    const pt = clientToPercent(e.clientX, e.clientY);
    if (!pt) return;

    if (tool === 'location') {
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
      setSelectedTokenId(null);
      setSelectedPathId(null);
      setSelectedWaypointIdx(null);
      setTool('select');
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
      setSelectedPathId(null);
      setSelectedWaypointIdx(null);
      setTool('select');
      return;
    }

    if (tool === 'path') {
      setDraftPoints((prev) => [...prev, pt]);
      return;
    }

    setSelectedLocId(null);
    setSelectedTokenId(null);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setMoveWholePath(false);
    setEraPopoverOpen(false);
  };

  const handleFinishPath = () => {
    if (!activeMap || draftPoints.length < 2) {
      setDraftPoints([]);
      setDraftBranchMeta(null);
      setTool('select');
      return;
    }
    const branch = draftBranchMeta;
    const newPath: MapJourneyPath = {
      id: generateId('path'),
      name: branch ? `${branch.parentName} Branch` : `Journey ${activeMap.paths.length + 1}`,
      color: branch
        ? branch.color
        : COLOR_SWATCHES[activeMap.paths.length % COLOR_SWATCHES.length],
      dashed: true,
      travelerIds: pendingTokenCharId ? [pendingTokenCharId] : [],
      parentPathId: branch?.parentPathId,
      parentPointIndex: branch?.parentPointIndex,
      points: draftPoints,
      notes: '',
    };
    updateMap((m) => ({...m, paths: [...m.paths, newPath]}));
    setDraftPoints([]);
    setDraftBranchMeta(null);
    setSelectedPathId(newPath.id);
    setSelectedWaypointIdx(null);
    setSelectedLocId(null);
    setSelectedTokenId(null);
    setTool('select');
    onNotice(`Saved "${newPath.name}". Drag dots to reshape or add years!`);
  };

  const handleStartBranch = (path: MapJourneyPath, wpIdx: number) => {
    const wp = path.points[wpIdx];
    if (!wp) return;
    const nextColor =
      COLOR_SWATCHES[(COLOR_SWATCHES.indexOf(path.color) + 2) % COLOR_SWATCHES.length];
    setDraftBranchMeta({
      parentPathId: path.id,
      parentPointIndex: wpIdx,
      color: nextColor,
      parentName: path.name,
    });
    setDraftPoints([{x: wp.x, y: wp.y, year: wp.year, label: wp.label}]);
    setSelectedPathId(null);
    setSelectedWaypointIdx(null);
    setTool('path');
    onNotice('Click on the map to draw where the split-off group travels.');
  };

  const handleInsertMidpoint = (pathId: string, afterIdx: number) => {
    updateMap((m) => ({
      ...m,
      paths: m.paths.map((p) => {
        if (p.id !== pathId) return p;
        const a = p.points[afterIdx];
        const b = p.points[afterIdx + 1];
        if (!a || !b) return p;
        const mid: MapJourneyPoint = {
          x: Number(((a.x + b.x) / 2).toFixed(2)),
          y: Number(((a.y + b.y) / 2).toFixed(2)),
          year:
            typeof a.year === 'number' && typeof b.year === 'number'
              ? Math.round((a.year + b.year) / 2)
              : undefined,
        };
        const nextPts = [...p.points];
        nextPts.splice(afterIdx + 1, 0, mid);
        return {...p, points: nextPts};
      }),
    }));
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
  const selectedToken = activeMap?.tokens.find((t) => t.id === selectedTokenId) ?? null;
  const selectedTokenChar = selectedToken ? characterMap.get(selectedToken.characterId) : undefined;
  const selectedPath = activeMap?.paths.find((p) => p.id === selectedPathId) ?? null;
  const selectedWaypoint =
    selectedPath && selectedWaypointIdx !== null
      ? selectedPath.points[selectedWaypointIdx] ?? null
      : null;

  // Live animated positions for ALL paths at current scrubber value
  const activeMarkers = useMemo(() => {
    if (!activeMap || activeMap.paths.length === 0) return [];
    const showAlways = simPlaying || simValue > timeRange.min;
    if (!showAlways) return [];
    return activeMap.paths
      .map((path) => {
        const sample = samplePathAtTime(path, simValue, timeRange.useYears);
        if (!sample) return null;
        const travelers = getPathTravelers(path)
          .map((cid) => characterMap.get(cid))
          .filter((c): c is CharacterProfile => Boolean(c));
        return {path, sample, travelers};
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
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
              onClick={handleAddStarterMap}
              className="glass-btn px-3.5 py-2 text-xs font-medium"
            >
              <MapIcon className="h-3.5 w-3.5" />
              Starter Map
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
                  onClick={handleAddStarterMap}
                  className="glass-btn px-4 py-2 text-sm font-medium"
                >
                  Use Starter Map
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

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
            {(
              [
                {id: 'select', label: 'Select', Icon: MousePointer2},
                {id: 'location', label: 'Pin', Icon: MapPin},
                {id: 'token', label: 'Character', Icon: UserPlus},
                {id: 'path', label: 'New Path', Icon: Route},
              ] as const
            ).map(({id, label, Icon}) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTool(id);
                  if (id !== 'path') {
                    setDraftPoints([]);
                    setDraftBranchMeta(null);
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
          </div>

          <div className="hidden items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 md:flex dark:bg-white/[0.08]">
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
          </div>
        </div>

        {/* Minimal Context Strip */}
        {tool === 'location' && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
            <span>Tap map to drop pin:</span>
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
          </div>
        )}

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

        {tool === 'path' && (
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-300">
            <span>
              {draftBranchMeta
                ? `Drawing branch from ${draftBranchMeta.parentName} (${draftPoints.length} pts)`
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
                onClick={handleFinishPath}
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
            className="block max-h-[calc(100vh-205px)] max-w-full rounded-xl object-contain"
          />

          {/* SVG Paths Overlay */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {activeMap.paths.map((path) => {
              if (path.points.length < 2) return null;
              const pointsAttr = path.points.map((p) => `${p.x},${p.y}`).join(' ');
              const isSel = selectedPathId === path.id;
              return (
                <g key={path.id} className="pointer-events-auto cursor-pointer" data-map-interactive>
                  <polyline
                    points={pointsAttr}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={3.4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    onPointerDown={(e) => {
                      if (tool !== 'select' || !moveWholePath || !isSel) return;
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
                      e.stopPropagation();
                      if (suppressMapClickRef.current) return;
                      setSelectedPathId(path.id);
                      setSelectedWaypointIdx(null);
                      setSelectedLocId(null);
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
                    {(hasYear || pt.label) && (
                      <span className="pointer-events-none absolute -top-6 whitespace-nowrap rounded-md bg-zinc-950/85 px-1.5 py-0.5 text-[9.5px] font-semibold text-white shadow">
                        {pt.label ? `${pt.label}` : ''}
                        {pt.label && hasYear ? ' · ' : ''}
                        {hasYear
                          ? formatWorldYear(
                              pt.year!,
                              activeMap.eraBeforeLabel,
                              activeMap.eraAfterLabel
                            )
                          : ''}
                      </span>
                    )}
                  </button>
                );
              })}
            </>
          )}

          {/* Key Location Pins */}
          {activeMap.locations.map((loc) => {
            const isSel = selectedLocId === loc.id;
            return (
              <button
                key={loc.id}
                type="button"
                data-map-interactive
                onPointerDown={(e) => {
                  if (tool !== 'select') return;
                  e.stopPropagation();
                  e.preventDefault();
                  dragRef.current = {kind: 'location', id: loc.id};
                  setSelectedLocId(loc.id);
                  setSelectedTokenId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedLocId(loc.id);
                  setSelectedTokenId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                title={`${loc.name}${loc.kind ? ` (${loc.kind})` : ''}`}
                style={{left: `${loc.x}%`, top: `${loc.y}%`, touchAction: 'none'}}
                className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${
                  tool === 'select' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full border-2 border-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-transform ${
                    isSel ? 'scale-125 ring-2 ring-white/80' : 'group-hover:scale-115'
                  }`}
                  style={{backgroundColor: loc.color}}
                />
                <span className="mt-1 whitespace-nowrap rounded-md bg-zinc-950/78 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow backdrop-blur-sm">
                  {loc.name}
                </span>
              </button>
            );
          })}

          {/* Static Character Tokens */}
          {activeMap.tokens.map((tk) => {
            const char = characterMap.get(tk.characterId);
            if (!char) return null;
            const isSel = selectedTokenId === tk.id;
            return (
              <button
                key={tk.id}
                type="button"
                data-map-interactive
                onPointerDown={(e) => {
                  if (tool !== 'select') return;
                  e.stopPropagation();
                  e.preventDefault();
                  dragRef.current = {kind: 'token', id: tk.id};
                  setSelectedTokenId(tk.id);
                  setSelectedLocId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedTokenId(tk.id);
                  setSelectedLocId(null);
                  setSelectedPathId(null);
                  setSelectedWaypointIdx(null);
                }}
                title={char.name}
                style={{left: `${tk.x}%`, top: `${tk.y}%`, touchAction: 'none'}}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_4px_14px_rgba(0,0,0,0.5)] transition-transform ${
                  isSel ? 'scale-115 ring-2 ring-[#007AFF]' : 'hover:scale-110'
                } ${tool === 'select' ? 'cursor-grab active:cursor-grabbing' : ''}`}
              >
                <CharacterAvatar
                  name={char.name}
                  avatarUrl={char.avatarUrl}
                  accentColor={char.accentColor}
                  className="h-8 w-8 rounded-full"
                  textClassName="text-[10px]"
                />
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
              {sample.active && (
                <span className="mt-0.5 whitespace-nowrap rounded bg-zinc-950/80 px-1 py-0.5 text-[9px] font-medium text-white shadow">
                  {path.name}
                </span>
              )}
            </div>
          ))}
        </div>

        {/* Floating Bottom Scrubber Bar for ALL Journeys Across the Years */}
        {activeMap.paths.length > 0 && (
          <div
            data-map-interactive
            className="absolute bottom-3 left-1/2 z-30 flex w-[min(94%,640px)] -translate-x-1/2 flex-col gap-2"
          >
            {/* Compact Era Label Editor Popover */}
            {eraPopoverOpen && (
              <div className="ml-auto w-72 rounded-2xl border border-white/60 bg-white/94 p-3 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                    Era Labels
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
            <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white/90 px-3 py-1.5 shadow-[0_14px_34px_-12px_rgba(15,23,42,0.38)] backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/90">
              <button
                type="button"
                onClick={() => {
                  if (simValue >= timeRange.max) setSimValue(timeRange.min);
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
                  setSimValue(timeRange.min);
                }}
                aria-label="Reset journeys"
                className="glass-icon-btn h-6 w-6 shrink-0"
              >
                <Square className="h-2.5 w-2.5" />
              </button>

              <span className="min-w-[66px] text-center text-[11.5px] font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                {timeRange.useYears
                  ? formatWorldYear(simValue, activeMap.eraBeforeLabel, activeMap.eraAfterLabel)
                  : `${Math.round(simValue)}%`}
              </span>

              <input
                type="range"
                min={timeRange.min}
                max={timeRange.max}
                step={timeRange.useYears ? Math.max(1, (timeRange.max - timeRange.min) / 200) : 0.5}
                value={simValue}
                onChange={(e) => {
                  setSimPlaying(false);
                  setSimValue(Number(e.target.value));
                }}
                aria-label="Journey timeline scrubber"
                className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-zinc-900/15 accent-[#007AFF] dark:bg-white/18 dark:accent-[#5AC8FA]"
              />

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
                title="Customize era labels"
                aria-label="Era label settings"
                className="glass-icon-btn h-6 w-6 shrink-0"
              >
                <Settings2 className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}

        {/* Selected Location Inspector */}
        {selectedLoc && (
          <div
            data-map-interactive
            className="absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/94 p-3.5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95"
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

        {/* Selected Token Inspector */}
        {selectedToken && selectedTokenChar && (
          <div
            data-map-interactive
            className="absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/94 p-3.5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <CharacterAvatar
                  name={selectedTokenChar.name}
                  avatarUrl={selectedTokenChar.avatarUrl}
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
            className="absolute right-3 top-3 z-20 max-h-[calc(100%-96px)] w-72 overflow-y-auto rounded-2xl border border-white/60 bg-white/94 p-3.5 shadow-2xl backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95"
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

              {/* Multiple Travelers Selector */}
              {characters.length > 0 && (
                <div>
                  <span className="mb-1 block text-[10.5px] font-medium text-zinc-500">
                    Travelers ({getPathTravelers(selectedPath).length})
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

              {/* Selected Waypoint Year / Label / Branch Section */}
              {selectedWaypoint && selectedWaypointIdx !== null ? (
                <div className="space-y-2 rounded-xl bg-zinc-900/[0.05] p-2.5 dark:bg-white/[0.07]">
                  <div className="flex items-center justify-between text-[10.5px] font-semibold text-zinc-600 dark:text-zinc-300">
                    <span>Stop #{selectedWaypointIdx + 1}</span>
                    {selectedPath.points.length > 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          updateMap((m) => ({
                            ...m,
                            paths: m.paths.map((p) =>
                              p.id === selectedPath.id
                                ? {...p, points: p.points.filter((_, i) => i !== selectedWaypointIdx)}
                                : p
                            ),
                          }));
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
                        updateMap((m) => ({
                          ...m,
                          paths: m.paths.map((p) =>
                            p.id === selectedPath.id
                              ? {
                                  ...p,
                                  points: p.points.map((wp, i) =>
                                    i === selectedWaypointIdx
                                      ? {...wp, year: Number.isFinite(yr) ? yr : undefined}
                                      : wp
                                  ),
                                }
                              : p
                          ),
                        }));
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
                  Drag dots to reshape, click + to add a bend, or tap any dot to set its year or split a branch.
                </p>
              )}

              <div className="flex gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() =>
                    onAddEventToTimeline({
                      title: selectedPath.name,
                      dateLabel:
                        typeof selectedPath.points[0]?.year === 'number'
                          ? formatWorldYear(
                              selectedPath.points[0].year,
                              activeMap.eraBeforeLabel,
                              activeMap.eraAfterLabel
                            )
                          : undefined,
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
                      paths: m.paths.filter((p) => p.id !== selectedPath.id),
                    }));
                    setSelectedPathId(null);
                    setSelectedWaypointIdx(null);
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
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
            className="w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/95 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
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
    </div>
  );
}
