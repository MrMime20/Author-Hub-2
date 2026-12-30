import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  CalendarDays,
  Columns3,
  Copy,
  Download,
  Eye,
  FileText,
  GitBranch,
  GripVertical,
  Info,
  List,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {CharacterProfile, StoryMap, Timeline, TimelineEvent, WorldCalendar} from '../types.ts';
import {compareCalendarDates, resolveCalendarDate} from '../utils/calendar.ts';
import {generateId, type FlatNoteRef} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';
import {
  TimelineEventModal,
  TimelineMetaModal,
  type SimpleEventDraft,
} from './TimelineModal.tsx';

interface TimelineWorkspaceProps {
  projectTitle: string;
  timelines: Timeline[];
  activeTimelineId: string | null;
  characters: CharacterProfile[];
  bookNotes?: FlatNoteRef[];
  maps?: StoryMap[];
  calendars?: WorldCalendar[];
  highlightedEventId: string | null;
  onClearHighlightedEvent: () => void;
  onSelectTimeline: (id: string) => void;
  onChangeTimelines: (next: Timeline[]) => void;
  onCreateTimeline: () => void;
  onDuplicateTimeline: (timeline: Timeline) => void;
  onDeleteTimeline: (timeline: Timeline) => void;
  onOpenCharacter: (characterId: string) => void;
  onOpenNote?: (noteId: string) => void;
  onOpenMap?: (mapId: string) => void;
  onOpenMapEvent?: (mapId: string, eventId: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

interface RowMetrics {
  id: string;
  top: number;
  height: number;
  step: number;
}

interface DragState {
  eventId: string;
  pointerX: number;
  pointerY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
  destIndex: number;
  originIndex: number;
  rowMetrics: RowMetrics[];
  dragStep: number;
}

export function TimelineWorkspace({
  timelines,
  activeTimelineId,
  characters,
  bookNotes = [],
  maps = [],
  calendars = [],
  highlightedEventId,
  onClearHighlightedEvent,
  onSelectTimeline,
  onChangeTimelines,
  onCreateTimeline,
  onDuplicateTimeline,
  onDeleteTimeline,
  onOpenCharacter,
  onOpenNote,
  onOpenMap,
  onOpenMapEvent,
  onNotice,
}: TimelineWorkspaceProps) {
  const [query, setQuery] = useState('');
  const [characterFilter, setCharacterFilter] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'list' | 'swimlanes'>('list');
  const [swimlaneMode, setSwimlaneMode] = useState<'characters' | 'places'>('characters');
  const [showEmptyLanes, setShowEmptyLanes] = useState(false);
  const [focusedLaneId, setFocusedLaneId] = useState<string | null>(null);
  const [swimlaneHelpOpen, setSwimlaneHelpOpen] = useState(true);
  const [timelineZoom, setTimelineZoom] = useState(1);
  const [swimDragEventId, setSwimDragEventId] = useState<string | null>(null);
  const [swimDropEventId, setSwimDropEventId] = useState<string | null>(null);
  const [editingDateEventId, setEditingDateEventId] = useState<string | null>(null);
  const [dateDraft, setDateDraft] = useState('');
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [eventModal, setEventModal] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    target: TimelineEvent | null;
    insertAtIndex: number | null;
  }>({open: false, mode: 'create', target: null, insertAtIndex: null});
  const [metaModalOpen, setMetaModalOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const eventRefs = useRef<Map<string, HTMLElement>>(new Map());
  const dragRef = useRef<DragState | null>(null);
  const pendingDragRef = useRef<{
    eventId: string;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
    width: number;
    height: number;
    originIndex: number;
  } | null>(null);
  const startScrollTopRef = useRef(0);
  const suppressClickRef = useRef(false);
  const autoScrollRafRef = useRef<number | null>(null);

  const activeTimeline = useMemo(
    () => timelines.find((t) => t.id === activeTimelineId) ?? timelines[0] ?? null,
    [timelines, activeTimelineId]
  );

  const characterMap = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  const noteMap = useMemo(() => new Map(bookNotes.map((n) => [n.id, n])), [bookNotes]);
  const mapById = useMemo(() => new Map(maps.map((m) => [m.id, m])), [maps]);

  useEffect(() => {
    setCharacterFilter('All');
    setQuery('');
  }, [activeTimeline?.id]);

  // Smooth scroll & highlight when jumping from a character profile
  useEffect(() => {
    if (!highlightedEventId || !activeTimeline) return;
    const scrollTimer = window.setTimeout(() => {
      eventRefs.current.get(highlightedEventId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
    const clearTimer = window.setTimeout(() => {
      onClearHighlightedEvent();
    }, 2800);
    return () => {
      window.clearTimeout(scrollTimer);
      window.clearTimeout(clearTimer);
    };
  }, [highlightedEventId, activeTimeline?.id, onClearHighlightedEvent]);

  const updateTimeline = useCallback(
    (updater: (tl: Timeline) => Timeline) => {
      if (!activeTimeline) return;
      const now = new Date().toISOString();
      onChangeTimelines(
        timelines.map((tl) =>
          tl.id === activeTimeline.id ? {...updater(tl), updatedAt: now} : tl
        )
      );
    },
    [activeTimeline, timelines, onChangeTimelines]
  );

  const allEvents = activeTimeline?.events ?? [];

  const visibleEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allEvents.filter((ev) => {
      if (characterFilter !== 'All' && !ev.characterIds.includes(characterFilter)) return false;
      if (!q) return true;
      const charMatch = ev.characterIds.some((cid) =>
        (characterMap.get(cid)?.name ?? '').toLowerCase().includes(q)
      );
      return (
        ev.title.toLowerCase().includes(q) ||
        (ev.dateLabel ?? '').toLowerCase().includes(q) ||
        (ev.summary ?? '').toLowerCase().includes(q) ||
        (ev.notes ?? '').toLowerCase().includes(q) ||
        charMatch
      );
    });
  }, [allEvents, query, characterFilter, characterMap]);

  const hasFilter = query.trim().length > 0 || characterFilter !== 'All';
  const dragDisabled = hasFilter;

  const swimlaneData = useMemo(() => {
    if (viewMode !== 'swimlanes' || visibleEvents.length === 0) return null;

    type LaneRow = {
      id: string;
      label: string;
      sublabel?: string;
      accent: string;
      char?: CharacterProfile;
      mapId?: string;
      pinId?: string;
      presentIndices: number[];
      firstIdx: number;
      lastIdx: number;
      maxGap: number;
    };

    const buildLane = (
      base: Omit<LaneRow, 'presentIndices' | 'firstIdx' | 'lastIdx' | 'maxGap'>,
      matcher: (ev: TimelineEvent) => boolean
    ): LaneRow => {
      const presentIndices: number[] = [];
      visibleEvents.forEach((ev, idx) => {
        if (matcher(ev)) presentIndices.push(idx);
      });
      let maxGap = 0;
      for (let i = 1; i < presentIndices.length; i++) {
        const gap = presentIndices[i] - presentIndices[i - 1] - 1;
        if (gap > maxGap) maxGap = gap;
      }
      return {
        ...base,
        presentIndices,
        firstIdx: presentIndices.length > 0 ? presentIndices[0] : -1,
        lastIdx: presentIndices.length > 0 ? presentIndices[presentIndices.length - 1] : -1,
        maxGap,
      };
    };

    const lanes: LaneRow[] = [];
    if (swimlaneMode === 'characters') {
      for (const c of characters) {
        const lane = buildLane(
          {
            id: c.id,
            label: c.name,
            sublabel: c.role || undefined,
            accent: c.accentColor || '#007AFF',
            char: c,
          },
          (ev) => ev.characterIds.includes(c.id)
        );
        if (lane.presentIndices.length > 0 || showEmptyLanes) lanes.push(lane);
      }
      const unassigned = buildLane(
        {
          id: '__none__',
          label: 'Unassigned',
          sublabel: 'No characters linked',
          accent: '#71717a',
        },
        (ev) => ev.characterIds.length === 0
      );
      if (unassigned.presentIndices.length > 0) lanes.push(unassigned);
    } else {
      for (const mp of maps) {
        for (const loc of mp.locations) {
          const lane = buildLane(
            {
              id: `pin:${mp.id}:${loc.id}`,
              label: loc.name,
              sublabel: mp.name,
              accent: loc.color || '#10b981',
              mapId: mp.id,
              pinId: loc.id,
            },
            (ev) => ev.linkedMapId === mp.id && ev.linkedPinId === loc.id
          );
          if (lane.presentIndices.length > 0 || showEmptyLanes) lanes.push(lane);
        }
        const mapOnly = buildLane(
          {
            id: `map:${mp.id}`,
            label: mp.name,
            sublabel: 'Map-wide (no pin)',
            accent: '#059669',
            mapId: mp.id,
          },
          (ev) => ev.linkedMapId === mp.id && !ev.linkedPinId
        );
        if (mapOnly.presentIndices.length > 0 || (mp.locations.length === 0 && showEmptyLanes)) {
          lanes.push(mapOnly);
        }
      }
      const unlocated = buildLane(
        {
          id: '__unlocated__',
          label: 'No Location',
          sublabel: 'Unlinked from maps',
          accent: '#71717a',
        },
        (ev) => !ev.linkedMapId
      );
      if (unlocated.presentIndices.length > 0) lanes.push(unlocated);
    }

    const totalGaps = lanes.filter((l) => l.id !== '__none__' && l.id !== '__unlocated__' && l.maxGap >= 2).length;
    return {lanes, totalGaps};
  }, [viewMode, visibleEvents, swimlaneMode, characters, maps, showEmptyLanes]);

  const toggleLaneAssignment = useCallback(
    (laneId: string, eventId: string, assign: boolean, mapId?: string, pinId?: string) => {
      const now = new Date().toISOString();
      updateTimeline((tl) => ({
        ...tl,
        events: tl.events.map((ev) => {
          if (ev.id !== eventId) return ev;
          if (laneId === '__none__' || laneId === '__unlocated__') return ev;
          if (swimlaneMode === 'characters') {
            const exists = ev.characterIds.includes(laneId);
            const nextChars = assign
              ? exists
                ? ev.characterIds
                : [...ev.characterIds, laneId]
              : ev.characterIds.filter((id) => id !== laneId);
            return {...ev, characterIds: nextChars, updatedAt: now};
          }
          if (assign) {
            return {
              ...ev,
              linkedMapId: mapId,
              linkedPinId: pinId,
              updatedAt: now,
            };
          }
          return {
            ...ev,
            linkedMapId: undefined,
            linkedPinId: undefined,
            updatedAt: now,
          };
        }),
      }));
    },
    [swimlaneMode, updateTimeline]
  );

  const snapshotRowMetrics = useCallback((): RowMetrics[] => {
    const raw = allEvents.map((ev) => {
      const el = rowRefs.current.get(ev.id);
      const rect = el?.getBoundingClientRect();
      return {
        id: ev.id,
        top: rect?.top ?? 0,
        height: rect?.height ?? 88,
      };
    });
    return raw.map((item, i) => ({
      ...item,
      step:
        i < raw.length - 1
          ? Math.max(40, raw[i + 1].top - item.top)
          : item.height + 24,
    }));
  }, [allEvents]);

  const computeDestIndexFromSnapshot = useCallback(
    (clientY: number, metrics: RowMetrics[], originIndex: number): number => {
      const scrollDelta = (scrollRef.current?.scrollTop ?? 0) - startScrollTopRef.current;
      const y = clientY + scrollDelta;
      // Count how many other items have their center above the cursor
      let dest = originIndex;
      if (metrics.length === 0) return originIndex;

      let insertIdx = metrics.length;
      for (let i = 0; i < metrics.length; i++) {
        if (y < metrics[i].top + metrics[i].height * 0.5) {
          insertIdx = i;
          break;
        }
      }
      dest = insertIdx > originIndex ? insertIdx - 1 : insertIdx;
      return Math.max(0, Math.min(metrics.length - 1, dest));
    },
    []
  );

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      window.cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const commitReorder = useCallback(
    (eventId: string, destIndex: number) => {
      const originIndex = allEvents.findIndex((e) => e.id === eventId);
      if (originIndex === -1 || destIndex === originIndex) return;
      const next = [...allEvents];
      const [moved] = next.splice(originIndex, 1);
      next.splice(destIndex, 0, moved);
      updateTimeline((tl) => ({...tl, events: next}));
    },
    [allEvents, updateTimeline]
  );

  // Global pointer drag-and-drop listeners (silky-smooth GPU live shifting, zero jitter)
  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const pending = pendingDragRef.current;
      if (pending && !dragRef.current) {
        const dist = Math.hypot(e.clientX - pending.startX, e.clientY - pending.startY);
        if (dist < 2) return;
        const metrics = snapshotRowMetrics();
        const dragStep = metrics[pending.originIndex]?.step ?? pending.height + 24;
        startScrollTopRef.current = scrollRef.current?.scrollTop ?? 0;
        const initial: DragState = {
          eventId: pending.eventId,
          pointerX: e.clientX,
          pointerY: e.clientY,
          offsetX: pending.offsetX,
          offsetY: pending.offsetY,
          width: pending.width,
          height: pending.height,
          destIndex: computeDestIndexFromSnapshot(e.clientY, metrics, pending.originIndex),
          originIndex: pending.originIndex,
          rowMetrics: metrics,
          dragStep,
        };
        dragRef.current = initial;
        setDragState(initial);
        suppressClickRef.current = true;
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
      }

      const active = dragRef.current;
      if (!active) return;

      const destIndex = computeDestIndexFromSnapshot(
        e.clientY,
        active.rowMetrics,
        active.originIndex
      );
      const updated: DragState = {
        ...active,
        pointerX: e.clientX,
        pointerY: e.clientY,
        destIndex,
      };
      dragRef.current = updated;
      setDragState(updated);

      // Gentle auto-scroll near top/bottom of timeline viewport
      const container = scrollRef.current;
      if (container) {
        const rect = container.getBoundingClientRect();
        const edge = 76;
        let delta = 0;
        if (e.clientY < rect.top + edge) {
          delta = -Math.ceil(((rect.top + edge - e.clientY) / edge) * 14);
        } else if (e.clientY > rect.bottom - edge) {
          delta = Math.ceil(((e.clientY - (rect.bottom - edge)) / edge) * 14);
        }
        stopAutoScroll();
        if (delta !== 0) {
          const step = () => {
            container.scrollTop += delta;
            if (dragRef.current) {
              const nextIdx = computeDestIndexFromSnapshot(
                dragRef.current.pointerY,
                dragRef.current.rowMetrics,
                dragRef.current.originIndex
              );
              if (nextIdx !== dragRef.current.destIndex) {
                const nextState = {...dragRef.current, destIndex: nextIdx};
                dragRef.current = nextState;
                setDragState(nextState);
              }
              autoScrollRafRef.current = window.requestAnimationFrame(step);
            }
          };
          autoScrollRafRef.current = window.requestAnimationFrame(step);
        }
      }
    };

    const handlePointerUp = () => {
      stopAutoScroll();
      pendingDragRef.current = null;
      const active = dragRef.current;
      if (!active) return;
      dragRef.current = null;
      setDragState(null);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      commitReorder(active.eventId, active.destIndex);
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      stopAutoScroll();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };
  }, [snapshotRowMetrics, computeDestIndexFromSnapshot, commitReorder, stopAutoScroll]);

  const startEventPointerDrag = (
    e: React.PointerEvent,
    eventId: string,
    index: number
  ) => {
    if (dragDisabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const cardEl = eventRefs.current.get(eventId);
    if (!cardEl) return;
    const rect = cardEl.getBoundingClientRect();
    pendingDragRef.current = {
      eventId,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      height: rect.height,
      originIndex: index,
    };
  };

  // --- CRUD ---
  const handleSaveEvent = (draft: SimpleEventDraft) => {
    if (!activeTimeline) return;
    const now = new Date().toISOString();
    if (eventModal.mode === 'edit' && eventModal.target) {
      const targetId = eventModal.target.id;
      updateTimeline((tl) => ({
        ...tl,
        events: tl.events.map((ev) =>
          ev.id === targetId ? {...ev, ...draft, updatedAt: now} : ev
        ),
      }));
      onNotice(`Updated "${draft.title}".`);
    } else {
      const defaultPeriodId = activeTimeline.periods[0]?.id ?? 'default';
      const newEvent: TimelineEvent = {
        id: generateId('ev'),
        title: draft.title,
        dateLabel: draft.dateLabel,
        ...(draft.calendarDate ? {calendarDate: draft.calendarDate} : {}),
        summary: draft.summary,
        notes: draft.notes,
        color: draft.color,
        characterIds: draft.characterIds,
        linkedNoteId: draft.linkedNoteId,
        linkedMapId: draft.linkedMapId,
        linkedPinId: draft.linkedPinId,
        periodId: defaultPeriodId,
        labels: [],
        connectedEventIds: [],
        createdAt: now,
        updatedAt: now,
      };
      updateTimeline((tl) => {
        const next = [...tl.events];
        if (
          eventModal.insertAtIndex !== null &&
          eventModal.insertAtIndex >= 0 &&
          eventModal.insertAtIndex <= next.length
        ) {
          next.splice(eventModal.insertAtIndex, 0, newEvent);
        } else {
          next.push(newEvent);
        }
        return {...tl, events: next};
      });
      onNotice(`Added "${draft.title}".`);
    }
    setEventModal({open: false, mode: 'create', target: null, insertAtIndex: null});
  };

  const handleDeleteEvent = (eventId: string) => {
    updateTimeline((tl) => ({
      ...tl,
      events: tl.events.filter((ev) => ev.id !== eventId),
    }));
    setEventModal({open: false, mode: 'create', target: null, insertAtIndex: null});
    onNotice('Event removed.');
  };

  const handleSaveTimelineMeta = (name: string, description: string) => {
    updateTimeline((tl) => ({...tl, name, description}));
    setMetaModalOpen(false);
    onNotice('Timeline updated.');
  };

  const draggedEvent = dragState
    ? allEvents.find((ev) => ev.id === dragState.eventId) ?? null
    : null;

  // --- Empty state if no timelines exist ---
  if (!activeTimeline) {
    return (
      <div className="animate-glass-note flex h-full flex-col items-center justify-center p-8 text-center">
        <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
          <GitBranch className="h-6 w-6" />
        </span>
        <h2
          className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
          style={{fontFamily: 'var(--font-display)'}}
        >
          No timelines yet
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
          Create a timeline to lay out your story events in order and link characters along the way.
        </p>
        <button
          type="button"
          onClick={onCreateTimeline}
          className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" />
          New Timeline
        </button>
      </div>
    );
  }

  return (
    <div className="animate-glass-note flex h-full min-h-0 flex-col overflow-hidden">
      {/* Clean single-row header */}
      <div className="shrink-0 border-b border-white/35 px-6 py-3.5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Timeline picker & actions */}
          <div className="flex min-w-0 items-center gap-2">
            <select
              value={activeTimeline.id}
              onChange={(e) => onSelectTimeline(e.target.value)}
              aria-label="Choose timeline"
              className="glass-input max-w-[240px] cursor-pointer py-1.5 pl-3 pr-7 text-sm font-semibold text-zinc-900 outline-none dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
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

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onCreateTimeline}
                title="New timeline"
                aria-label="New timeline"
                className="glass-icon-btn h-7 w-7"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setMetaModalOpen(true)}
                title="Edit timeline name"
                aria-label="Edit timeline"
                className="glass-icon-btn h-7 w-7"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicateTimeline(activeTimeline)}
                title="Duplicate timeline"
                aria-label="Duplicate timeline"
                className="glass-icon-btn h-7 w-7"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              {timelines.length > 1 && (
                <button
                  type="button"
                  onClick={() => onDeleteTimeline(activeTimeline)}
                  title="Delete timeline"
                  aria-label="Delete timeline"
                  className="glass-icon-btn h-7 w-7 hover:!bg-red-500/20 hover:!text-red-600 dark:hover:!text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <span className="hidden text-xs text-zinc-500 tabular-nums md:inline dark:text-zinc-400">
              {allEvents.length} {allEvents.length === 1 ? 'event' : 'events'}
            </span>
          </div>

          {/* Search, character filter, primary Add Event */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-44">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500 dark:text-zinc-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search events..."
                aria-label="Search timeline events"
                className="glass-input w-full py-1.5 pl-8 pr-6 text-xs text-zinc-900 placeholder:text-zinc-500 outline-none dark:text-zinc-100 dark:placeholder:text-zinc-400"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="glass-icon-btn absolute right-1 top-1/2 h-5 w-5 -translate-y-1/2"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>

            {characters.length > 0 && (
              <select
                value={characterFilter}
                onChange={(e) => setCharacterFilter(e.target.value)}
                aria-label="Filter by character"
                className="glass-input cursor-pointer py-1.5 pl-3 pr-6 text-xs font-medium text-zinc-700 outline-none dark:text-zinc-200"
              >
                <option
                  value="All"
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  All characters
                </option>
                {characters.map((c) => (
                  <option
                    key={c.id}
                    value={c.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {c.name}
                  </option>
                ))}
              </select>
            )}

            {hasFilter && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCharacterFilter('All');
                }}
                className="text-xs font-medium text-[#007AFF] hover:underline dark:text-[#5AC8FA]"
              >
                Reset
              </button>
            )}

            {/* View toggle: List | Swimlanes */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-zinc-900/[0.06] p-0.5 dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                title="Vertical timeline list"
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  viewMode === 'list'
                    ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('swimlanes')}
                title="Horizontal character swimlanes"
                className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                  viewMode === 'swimlanes'
                    ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Swimlanes</span>
              </button>
            </div>

            {/* Zoom controls for Timeline / Era view */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-xl bg-zinc-900/[0.06] px-1 py-0.5 text-[11px] dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setTimelineZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                title="Zoom out timeline"
                aria-label="Zoom out timeline"
                className="rounded-md p-1 text-zinc-600 hover:bg-white/70 dark:text-zinc-300 dark:hover:bg-white/15"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setTimelineZoom(1)}
                title="Reset timeline zoom"
                className="min-w-[38px] text-center font-medium tabular-nums text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              >
                {Math.round(timelineZoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setTimelineZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
                title="Zoom in timeline"
                aria-label="Zoom in timeline"
                className="rounded-md p-1 text-zinc-600 hover:bg-white/70 dark:text-zinc-300 dark:hover:bg-white/15"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!activeTimeline || visibleEvents.length === 0) {
                  onNotice('Add at least one event before exporting.', 'error');
                  return;
                }
                const dark = document.documentElement.classList.contains('dark');
                const width = 1200;
                const rowH = 104;
                const topPad = 92;
                const bottomPad = 48;
                const height = Math.max(360, topPad + visibleEvents.length * rowH + bottomPad);
                const canvas = document.createElement('canvas');
                const scale = 2;
                canvas.width = width * scale;
                canvas.height = height * scale;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                ctx.scale(scale, scale);

                ctx.fillStyle = dark ? '#0f1116' : '#f7f8fb';
                ctx.fillRect(0, 0, width, height);

                ctx.fillStyle = dark ? '#f4f4f5' : '#18181b';
                ctx.font = '700 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                ctx.fillText(activeTimeline.name, 56, 50);
                ctx.fillStyle = dark ? '#a1a1aa' : '#64748b';
                ctx.font = '500 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                ctx.fillText(`${visibleEvents.length} ${visibleEvents.length === 1 ? 'event' : 'events'}`, 56, 72);

                const spineX = 210;
                ctx.strokeStyle = dark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(spineX, topPad + 20);
                ctx.lineTo(spineX, topPad + (visibleEvents.length - 1) * rowH + 40);
                ctx.stroke();

                visibleEvents.forEach((ev, idx) => {
                  const y = topPad + idx * rowH + 34;
                  // Date
                  ctx.fillStyle = dark ? '#a1a1aa' : '#52525b';
                  ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                  ctx.textAlign = 'right';
                  ctx.fillText((ev.dateLabel || '').slice(0, 20), spineX - 24, y + 4);

                  // Marker dot
                  ctx.fillStyle = ev.color;
                  ctx.beginPath();
                  ctx.arc(spineX, y, 8, 0, Math.PI * 2);
                  ctx.fill();

                  // Card
                  const cardX = spineX + 28;
                  const cardW = width - cardX - 56;
                  ctx.fillStyle = dark ? '#18181b' : '#ffffff';
                  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
                  ctx.lineWidth = 1.25;
                  ctx.beginPath();
                  ctx.roundRect(cardX, y - 30, cardW, 74, 16);
                  ctx.fill();
                  ctx.stroke();

                  // Accent stripe
                  ctx.fillStyle = ev.color;
                  ctx.beginPath();
                  ctx.roundRect(cardX, y - 30, 5, 74, [16, 0, 0, 16]);
                  ctx.fill();

                  ctx.textAlign = 'left';
                  ctx.fillStyle = dark ? '#f4f4f5' : '#18181b';
                  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                  ctx.fillText(ev.title.slice(0, 74), cardX + 20, y - 4);

                  if (ev.summary) {
                    ctx.fillStyle = dark ? '#a1a1aa' : '#52525b';
                    ctx.font = '400 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
                    ctx.fillText(ev.summary.replace(/\s+/g, ' ').slice(0, 108), cardX + 20, y + 18);
                  }
                });

                canvas.toBlob((blob) => {
                  if (!blob) return;
                  const slug = activeTimeline.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'timeline';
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
              }}
              title="Export timeline as PNG image"
              className="glass-btn px-2.5 py-1.5 text-xs font-medium"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">PNG</span>
            </button>

            {calendars.length > 0 &&
              activeTimeline.events.filter((e) => e.calendarDate).length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    updateTimeline((tl) => {
                      const next = [...tl.events];
                      next.sort((a, b) => {
                        if (a.calendarDate && b.calendarDate) {
                          return compareCalendarDates(calendars, a.calendarDate, b.calendarDate);
                        }
                        if (a.calendarDate) return -1;
                        if (b.calendarDate) return 1;
                        return 0;
                      });
                      return {...tl, events: next};
                    });
                    onNotice('Sorted timeline chronologically by calendar dates.');
                  }}
                  title="Sort events chronologically by their linked custom calendar dates"
                  className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span className="hidden xl:inline">Sort by Date</span>
                </button>
              )}

            <button
              type="button"
              onClick={() =>
                setEventModal({
                  open: true,
                  mode: 'create',
                  target: null,
                  insertAtIndex: null,
                })
              }
              className="glass-btn-primary px-4 py-1.5 text-xs font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Event
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Timeline Content (Vertical List OR Horizontal Interactive Swimlanes) */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto px-6 py-6">
        {viewMode === 'swimlanes' && visibleEvents.length > 0 && swimlaneData ? (
          <div key={`swim-${swimlaneMode}`} className="tab-content-fade space-y-3">
            {/* Swimlane utility & purpose bar */}
            <div className="sticky left-0 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-900/10 bg-white/75 px-3.5 py-2.5 dark:border-white/10 dark:bg-zinc-900/70">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-0.5 rounded-xl bg-zinc-900/[0.06] p-0.5 text-[11px] dark:bg-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => {
                      setSwimlaneMode('characters');
                      setFocusedLaneId(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                      swimlaneMode === 'characters'
                        ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Characters
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSwimlaneMode('places');
                      setFocusedLaneId(null);
                    }}
                    className={`rounded-lg px-2.5 py-1 font-medium transition-all ${
                      swimlaneMode === 'places'
                        ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                        : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white'
                    }`}
                  >
                    Places
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setShowEmptyLanes((v) => !v)}
                  className={`glass-btn px-2.5 py-1 text-[11px] font-medium ${
                    showEmptyLanes ? '!border-[#007AFF]/50 !text-[#0058B8] dark:!text-[#5AC8FA]' : ''
                  }`}
                  title="Show characters or locations with zero events yet"
                >
                  <Eye className="h-3 w-3" />
                  {showEmptyLanes ? 'Showing unused' : 'Show unused'}
                </button>

                {focusedLaneId && (
                  <button
                    type="button"
                    onClick={() => setFocusedLaneId(null)}
                    className="animate-chip-in glass-btn px-2.5 py-1 text-[11px] font-medium text-[#0058B8] dark:text-[#5AC8FA]"
                  >
                    <X className="h-3 w-3" />
                    Clear spotlight
                  </button>
                )}

                {swimlaneData.totalGaps > 0 && (
                  <span className="animate-chip-in rounded-full bg-amber-500/14 px-2.5 py-0.5 text-[10.5px] font-medium text-amber-800 dark:bg-amber-400/20 dark:text-amber-200">
                    {swimlaneData.totalGaps} {swimlaneData.totalGaps === 1 ? 'arc gap' : 'arc gaps'} (2+ skipped scenes)
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSwimlaneHelpOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-500 hover:text-[#0058B8] dark:text-zinc-400 dark:hover:text-[#5AC8FA]"
              >
                <Info className="h-3.5 w-3.5" />
                {swimlaneHelpOpen ? 'Hide guide' : 'What are swimlanes?'}
              </button>

              <div className="w-full panel-collapse" data-open={swimlaneHelpOpen ? 'true' : 'false'}>
                <div>
                  <p className="mt-1.5 rounded-xl bg-[#007AFF]/[0.06] px-3 py-2 text-[11.5px] leading-relaxed text-zinc-700 dark:bg-[#5AC8FA]/[0.09] dark:text-zinc-200">
                    <strong>Swimlanes map each {swimlaneMode === 'characters' ? 'character’s arc' : 'location’s scenes'} side by side</strong> so you can spot overlaps, overcrowded chapters, or long disappearances (marked <span className="font-semibold text-amber-700 dark:text-amber-300">Gap</span>). Hover any empty slot and click <strong>+ Assign</strong> to add, hover a card’s <strong>×</strong> to remove, click a row name to spotlight that lane, or drag column headers to reorder chronologically.
                  </p>
                </div>
              </div>
            </div>

            <div className="min-w-max rounded-2xl border border-zinc-900/10 bg-white/62 p-3 dark:border-white/10 dark:bg-zinc-950/48">
              {/* Column header strip */}
              <div className="mb-2 flex items-stretch gap-2">
                <div className="sticky left-0 z-20 flex w-48 shrink-0 items-center justify-between rounded-xl border border-zinc-900/8 bg-white/95 px-3 py-2 text-[10.5px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-white/10 dark:bg-zinc-900/95 dark:text-zinc-400">
                  <span>{swimlaneMode === 'characters' ? 'Character Arc' : 'Place / Pin'}</span>
                  <span className="tabular-nums opacity-70">{swimlaneData.lanes.length}</span>
                </div>
                {visibleEvents.map((ev, idx) => {
                  const colW = Math.round(196 * timelineZoom);
                  const isDrop = swimDropEventId === ev.id && swimDragEventId !== ev.id;
                  const isEditingDate = editingDateEventId === ev.id;
                  const countInScene =
                    swimlaneMode === 'characters'
                      ? ev.characterIds.length
                      : ev.linkedMapId
                        ? 1
                        : 0;
                  return (
                    <div
                      key={`hdr-${ev.id}`}
                      draggable={!isEditingDate}
                      onDragStart={() => setSwimDragEventId(ev.id)}
                      onDragOver={(e) => {
                        if (!swimDragEventId || swimDragEventId === ev.id) return;
                        e.preventDefault();
                        setSwimDropEventId(ev.id);
                      }}
                      onDragLeave={() => {
                        if (swimDropEventId === ev.id) setSwimDropEventId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (!swimDragEventId || swimDragEventId === ev.id) return;
                        updateTimeline((tl) => {
                          const next = [...tl.events];
                          const fromIdx = next.findIndex((x) => x.id === swimDragEventId);
                          const toIdx = next.findIndex((x) => x.id === ev.id);
                          if (fromIdx === -1 || toIdx === -1) return tl;
                          const [moved] = next.splice(fromIdx, 1);
                          next.splice(toIdx, 0, moved);
                          return {...tl, events: next};
                        });
                        setSwimDragEventId(null);
                        setSwimDropEventId(null);
                        onNotice('Reordered event on timeline.');
                      }}
                      onDragEnd={() => {
                        setSwimDragEventId(null);
                        setSwimDropEventId(null);
                      }}
                      style={{width: colW}}
                      title="Drag to reorder chronologically · Click date to edit"
                      className={`shrink-0 cursor-grab rounded-xl border px-2.5 py-1.5 text-center transition-all duration-200 active:cursor-grabbing ${
                        isDrop
                          ? 'animate-pulse-ring border-[#007AFF] bg-[#007AFF]/14 ring-2 ring-[#007AFF]/50'
                          : 'border-zinc-900/6 bg-zinc-900/[0.035] hover:bg-zinc-900/[0.075] dark:border-white/8 dark:bg-white/[0.045] dark:hover:bg-white/[0.09]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400 tabular-nums">
                        <span>#{idx + 1} · drag</span>
                        <span
                          className="rounded-full bg-zinc-900/[0.06] px-1.5 py-0.2 text-[9.5px] font-semibold text-zinc-600 dark:bg-white/[0.1] dark:text-zinc-300"
                          title={
                            swimlaneMode === 'characters'
                              ? `${countInScene} character${countInScene === 1 ? '' : 's'} assigned`
                              : countInScene > 0
                                ? 'Location linked'
                                : 'No location'
                          }
                        >
                          {swimlaneMode === 'characters' ? `${countInScene} in` : countInScene ? 'Set' : '—'}
                        </span>
                      </div>
                      {isEditingDate ? (
                        <input
                          autoFocus
                          value={dateDraft}
                          onChange={(e) => setDateDraft(e.target.value)}
                          onBlur={() => {
                            updateTimeline((tl) => ({
                              ...tl,
                              events: tl.events.map((x) =>
                                x.id === ev.id ? {...x, dateLabel: dateDraft.trim()} : x
                              ),
                            }));
                            setEditingDateEventId(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.target as HTMLInputElement).blur();
                            } else if (e.key === 'Escape') {
                              setEditingDateEventId(null);
                            }
                          }}
                          placeholder="Date label..."
                          className="mt-0.5 w-full rounded bg-white px-1.5 py-0.5 text-center text-[11px] font-medium text-zinc-900 outline-none ring-1 ring-[#007AFF] dark:bg-zinc-900 dark:text-zinc-50"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setDateDraft(ev.dateLabel ?? '');
                            setEditingDateEventId(ev.id);
                          }}
                          className="block w-full truncate text-[11px] font-semibold text-zinc-700 hover:text-[#007AFF] dark:text-zinc-200 dark:hover:text-[#5AC8FA]"
                        >
                          {ev.dateLabel || ev.title}
                        </button>
                      )}
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    setEventModal({
                      open: true,
                      mode: 'create',
                      target: null,
                      insertAtIndex: allEvents.length,
                    })
                  }
                  title="Add new event column"
                  className="flex w-11 shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-400/45 text-zinc-500 transition-all hover:border-[#007AFF] hover:bg-[#007AFF]/10 hover:text-[#007AFF] dark:border-white/20 dark:text-zinc-400 dark:hover:border-[#5AC8FA] dark:hover:text-[#5AC8FA]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              {/* Swimlane rows */}
              {swimlaneData.lanes.length === 0 ? (
                <div className="animate-fade-slide-up py-10 text-center text-xs text-zinc-500 dark:text-zinc-400">
                  No {swimlaneMode === 'characters' ? 'characters' : 'map locations'} linked yet. Turn on <strong>Show unused</strong> above to click and assign them.
                </div>
              ) : (
                <div className="space-y-2">
                  {swimlaneData.lanes.map((lane, laneIdx) => {
                    const isFocused = focusedLaneId === lane.id;
                    const isDimmed = Boolean(focusedLaneId) && !isFocused;
                    const isSpecial = lane.id === '__none__' || lane.id === '__unlocated__';
                    const hasGap = !isSpecial && lane.maxGap >= 2;
                    return (
                      <div
                        key={lane.id}
                        style={{animationDelay: `${Math.min(laneIdx, 10) * 32}ms`}}
                        className={`animate-swimlane-row flex items-stretch gap-2 transition-opacity duration-250 ${
                          isDimmed ? 'opacity-30 hover:opacity-80' : 'opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setFocusedLaneId((prev) => (prev === lane.id ? null : lane.id))}
                          onDoubleClick={() => {
                            if (lane.char) onOpenCharacter(lane.char.id);
                            else if (lane.mapId) onOpenMap?.(lane.mapId);
                          }}
                          title="Click to spotlight this lane · Double-click to open"
                          className={`sticky left-0 z-10 flex w-48 shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all duration-200 ${
                            isFocused
                              ? 'border-[#007AFF]/70 bg-white shadow-sm ring-2 ring-[#007AFF]/20 dark:border-[#5AC8FA]/70 dark:bg-zinc-900'
                              : 'border-zinc-900/10 bg-white/95 hover:border-[#007AFF]/40 dark:border-white/10 dark:bg-zinc-900/95 dark:hover:border-[#5AC8FA]/40'
                          }`}
                        >
                          {lane.char ? (
                            <CharacterAvatar
                              name={lane.char.name}
                              avatarUrl={lane.char.avatarUrl}
                              avatarFrame={lane.char.avatarFrame}
                              accentColor={lane.char.accentColor}
                              className="h-7 w-7 shrink-0 rounded-full"
                              textClassName="text-[9.5px]"
                            />
                          ) : (
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white"
                              style={{backgroundColor: lane.accent}}
                            >
                              <MapPin className="h-3 w-3" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1">
                              <span className="truncate text-xs font-semibold text-zinc-800 dark:text-zinc-100">
                                {lane.label}
                              </span>
                              {hasGap && (
                                <span
                                  className="shrink-0 rounded-full bg-amber-500/18 px-1.5 py-0.2 text-[9px] font-bold uppercase text-amber-800 dark:bg-amber-400/22 dark:text-amber-200"
                                  title={`Absent for ${lane.maxGap} consecutive events between appearances`}
                                >
                                  Gap
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[10px] text-zinc-500 tabular-nums dark:text-zinc-400">
                              {lane.presentIndices.length}{' '}
                              {lane.presentIndices.length === 1 ? 'scene' : 'scenes'}
                              {lane.sublabel ? ` · ${lane.sublabel}` : ''}
                            </div>
                          </div>
                        </button>

                        {visibleEvents.map((ev, evIdx) => {
                          const present =
                            lane.id === '__none__'
                              ? ev.characterIds.length === 0
                              : lane.id === '__unlocated__'
                                ? !ev.linkedMapId
                                : swimlaneMode === 'characters'
                                  ? ev.characterIds.includes(lane.id)
                                  : lane.pinId
                                    ? ev.linkedMapId === lane.mapId && ev.linkedPinId === lane.pinId
                                    : ev.linkedMapId === lane.mapId && !ev.linkedPinId;
                          const inArcSpan =
                            lane.firstIdx !== -1 &&
                            evIdx >= lane.firstIdx &&
                            evIdx <= lane.lastIdx;
                          const colW = Math.round(196 * timelineZoom);
                          return (
                            <div
                              key={`${lane.id}-${ev.id}`}
                              style={{width: colW}}
                              className="group/cell relative flex shrink-0 items-center justify-center"
                            >
                              {/* Continuous arc track connecting first -> last appearance */}
                              <div
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 transition-all duration-300"
                                style={{
                                  height: inArcSpan ? 3 : 1,
                                  backgroundColor: inArcSpan
                                    ? `${lane.accent}55`
                                    : undefined,
                                }}
                              >
                                {!inArcSpan && (
                                  <div className="h-full w-full bg-zinc-900/[0.06] dark:bg-white/[0.06]" />
                                )}
                              </div>

                              {present ? (
                                <div
                                  draggable
                                  onDragStart={() => setSwimDragEventId(ev.id)}
                                  onDragOver={(e) => {
                                    if (!swimDragEventId || swimDragEventId === ev.id) return;
                                    e.preventDefault();
                                    setSwimDropEventId(ev.id);
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    if (!swimDragEventId || swimDragEventId === ev.id) return;
                                    updateTimeline((tl) => {
                                      const next = [...tl.events];
                                      const fromIdx = next.findIndex((x) => x.id === swimDragEventId);
                                      const toIdx = next.findIndex((x) => x.id === ev.id);
                                      if (fromIdx === -1 || toIdx === -1) return tl;
                                      const [moved] = next.splice(fromIdx, 1);
                                      next.splice(toIdx, 0, moved);
                                      return {...tl, events: next};
                                    });
                                    setSwimDragEventId(null);
                                    setSwimDropEventId(null);
                                    onNotice('Reordered event on timeline.');
                                  }}
                                  onDragEnd={() => {
                                    setSwimDragEventId(null);
                                    setSwimDropEventId(null);
                                  }}
                                  style={{
                                    borderColor: `${ev.color}88`,
                                    animationDelay: `${Math.min(evIdx, 8) * 24}ms`,
                                  }}
                                  className="animate-swimlane-card perf-card group/card relative z-10 w-full cursor-pointer rounded-xl border bg-white/95 px-2.5 py-2 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md dark:bg-zinc-900/95"
                                  onClick={() =>
                                    setEventModal({
                                      open: true,
                                      mode: 'edit',
                                      target: ev,
                                      insertAtIndex: null,
                                    })
                                  }
                                >
                                  <div className="flex items-center justify-between gap-1.5">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                      <span
                                        className="h-2 w-2 shrink-0 rounded-full"
                                        style={{backgroundColor: ev.color}}
                                      />
                                      <span className="truncate text-[11.5px] font-semibold text-zinc-900 dark:text-zinc-100">
                                        {ev.title}
                                      </span>
                                    </div>
                                    {!isSpecial && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleLaneAssignment(lane.id, ev.id, false, lane.mapId, lane.pinId);
                                        }}
                                        title={`Remove ${lane.label} from "${ev.title}"`}
                                        aria-label={`Remove ${lane.label} from ${ev.title}`}
                                        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-zinc-400 opacity-0 transition-all hover:bg-red-500/15 hover:text-red-600 group-hover/card:opacity-100 dark:hover:text-red-400"
                                      >
                                        <X className="h-2.5 w-2.5" />
                                      </button>
                                    )}
                                  </div>
                                  {ev.summary && (
                                    <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-zinc-500 dark:text-zinc-400">
                                      {ev.summary}
                                    </p>
                                  )}
                                  {(ev.linkedNoteId || ev.linkedMapId) && (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                      {ev.linkedNoteId && noteMap.has(ev.linkedNoteId) && (
                                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#007AFF]/10 px-1.5 py-0.2 text-[9px] font-medium text-[#0058B8] dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]">
                                          <FileText className="h-2.5 w-2.5" />
                                          Note
                                        </span>
                                      )}
                                      {swimlaneMode === 'characters' && ev.linkedMapId && mapById.has(ev.linkedMapId) && (
                                        <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/12 px-1.5 py-0.2 text-[9px] font-medium text-emerald-700 dark:bg-emerald-400/18 dark:text-emerald-300">
                                          <MapPin className="h-2.5 w-2.5" />
                                          Map
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ) : !isSpecial ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleLaneAssignment(lane.id, ev.id, true, lane.mapId, lane.pinId)
                                  }
                                  title={`Assign ${lane.label} to "${ev.title}"`}
                                  className="relative z-10 inline-flex items-center gap-1 rounded-full border border-dashed border-zinc-400/50 bg-white/95 px-2.5 py-1 text-[10px] font-medium text-zinc-600 opacity-0 shadow-sm transition-all duration-180 hover:scale-105 hover:border-[#007AFF] hover:text-[#0058B8] group-hover/cell:opacity-100 focus-visible:opacity-100 dark:border-white/25 dark:bg-zinc-900/95 dark:text-zinc-300 dark:hover:border-[#5AC8FA] dark:hover:text-[#5AC8FA]"
                                >
                                  <Plus className="h-2.5 w-2.5" />
                                  Assign
                                </button>
                              ) : null}
                            </div>
                          );
                        })}
                        <div className="w-11 shrink-0" />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : (
        <div className="mx-auto max-w-3xl">
          {activeTimeline.description && (
            <p className="mb-8 text-sm leading-relaxed text-zinc-600 dark:text-zinc-300/85">
              {activeTimeline.description}
            </p>
          )}

          {visibleEvents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="relative mb-5 flex h-16 w-16 flex-col items-center justify-center">
                <span className="absolute bottom-0 top-0 w-0.5 rounded-full bg-zinc-400/35 dark:bg-white/15" />
                <span className="relative h-3.5 w-3.5 rounded-full bg-[#007AFF] ring-4 ring-[#007AFF]/20" />
              </div>
              <h3
                className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                {allEvents.length === 0 ? 'Your timeline starts here' : 'No matching events'}
              </h3>
              <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
                {allEvents.length === 0
                  ? 'Add your first event, drag moments to reorder them, and link the characters involved.'
                  : 'Try clearing your search or choosing a different character.'}
              </p>
              {allEvents.length === 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setEventModal({
                      open: true,
                      mode: 'create',
                      target: null,
                      insertAtIndex: 0,
                    })
                  }
                  className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
                >
                  <Plus className="h-4 w-4" />
                  Add First Event
                </button>
              )}
            </div>
          ) : (
            <div className="relative">
              {/* Continuous vertical timeline spine */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-10 left-[18px] top-3 w-[2px] rounded-full bg-gradient-to-b from-zinc-400/35 via-zinc-400/50 to-zinc-400/20 sm:left-[138px] dark:from-white/15 dark:via-white/25 dark:to-white/10"
              />

              {/* Event Rows */}
              {visibleEvents.map((ev, idx) => {
                const isDraggingThis = dragState?.eventId === ev.id;
                const isHighlighted = highlightedEventId === ev.id;
                const linkedChars = ev.characterIds
                  .map((cid) => characterMap.get(cid))
                  .filter((c): c is CharacterProfile => Boolean(c));

                // Live GPU shift transform so sibling cards smoothly glide to fill the vacated space
                // and open up the destination slot AS you drag.
                let shiftY = 0;
                if (dragState) {
                  const {originIndex, destIndex, dragStep, rowMetrics} = dragState;
                  if (isDraggingThis) {
                    if (destIndex > originIndex) {
                      for (let i = originIndex + 1; i <= destIndex; i++) {
                        shiftY += rowMetrics[i]?.step ?? dragStep;
                      }
                    } else if (destIndex < originIndex) {
                      for (let i = destIndex; i < originIndex; i++) {
                        shiftY -= rowMetrics[i]?.step ?? dragStep;
                      }
                    }
                  } else if (destIndex > originIndex && idx > originIndex && idx <= destIndex) {
                    shiftY = -dragStep;
                  } else if (destIndex < originIndex && idx >= destIndex && idx < originIndex) {
                    shiftY = dragStep;
                  }
                }

                return (
                  <div
                    key={ev.id}
                    ref={(el) => {
                      if (el) rowRefs.current.set(ev.id, el);
                      else rowRefs.current.delete(ev.id);
                    }}
                    className="relative will-change-transform"
                    style={
                      dragState
                        ? {
                            transform: `translate3d(0, ${shiftY}px, 0)`,
                            transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                            zIndex: isDraggingThis ? 0 : 1,
                          }
                        : undefined
                    }
                  >
                    {/* Inline insert button between events (visible on hover) */}
                    {idx > 0 && !hasFilter && (
                      <div
                        className={`group/insert relative flex h-6 items-center ${
                          dragState ? 'pointer-events-none opacity-0' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setEventModal({
                              open: true,
                              mode: 'create',
                              target: null,
                              insertAtIndex: idx,
                            })
                          }
                          title="Insert event here"
                          aria-label={`Insert event before ${ev.title}`}
                          className="absolute left-[8px] z-10 flex h-5.5 w-5.5 items-center justify-center rounded-full border border-zinc-900/15 bg-white/90 text-zinc-600 opacity-0 shadow-sm transition-all duration-150 hover:scale-110 hover:border-[#007AFF] hover:text-[#007AFF] group-hover/insert:opacity-100 focus-visible:opacity-100 sm:left-[128px] dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-[#5AC8FA] dark:hover:text-[#5AC8FA]"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                    )}

                    {/* Timeline row: [Date]  ●  [Event Card] */}
                    <div
                      className={`grid grid-cols-[38px_minmax(0,1fr)] items-start gap-x-4 sm:grid-cols-[118px_40px_minmax(0,1fr)] sm:gap-x-3 ${
                        idx > 0 && hasFilter ? 'mt-4' : ''
                      }`}
                    >
                      {/* Left date column (desktop) */}
                      <div className="hidden pt-4 text-right sm:block">
                        {ev.dateLabel ? (
                          <span className="block break-words text-xs font-semibold leading-snug text-zinc-700 tabular-nums dark:text-zinc-200/90">
                            {ev.dateLabel}
                          </span>
                        ) : (
                          <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                            Undated
                          </span>
                        )}
                        {ev.calendarDate && calendars.length > 0 && (() => {
                          const resolved = resolveCalendarDate(calendars, ev.calendarDate);
                          if (!resolved?.season) return null;
                          return (
                            <span
                              className="mt-1 inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] font-medium"
                              style={{
                                backgroundColor: `${resolved.season.color}20`,
                                color: resolved.season.color,
                              }}
                            >
                              <span
                                className="h-1.5 w-1.5 rounded-full"
                                style={{backgroundColor: resolved.season.color}}
                              />
                              {resolved.season.name}
                            </span>
                          );
                        })()}
                      </div>

                      {/* Center milestone node directly on spine */}
                      <div className="relative flex justify-center pt-[18px]">
                        <span
                          className={`relative z-10 h-3.5 w-3.5 rounded-full transition-transform duration-200 ${
                            isHighlighted
                              ? 'scale-125 ring-4 ring-[#007AFF]/35'
                              : isDraggingThis
                                ? 'scale-90 opacity-40'
                                : 'ring-4 ring-white/75 dark:ring-zinc-950/75'
                          }`}
                          style={{backgroundColor: ev.color}}
                          aria-hidden="true"
                        />
                      </div>

                      {/* Event Card (explicit drag handle + click anywhere on card to edit) */}
                      <article
                        ref={(el) => {
                          if (el) eventRefs.current.set(ev.id, el);
                          else eventRefs.current.delete(ev.id);
                        }}
                        onClick={() => {
                          if (suppressClickRef.current) return;
                          setEventModal({
                            open: true,
                            mode: 'edit',
                            target: ev,
                            insertAtIndex: null,
                          });
                        }}
                        className={`project-card group relative cursor-pointer select-none rounded-2xl border px-3 py-3.5 transition-all duration-200 sm:px-4 ${
                          isDraggingThis
                            ? 'border-dashed border-[#007AFF]/50 bg-[#007AFF]/[0.06] opacity-40 shadow-none dark:border-[#5AC8FA]/50'
                            : isHighlighted
                              ? 'border-[#007AFF] bg-white/85 ring-2 ring-[#007AFF]/35 dark:border-[#5AC8FA] dark:bg-zinc-900/85'
                              : 'border-white/58 bg-white/62 hover:-translate-y-0.5 hover:bg-white/80 dark:border-white/14 dark:bg-zinc-900/58 dark:hover:bg-zinc-900/76'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {!dragDisabled && (
                            <button
                              type="button"
                              onPointerDown={(e) => startEventPointerDrag(e, ev.id, idx)}
                              onClick={(e) => e.stopPropagation()}
                              title="Drag to reorder"
                              aria-label={`Drag to reorder ${ev.title}`}
                              style={{touchAction: 'none'}}
                              className="-ml-1 flex min-h-[36px] min-w-[30px] shrink-0 cursor-grab items-center justify-center rounded-xl text-zinc-400/90 transition-colors hover:bg-zinc-900/[0.07] hover:text-zinc-700 active:cursor-grabbing active:bg-[#007AFF]/15 active:text-[#007AFF] dark:text-zinc-500 dark:hover:bg-white/[0.1] dark:hover:text-zinc-200"
                            >
                              <GripVertical className="h-4 w-4" />
                            </button>
                          )}

                          <div className="min-w-0 flex-1 pt-0.5">
                            {/* Mobile date line */}
                            {ev.dateLabel && (
                              <div className="mb-0.5 text-[11px] font-semibold text-zinc-500 tabular-nums sm:hidden dark:text-zinc-400">
                                {ev.dateLabel}
                              </div>
                            )}
                            <h3
                              className="text-[15.5px] font-semibold leading-snug tracking-tight text-zinc-900 dark:text-zinc-50"
                              style={{fontFamily: 'var(--font-display)'}}
                            >
                              {ev.title}
                            </h3>
                            {ev.summary && (
                              <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-zinc-600 dark:text-zinc-300/85">
                                {ev.summary}
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Linked characters, note & map pin row */}
                        {(linkedChars.length > 0 ||
                          (ev.linkedNoteId && noteMap.has(ev.linkedNoteId)) ||
                          (ev.linkedMapId && mapById.has(ev.linkedMapId))) && (
                          <div
                            className="mt-3 flex flex-wrap items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {linkedChars.map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => onOpenCharacter(c.id)}
                                title={`Open ${c.name}'s profile`}
                                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/[0.08] bg-white/65 py-0.5 pl-0.5 pr-2.5 text-[11.5px] font-medium text-zinc-800 transition-colors hover:bg-white dark:border-white/12 dark:bg-white/[0.07] dark:text-zinc-100 dark:hover:bg-white/[0.15]"
                              >
                                <CharacterAvatar
                                  name={c.name}
                                  avatarUrl={c.avatarUrl}
                                  avatarFrame={c.avatarFrame}
                                  accentColor={c.accentColor}
                                  className="h-4.5 w-4.5 rounded-full"
                                  textClassName="text-[8px]"
                                />
                                <span>{c.name}</span>
                              </button>
                            ))}
                            {ev.linkedNoteId && noteMap.has(ev.linkedNoteId) && (
                              <button
                                type="button"
                                onClick={() => onOpenNote?.(ev.linkedNoteId!)}
                                className="inline-flex items-center gap-1 rounded-full border border-[#007AFF]/25 bg-[#007AFF]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#0058B8] transition hover:bg-[#007AFF]/20 dark:border-[#5AC8FA]/30 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]"
                                title="Open linked chapter/note"
                              >
                                <FileText className="h-3 w-3" />
                                <span>{noteMap.get(ev.linkedNoteId)!.name}</span>
                              </button>
                            )}
                            {ev.linkedMapId && mapById.has(ev.linkedMapId) && (() => {
                              const linkedMap = mapById.get(ev.linkedMapId!)!;
                              const mapEv = ev.linkedMapEventId
                                ? (linkedMap.events ?? []).find((me) => me.id === ev.linkedMapEventId)
                                : undefined;
                              const pin = ev.linkedPinId
                                ? linkedMap.locations.find((l) => l.id === ev.linkedPinId)
                                : undefined;
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (mapEv && onOpenMapEvent) {
                                      onOpenMapEvent(linkedMap.id, mapEv.id);
                                    } else {
                                      onOpenMap?.(linkedMap.id);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 transition hover:bg-emerald-500/20 dark:border-emerald-400/30 dark:bg-emerald-400/15 dark:text-emerald-200"
                                  title={
                                    mapEv
                                      ? `Synced with "${mapEv.title}" on ${linkedMap.name} — click to jump`
                                      : 'Open linked map'
                                  }
                                >
                                  <MapPin className="h-3 w-3" />
                                  <span>
                                    {mapEv
                                      ? `${linkedMap.name} · Synced`
                                      : pin
                                        ? `${pin.name}`
                                        : linkedMap.name}
                                  </span>
                                </button>
                              );
                            })()}
                          </div>
                        )}
                      </article>
                    </div>
                  </div>
                );
              })}

              {/* Drop slot placeholder is now animated directly on the live-shifted list */}

              {/* End-of-timeline quick add button */}
              {!hasFilter && (
                <div className="mt-6 grid grid-cols-[38px_minmax(0,1fr)] items-center gap-x-4 sm:grid-cols-[118px_40px_minmax(0,1fr)] sm:gap-x-3">
                  <div className="hidden sm:block" />
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() =>
                        setEventModal({
                          open: true,
                          mode: 'create',
                          target: null,
                          insertAtIndex: allEvents.length,
                        })
                      }
                      aria-label="Add event at end of timeline"
                      className="relative z-10 flex h-6 w-6 items-center justify-center rounded-full border border-zinc-900/15 bg-white/85 text-zinc-600 shadow-sm transition-all hover:scale-110 hover:border-[#007AFF] hover:text-[#007AFF] dark:border-white/20 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-[#5AC8FA] dark:hover:text-[#5AC8FA]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEventModal({
                        open: true,
                        mode: 'create',
                        target: null,
                        insertAtIndex: allEvents.length,
                      })
                    }
                    className="w-fit text-xs font-medium text-zinc-500 transition-colors hover:text-[#007AFF] dark:text-zinc-400 dark:hover:text-[#5AC8FA]"
                  >
                    Add event...
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
        )}
      </div>

      {/* Floating Glass Drag Preview following cursor */}
      {dragState && draggedEvent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 rounded-2xl border border-[#007AFF]/50 bg-white/94 px-4 py-3.5 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.42)] backdrop-blur-md dark:border-[#5AC8FA]/55 dark:bg-zinc-900/94 dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.8)]"
          style={{
            width: dragState.width,
            transform: `translate3d(${dragState.pointerX - dragState.offsetX}px, ${
              dragState.pointerY - dragState.offsetY
            }px, 0) scale(1.025) rotate(0.6deg)`,
          }}
        >
          <div className="flex items-center gap-2.5">
            <span
              className="h-3 w-3 shrink-0 rounded-full"
              style={{backgroundColor: draggedEvent.color}}
            />
            <span
              className="truncate text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {draggedEvent.title}
            </span>
          </div>
          {draggedEvent.summary && (
            <p className="mt-1 line-clamp-1 text-xs text-zinc-600 dark:text-zinc-300/80">
              {draggedEvent.summary}
            </p>
          )}
        </div>
      )}

      {/* Event Modal */}
      <TimelineEventModal
        open={eventModal.open}
        mode={eventModal.mode}
        initialEvent={eventModal.target}
        characters={characters}
        bookNotes={bookNotes}
        maps={maps}
        calendars={calendars}
        onSave={handleSaveEvent}
        onDelete={handleDeleteEvent}
        onCancel={() =>
          setEventModal({open: false, mode: 'create', target: null, insertAtIndex: null})
        }
        onError={(msg) => onNotice(msg, 'error')}
      />

      {/* Timeline Meta Modal */}
      <TimelineMetaModal
        open={metaModalOpen}
        mode="edit"
        initialName={activeTimeline.name}
        initialDescription={activeTimeline.description ?? ''}
        onSave={handleSaveTimelineMeta}
        onCancel={() => setMetaModalOpen(false)}
        onError={(msg) => onNotice(msg, 'error')}
      />
    </div>
  );
}
