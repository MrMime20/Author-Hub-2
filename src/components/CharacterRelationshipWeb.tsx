import {useMemo, useRef, useState} from 'react';
import {
  ArrowUpRight,
  Calendar,
  FileText,
  Link2,
  Pencil,
  RotateCcw,
  Sparkles,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {CharacterProfile, Timeline} from '../types.ts';
import {stripHtml, type FlatNoteRef} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';

interface SharedSceneRef {
  fileId: string;
  name: string;
  folderPath: string;
}

interface SharedEventRef {
  timelineId: string;
  timelineName: string;
  eventId: string;
  title: string;
  dateLabel?: string;
}

interface WebEdge {
  key: string;
  sourceId: string;
  targetId: string;
  labels: string[];
  hasManualLink: boolean;
  sharedScenes: SharedSceneRef[];
  sharedEvents: SharedEventRef[];
  weight: number;
}

interface CharacterRelationshipWebProps {
  characters: CharacterProfile[];
  notes: FlatNoteRef[];
  timelines: Timeline[];
  onOpenCharacter: (id: string) => void;
  onEditCharacter: (character: CharacterProfile) => void;
  onOpenNote?: (fileId: string) => void;
  onOpenTimelineEvent: (timelineId: string, eventId: string) => void;
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function pairKey(a: string, b: string): string {
  return a < b ? `${a}::${b}` : `${b}::${a}`;
}

const VIEW_W = 920;
const VIEW_H = 600;
const CENTER_X = VIEW_W / 2;
const CENTER_Y = VIEW_H / 2;

const ROLE_RING: Record<string, number> = {
  Protagonist: 0,
  Deuteragonist: 0,
  Antagonist: 1,
  Mentor: 1,
  Supporting: 1,
  Minor: 2,
  Other: 2,
};

export function CharacterRelationshipWeb({
  characters,
  notes,
  timelines,
  onOpenCharacter,
  onEditCharacter,
  onOpenNote,
  onOpenTimelineEvent,
}: CharacterRelationshipWebProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [showManual, setShowManual] = useState(true);
  const [showSharedScenes, setShowSharedScenes] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeKey, setSelectedEdgeKey] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [customPositions, setCustomPositions] = useState<Record<string, {x: number; y: number}>>(
    {}
  );
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const dragOffsetRef = useRef<{dx: number; dy: number; moved: boolean}>({
    dx: 0,
    dy: 0,
    moved: false,
  });

  const charById = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  // Build edges from manual character links + auto-detected shared scenes & timeline events
  const {edges, sceneMentionsByChar} = useMemo(() => {
    const edgeMap = new Map<string, WebEdge>();
    const ensureEdge = (a: string, b: string): WebEdge => {
      const k = pairKey(a, b);
      let e = edgeMap.get(k);
      if (!e) {
        const [sourceId, targetId] = a < b ? [a, b] : [b, a];
        e = {
          key: k,
          sourceId,
          targetId,
          labels: [],
          hasManualLink: false,
          sharedScenes: [],
          sharedEvents: [],
          weight: 0,
        };
        edgeMap.set(k, e);
      }
      return e;
    };

    // 1. Manual links
    for (const c of characters) {
      for (const l of c.links ?? []) {
        if (l.targetType !== 'character' || !charById.has(l.targetId) || l.targetId === c.id) {
          continue;
        }
        const edge = ensureEdge(c.id, l.targetId);
        edge.hasManualLink = true;
        const lbl = l.label?.trim();
        if (lbl && !edge.labels.some((x) => x.toLowerCase() === lbl.toLowerCase())) {
          edge.labels.push(lbl);
        }
      }
    }

    // 2. Shared scenes in book notes (inline lore links + whole-word name/alias match)
    const matchers = characters.map((c) => {
      const terms = [c.name, c.alias ?? '']
        .map((t) => t.trim())
        .filter((t) => t.length >= 2);
      const unique = Array.from(new Set(terms.map((t) => t.toLowerCase())));
      return {
        id: c.id,
        regexes: unique.map((t) => new RegExp(`\\b${escapeRegExp(t)}\\b`, 'i')),
      };
    });

    const mentionsByChar = new Map<string, number>();
    for (const ref of notes) {
      const rawHtml = ref.node.content || '';
      if (!rawHtml) continue;
      const plain = stripHtml(rawHtml);
      const present: string[] = [];

      for (const m of matchers) {
        const hasLoreLink =
          rawHtml.includes(`data-lore-id="${m.id}"`) ||
          rawHtml.includes(`character:${m.id}`);
        const hasTextMatch = plain ? m.regexes.some((rx) => rx.test(plain)) : false;
        if (hasLoreLink || hasTextMatch) {
          present.push(m.id);
          mentionsByChar.set(m.id, (mentionsByChar.get(m.id) ?? 0) + 1);
        }
      }

      if (present.length >= 2) {
        const sceneRef: SharedSceneRef = {
          fileId: ref.id,
          name: ref.name,
          folderPath: ref.folderPath,
        };
        for (let i = 0; i < present.length; i += 1) {
          for (let j = i + 1; j < present.length; j += 1) {
            const edge = ensureEdge(present[i], present[j]);
            edge.sharedScenes.push(sceneRef);
          }
        }
      }
    }

    // 3. Shared timeline events
    for (const tl of timelines) {
      for (const ev of tl.events) {
        const present = ev.characterIds.filter((id) => charById.has(id));
        if (present.length < 2) continue;
        const evRef: SharedEventRef = {
          timelineId: tl.id,
          timelineName: tl.name,
          eventId: ev.id,
          title: ev.title,
          dateLabel: ev.dateLabel,
        };
        for (let i = 0; i < present.length; i += 1) {
          for (let j = i + 1; j < present.length; j += 1) {
            const edge = ensureEdge(present[i], present[j]);
            edge.sharedEvents.push(evRef);
          }
        }
      }
    }

    const list = Array.from(edgeMap.values()).map((e) => ({
      ...e,
      weight:
        (e.hasManualLink ? 2 : 0) + e.sharedScenes.length + e.sharedEvents.length,
    }));

    return {edges: list, sceneMentionsByChar: mentionsByChar};
  }, [characters, charById, notes, timelines]);

  const visibleEdges = useMemo(() => {
    return edges.filter((e) => {
      const hasScene = e.sharedScenes.length > 0 || e.sharedEvents.length > 0;
      if (showManual && e.hasManualLink) return true;
      if (showSharedScenes && hasScene) return true;
      return false;
    });
  }, [edges, showManual, showSharedScenes]);

  // Compute deterministic ring layout (inner core for protagonists/deuteragonists, outer ring for cast)
  const basePositions = useMemo(() => {
    const pos = new Map<string, {x: number; y: number}>();
    const count = characters.length;
    if (count === 0) return pos;
    if (count === 1) {
      pos.set(characters[0].id, {x: CENTER_X, y: CENTER_Y});
      return pos;
    }

    const core = characters.filter((c) => (ROLE_RING[c.role] ?? 1) === 0);
    const mid = characters.filter((c) => (ROLE_RING[c.role] ?? 1) === 1);
    const outer = characters.filter((c) => (ROLE_RING[c.role] ?? 1) >= 2);

    const placeRing = (
      list: CharacterProfile[],
      rx: number,
      ry: number,
      phase: number
    ) => {
      if (list.length === 0) return;
      if (list.length === 1 && rx < 140) {
        pos.set(list[0].id, {x: CENTER_X, y: CENTER_Y});
        return;
      }
      list.forEach((c, idx) => {
        const angle = phase + (idx / list.length) * Math.PI * 2;
        pos.set(c.id, {
          x: CENTER_X + Math.cos(angle) * rx,
          y: CENTER_Y + Math.sin(angle) * ry,
        });
      });
    };

    if (count <= 8) {
      placeRing(characters, 260, 195, -Math.PI / 2);
    } else {
      placeRing(core, core.length <= 2 ? 95 : 120, core.length <= 2 ? 60 : 95, -Math.PI / 2);
      placeRing(mid, 275, 200, -Math.PI / 2 + 0.3);
      placeRing(outer, 390, 250, -Math.PI / 2 + 0.15);
    }

    return pos;
  }, [characters]);

  const getPos = (id: string) =>
    customPositions[id] ?? basePositions.get(id) ?? {x: CENTER_X, y: CENTER_Y};

  const toSvgPoint = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return {x: CENTER_X, y: CENTER_Y};
    const rect = svg.getBoundingClientRect();
    const vbW = VIEW_W / zoom;
    const vbH = VIEW_H / zoom;
    const vbX = CENTER_X - vbW / 2;
    const vbY = CENTER_Y - vbH / 2;
    return {
      x: vbX + ((clientX - rect.left) / Math.max(1, rect.width)) * vbW,
      y: vbY + ((clientY - rect.top) / Math.max(1, rect.height)) * vbH,
    };
  };

  const handleNodePointerDown = (e: React.PointerEvent, id: string) => {
    e.stopPropagation();
    const pt = toSvgPoint(e.clientX, e.clientY);
    const cur = getPos(id);
    dragOffsetRef.current = {dx: cur.x - pt.x, dy: cur.y - pt.y, moved: false};
    setDraggingId(id);
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (!draggingId) return;
    const pt = toSvgPoint(e.clientX, e.clientY);
    dragOffsetRef.current.moved = true;
    const nx = Math.max(48, Math.min(VIEW_W - 48, pt.x + dragOffsetRef.current.dx));
    const ny = Math.max(48, Math.min(VIEW_H - 48, pt.y + dragOffsetRef.current.dy));
    setCustomPositions((prev) => ({...prev, [draggingId]: {x: nx, y: ny}}));
  };

  const handleSvgPointerUp = () => {
    setDraggingId(null);
  };

  const selectedNode = selectedNodeId ? charById.get(selectedNodeId) ?? null : null;
  const selectedEdge = selectedEdgeKey
    ? visibleEdges.find((e) => e.key === selectedEdgeKey) ?? null
    : null;

  const connectedToSelected = useMemo(() => {
    const ids = new Set<string>();
    if (!selectedNodeId) return ids;
    ids.add(selectedNodeId);
    for (const e of visibleEdges) {
      if (e.sourceId === selectedNodeId) ids.add(e.targetId);
      if (e.targetId === selectedNodeId) ids.add(e.sourceId);
    }
    return ids;
  }, [selectedNodeId, visibleEdges]);

  const selectedNodePartners = useMemo(() => {
    if (!selectedNodeId) return [];
    return visibleEdges
      .filter((e) => e.sourceId === selectedNodeId || e.targetId === selectedNodeId)
      .map((e) => {
        const otherId = e.sourceId === selectedNodeId ? e.targetId : e.sourceId;
        return {
          edge: e,
          other: charById.get(otherId),
        };
      })
      .filter((x): x is {edge: WebEdge; other: CharacterProfile} => Boolean(x.other))
      .sort((a, b) => b.edge.weight - a.edge.weight);
  }, [selectedNodeId, visibleEdges, charById]);

  const totalSharedSceneLinks = useMemo(
    () => edges.filter((e) => e.sharedScenes.length > 0 || e.sharedEvents.length > 0).length,
    [edges]
  );

  const vbW = VIEW_W / zoom;
  const vbH = VIEW_H / zoom;
  const vbX = CENTER_X - vbW / 2;
  const vbY = CENTER_Y - vbH / 2;

  if (characters.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-6 py-16 text-center">
        <Users className="h-9 w-9 text-zinc-400 dark:text-zinc-500" />
        <p className="mt-3 text-sm font-medium text-zinc-800 dark:text-zinc-100">
          Add characters to see their relationship web
        </p>
        <p className="mt-1 max-w-sm text-xs text-zinc-500 dark:text-zinc-400">
          Manual links and shared chapters automatically appear as connections here.
        </p>
      </div>
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Main Interactive Web Canvas */}
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        {/* Compact toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-white/25 px-4 py-2 text-xs dark:border-white/[0.08]">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowManual((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showManual
                  ? 'border-[#0071e3]/40 bg-[#0071e3]/12 text-[#0058B8] dark:border-[#5AC8FA]/40 dark:bg-[#5AC8FA]/15 dark:text-[#7DD3FC]'
                  : 'border-zinc-900/10 bg-transparent text-zinc-500 dark:border-white/10 dark:text-zinc-400'
              }`}
            >
              <Link2 className="h-3 w-3" />
              Links
            </button>
            <button
              type="button"
              onClick={() => setShowSharedScenes((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                showSharedScenes
                  ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/35 dark:bg-emerald-400/15 dark:text-emerald-300'
                  : 'border-zinc-900/10 bg-transparent text-zinc-500 dark:border-white/10 dark:text-zinc-400'
              }`}
            >
              <Sparkles className="h-3 w-3" />
              Shared scenes ({totalSharedSceneLinks})
            </button>
            <span className="hidden text-[11px] text-zinc-500 sm:inline dark:text-zinc-400">
              · Drag nodes to arrange · Click any line for shared chapters
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
              className="glass-icon-btn h-7 w-7"
              title="Zoom out"
              aria-label="Zoom out relationship web"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center text-[11px] tabular-nums text-zinc-600 dark:text-zinc-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(2, Number((z + 0.15).toFixed(2))))}
              className="glass-icon-btn h-7 w-7"
              title="Zoom in"
              aria-label="Zoom in relationship web"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            {Object.keys(customPositions).length > 0 && (
              <button
                type="button"
                onClick={() => setCustomPositions({})}
                className="glass-btn ml-1 px-2 py-1 text-[11px]"
                title="Reset node positions"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* SVG Graph */}
        <div
          className="relative min-h-[340px] flex-1 touch-none overflow-hidden"
          onClick={() => {
            setSelectedNodeId(null);
            setSelectedEdgeKey(null);
          }}
        >
          <svg
            ref={svgRef}
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            className="h-full w-full select-none"
            onPointerMove={handleSvgPointerMove}
            onPointerUp={handleSvgPointerUp}
            onPointerCancel={handleSvgPointerUp}
          >
            {/* Edges */}
            {visibleEdges.map((edge) => {
              const p1 = getPos(edge.sourceId);
              const p2 = getPos(edge.targetId);
              const midX = (p1.x + p2.x) / 2;
              const midY = (p1.y + p2.y) / 2;
              const isSelectedEdge = selectedEdgeKey === edge.key;
              const isConnectedToNode =
                selectedNodeId !== null &&
                (edge.sourceId === selectedNodeId || edge.targetId === selectedNodeId);
              const dimmed =
                (selectedNodeId !== null && !isConnectedToNode) ||
                (selectedEdgeKey !== null && !isSelectedEdge);
              const sceneCount = edge.sharedScenes.length + edge.sharedEvents.length;
              const strokeWidth = isSelectedEdge
                ? 3.5
                : Math.min(4.2, 1.4 + sceneCount * 0.5 + (edge.hasManualLink ? 0.6 : 0));
              const strokeColor = isSelectedEdge
                ? '#007AFF'
                : edge.hasManualLink
                  ? '#0071e3'
                  : '#10b981';
              const shortLabel = edge.hasManualLink
                ? edge.labels[0] || (sceneCount > 0 ? `${sceneCount} shared` : 'Linked')
                : `${sceneCount} ${sceneCount === 1 ? 'scene' : 'scenes'}`;

              return (
                <g
                  key={edge.key}
                  className="cursor-pointer transition-opacity duration-200"
                  style={{opacity: dimmed ? 0.14 : 1}}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedNodeId(null);
                    setSelectedEdgeKey(edge.key);
                  }}
                >
                  {/* Generous invisible touch hit target */}
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="transparent"
                    strokeWidth={18}
                  />
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={strokeColor}
                    strokeWidth={strokeWidth}
                    strokeOpacity={isSelectedEdge ? 0.95 : edge.hasManualLink ? 0.58 : 0.45}
                    strokeDasharray={edge.hasManualLink ? undefined : '6 5'}
                    strokeLinecap="round"
                  />
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x={-Math.max(26, shortLabel.length * 3.5 + 8)}
                      y={-10}
                      width={Math.max(52, shortLabel.length * 7 + 16)}
                      height={20}
                      rx={10}
                      className="fill-white/90 stroke-zinc-900/10 dark:fill-zinc-900/90 dark:stroke-white/15"
                      strokeWidth={isSelectedEdge ? 1.5 : 0.8}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="fill-zinc-700 text-[10px] font-medium dark:fill-zinc-200"
                    >
                      {shortLabel.length > 18 ? `${shortLabel.slice(0, 17)}…` : shortLabel}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Character Nodes */}
            {characters.map((c) => {
              const p = getPos(c.id);
              const isSelected = selectedNodeId === c.id;
              const isDimmed =
                (selectedNodeId !== null && !connectedToSelected.has(c.id)) ||
                (selectedEdge !== null &&
                  selectedEdge.sourceId !== c.id &&
                  selectedEdge.targetId !== c.id);
              const scenes = sceneMentionsByChar.get(c.id) ?? 0;
              const accent = c.accentColor || '#0071e3';
              const radius = isSelected ? 30 : 25;
              const initials = c.name
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((w) => w[0]?.toUpperCase() || '')
                .join('');

              return (
                <g
                  key={c.id}
                  transform={`translate(${p.x}, ${p.y})`}
                  className="cursor-grab active:cursor-grabbing"
                  style={{
                    opacity: isDimmed ? 0.24 : 1,
                    transition: draggingId === c.id ? 'none' : 'opacity 180ms ease',
                  }}
                  onPointerDown={(ev) => handleNodePointerDown(ev, c.id)}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    if (dragOffsetRef.current.moved) return;
                    setSelectedEdgeKey(null);
                    setSelectedNodeId((prev) => (prev === c.id ? null : c.id));
                  }}
                >
                  {isSelected && (
                    <circle
                      r={radius + 6}
                      fill="none"
                      stroke={accent}
                      strokeWidth={2.5}
                      strokeOpacity={0.65}
                    />
                  )}
                  <circle
                    r={radius}
                    fill={accent}
                    stroke="#ffffff"
                    strokeWidth={2.5}
                    className="drop-shadow-md dark:stroke-zinc-900"
                  />
                  {c.avatarUrl ? (
                    <>
                      <clipPath id={`web-av-${c.id}`}>
                        <circle r={radius - 2} />
                      </clipPath>
                      <image
                        href={c.avatarUrl}
                        x={-(radius - 2)}
                        y={-(radius - 2)}
                        width={(radius - 2) * 2}
                        height={(radius - 2) * 2}
                        preserveAspectRatio="xMidYMid slice"
                        clipPath={`url(#web-av-${c.id})`}
                      />
                    </>
                  ) : (
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="pointer-events-none fill-white text-[13px] font-semibold"
                    >
                      {initials || '?'}
                    </text>
                  )}
                  {/* Name plate */}
                  <g transform={`translate(0, ${radius + 14})`}>
                    <rect
                      x={-Math.max(30, c.name.length * 3.6 + 10)}
                      y={-9}
                      width={Math.max(60, c.name.length * 7.2 + 20)}
                      height={19}
                      rx={9.5}
                      className="fill-white/90 stroke-zinc-900/10 dark:fill-zinc-900/90 dark:stroke-white/15"
                      strokeWidth={0.8}
                    />
                    <text
                      textAnchor="middle"
                      dominantBaseline="central"
                      className="pointer-events-none fill-zinc-900 text-[10.5px] font-semibold dark:fill-zinc-100"
                    >
                      {c.name.length > 18 ? `${c.name.slice(0, 17)}…` : c.name}
                    </text>
                  </g>
                  {scenes > 0 && (
                    <g transform={`translate(${radius - 4}, ${-radius + 4})`}>
                      <circle r={9} className="fill-emerald-600 stroke-white dark:stroke-zinc-900" strokeWidth={1.5} />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="pointer-events-none fill-white text-[9px] font-bold tabular-nums"
                      >
                        {scenes > 99 ? '99' : scenes}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Inspector Sidebar (Character or Connection Detail) */}
      {(selectedNode || selectedEdge) && (
        <aside className="animate-glass-note flex max-h-[45%] w-full shrink-0 flex-col overflow-y-auto border-t border-white/35 bg-white/80 p-4 backdrop-blur-md lg:max-h-none lg:w-76 lg:border-l lg:border-t-0 dark:border-white/10 dark:bg-zinc-900/80">
          {selectedNode && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <CharacterAvatar
                    name={selectedNode.name}
                    avatarUrl={selectedNode.avatarUrl}
                    avatarFrame={selectedNode.avatarFrame}
                    accentColor={selectedNode.accentColor}
                    className="h-11 w-11 shrink-0 rounded-2xl"
                    textClassName="text-sm"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {selectedNode.name}
                    </div>
                    <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                      {selectedNode.role}
                      {selectedNode.faction ? ` · ${selectedNode.faction}` : ''}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(null)}
                  className="glass-icon-btn h-7 w-7 shrink-0"
                  aria-label="Close inspector"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenCharacter(selectedNode.id)}
                  className="glass-btn-primary flex-1 px-3 py-1.5 text-xs font-medium"
                >
                  Open Profile
                </button>
                <button
                  type="button"
                  onClick={() => onEditCharacter(selectedNode)}
                  className="glass-btn px-2.5 py-1.5 text-xs font-medium"
                  title="Edit links"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              </div>

              <div>
                <div className="mb-2 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  Connections ({selectedNodePartners.length})
                </div>
                {selectedNodePartners.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedNodePartners.map(({edge, other}) => (
                      <button
                        key={edge.key}
                        type="button"
                        onClick={() => {
                          setSelectedNodeId(null);
                          setSelectedEdgeKey(edge.key);
                        }}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-900/8 bg-white/70 px-2.5 py-2 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <CharacterAvatar
                            name={other.name}
                            avatarUrl={other.avatarUrl}
                            avatarFrame={other.avatarFrame}
                            accentColor={other.accentColor}
                            className="h-7 w-7 shrink-0 rounded-full"
                            textClassName="text-[10px]"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                              {other.name}
                            </div>
                            <div className="truncate text-[10.5px] text-zinc-500 dark:text-zinc-400">
                              {edge.labels[0] ||
                                `${edge.sharedScenes.length} shared ${
                                  edge.sharedScenes.length === 1 ? 'scene' : 'scenes'
                                }`}
                            </div>
                          </div>
                        </div>
                        <span className="shrink-0 text-[10.5px] tabular-nums text-zinc-400">
                          {edge.sharedScenes.length > 0 ? `${edge.sharedScenes.length}w` : ''}
                          <ArrowUpRight className="inline h-3 w-3" />
                        </span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    No connections yet. Link characters or mention them together in a chapter.
                  </p>
                )}
              </div>
            </div>
          )}

          {selectedEdge && (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-[#007AFF] dark:text-[#5AC8FA]">
                    Connection
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    {charById.get(selectedEdge.sourceId)?.name} ↔{' '}
                    {charById.get(selectedEdge.targetId)?.name}
                  </div>
                  {selectedEdge.labels.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {selectedEdge.labels.map((lbl) => (
                        <span
                          key={lbl}
                          className="rounded-md bg-[#0071e3]/12 px-2 py-0.5 text-[10.5px] font-medium text-[#0058B8] dark:bg-[#5AC8FA]/18 dark:text-[#7DD3FC]"
                        >
                          {lbl}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEdgeKey(null)}
                  className="glass-icon-btn h-7 w-7 shrink-0"
                  aria-label="Close connection details"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                  <FileText className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Shared scenes ({selectedEdge.sharedScenes.length})
                </div>
                {selectedEdge.sharedScenes.length > 0 ? (
                  <div className="space-y-1">
                    {selectedEdge.sharedScenes.map((sc) => (
                      <button
                        key={sc.fileId}
                        type="button"
                        onClick={() => onOpenNote?.(sc.fileId)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-900/8 bg-white/70 px-2.5 py-1.5 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {sc.name}
                          </div>
                          {sc.folderPath && (
                            <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                              {sc.folderPath}
                            </div>
                          )}
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11.5px] text-zinc-500 dark:text-zinc-400">
                    No chapters mention both characters yet.
                  </p>
                )}
              </div>

              {selectedEdge.sharedEvents.length > 0 && (
                <div>
                  <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                    <Calendar className="h-3.5 w-3.5 text-indigo-500 dark:text-indigo-400" />
                    Shared timeline events ({selectedEdge.sharedEvents.length})
                  </div>
                  <div className="space-y-1">
                    {selectedEdge.sharedEvents.map((ev) => (
                      <button
                        key={`${ev.timelineId}-${ev.eventId}`}
                        type="button"
                        onClick={() => onOpenTimelineEvent(ev.timelineId, ev.eventId)}
                        className="flex w-full items-center justify-between gap-2 rounded-lg border border-zinc-900/8 bg-white/70 px-2.5 py-1.5 text-left transition-colors hover:bg-white dark:border-white/10 dark:bg-white/[0.06] dark:hover:bg-white/[0.12]"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                            {ev.title}
                          </div>
                          <div className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                            {ev.timelineName}
                            {ev.dateLabel ? ` · ${ev.dateLabel}` : ''}
                          </div>
                        </div>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
