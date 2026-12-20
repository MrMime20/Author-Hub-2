import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Copy,
  GitBranch,
  GripVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {CharacterProfile, Timeline, TimelineEvent} from '../types.ts';
import {generateId} from '../utils/storage.ts';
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
  highlightedEventId: string | null;
  onClearHighlightedEvent: () => void;
  onSelectTimeline: (id: string) => void;
  onChangeTimelines: (next: Timeline[]) => void;
  onCreateTimeline: () => void;
  onDuplicateTimeline: (timeline: Timeline) => void;
  onDeleteTimeline: (timeline: Timeline) => void;
  onOpenCharacter: (characterId: string) => void;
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
  highlightedEventId,
  onClearHighlightedEvent,
  onSelectTimeline,
  onChangeTimelines,
  onCreateTimeline,
  onDuplicateTimeline,
  onDeleteTimeline,
  onOpenCharacter,
  onNotice,
}: TimelineWorkspaceProps) {
  const [query, setQuery] = useState('');
  const [characterFilter, setCharacterFilter] = useState<string>('All');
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
        summary: draft.summary,
        notes: draft.notes,
        color: draft.color,
        characterIds: draft.characterIds,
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

      {/* Scrollable Vertical Timeline Spine */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-6 py-8">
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

                        {/* Linked characters row */}
                        {linkedChars.length > 0 && (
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
                                  accentColor={c.accentColor}
                                  className="h-4.5 w-4.5 rounded-full"
                                  textClassName="text-[8px]"
                                />
                                <span>{c.name}</span>
                              </button>
                            ))}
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
      </div>

      {/* Floating Glass Drag Preview following cursor */}
      {dragState && draggedEvent && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-0 top-0 z-50 rounded-2xl border border-[#007AFF]/50 bg-white/92 px-4 py-3.5 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.42)] backdrop-blur-2xl dark:border-[#5AC8FA]/55 dark:bg-zinc-900/92 dark:shadow-[0_24px_56px_-16px_rgba(0,0,0,0.8)]"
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
