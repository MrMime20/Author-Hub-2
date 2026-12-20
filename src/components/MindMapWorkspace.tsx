import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Crosshair,
  ExternalLink,
  GitBranch,
  GripVertical,
  Link2,
  Minus,
  Palette,
  Pencil,
  Plus,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterProfile,
  MindMap,
  MindMapCategory,
  MindMapEdge,
  MindMapEdgeStyle,
  MindMapNode,
  Timeline,
} from '../types.ts';
import {generateId} from '../utils/storage.ts';
import {CharacterAvatar} from './CharacterAvatar.tsx';

interface MindMapWorkspaceProps {
  mindMaps: MindMap[];
  activeMindMapId: string | null;
  characters: CharacterProfile[];
  timelines: Timeline[];
  onSelectMindMap: (id: string) => void;
  onChangeMindMaps: (next: MindMap[]) => void;
  onCreateMindMap: (name: string) => void;
  onDeleteMindMap: (map: MindMap) => void;
  onOpenCharacter: (characterId: string) => void;
  onOpenTimelineEvent: (timelineId: string, eventId: string) => void;
  onNotice: (text: string, tone?: 'info' | 'error') => void;
}

const COLOR_SWATCHES = [
  '#0071e3',
  '#c74b7b',
  '#2e6a50',
  '#7c4a9c',
  '#b8761b',
  '#dc2626',
  '#0891b2',
  '#64748b',
];

const EDGE_STYLE_OPTIONS: {id: MindMapEdgeStyle; label: string}[] = [
  {id: 'solid', label: 'Solid'},
  {id: 'dashed', label: 'Dashed'},
  {id: 'dotted', label: 'Dotted'},
  {id: 'bold', label: 'Bold'},
  {id: 'arrow', label: 'Arrow'},
];

const NODE_HALF_W = 88;
const NODE_HALF_H = 26;

function edgeDashArray(style: MindMapEdgeStyle): string | undefined {
  if (style === 'dashed') return '8 6';
  if (style === 'dotted') return '2 6';
  return undefined;
}

function trimLineToRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  padX: number,
  padY: number
): {x: number; y: number} {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return {x: x2, y: y2};
  const scaleX = Math.abs(dx) > 0.001 ? padX / Math.abs(dx) : Infinity;
  const scaleY = Math.abs(dy) > 0.001 ? padY / Math.abs(dy) : Infinity;
  const t = Math.min(scaleX, scaleY, 0.45);
  return {x: x2 - dx * t, y: y2 - dy * t};
}

export function MindMapWorkspace({
  mindMaps,
  activeMindMapId,
  characters,
  timelines,
  onSelectMindMap,
  onChangeMindMaps,
  onCreateMindMap,
  onDeleteMindMap,
  onOpenCharacter,
  onOpenTimelineEvent,
  onNotice,
}: MindMapWorkspaceProps) {
  const [pan, setPan] = useState({x: 0, y: 0});
  const [zoom, setZoom] = useState(1);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [cursorWorld, setCursorWorld] = useState<{x: number; y: number} | null>(null);

  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addTab, setAddTab] = useState<'custom' | 'characters' | 'events'>('custom');
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeCategoryId, setNewNodeCategoryId] = useState('');

  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLOR_SWATCHES[0]);

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [createMapOpen, setCreateMapOpen] = useState(false);
  const [createMapDraft, setCreateMapDraft] = useState('');

  const [edgeStyleDefault, setEdgeStyleDefault] = useState<MindMapEdgeStyle>('solid');

  const stageRef = useRef<HTMLDivElement>(null);
  const panDragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(
    null
  );
  const nodeDragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  const activeMap = useMemo(
    () => mindMaps.find((m) => m.id === activeMindMapId) ?? mindMaps[0] ?? null,
    [mindMaps, activeMindMapId]
  );

  const categoryMap = useMemo(
    () => new Map((activeMap?.categories ?? []).map((c) => [c.id, c])),
    [activeMap?.categories]
  );

  const characterMap = useMemo(
    () => new Map(characters.map((c) => [c.id, c])),
    [characters]
  );

  const allTimelineEvents = useMemo(
    () =>
      timelines.flatMap((tl) =>
        tl.events.map((ev) => ({timelineId: tl.id, timelineName: tl.name, event: ev}))
      ),
    [timelines]
  );

  useEffect(() => {
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setConnectingFromId(null);
    setAddMenuOpen(false);
  }, [activeMap?.id]);

  useEffect(() => {
    if (activeMap && activeMap.categories.length > 0 && !newNodeCategoryId) {
      setNewNodeCategoryId(activeMap.categories[0].id);
    }
  }, [activeMap, newNodeCategoryId]);

  const updateMap = useCallback(
    (updater: (m: MindMap) => MindMap) => {
      if (!activeMap) return;
      const now = new Date().toISOString();
      onChangeMindMaps(
        mindMaps.map((m) => (m.id === activeMap.id ? {...updater(m), updatedAt: now} : m))
      );
    },
    [activeMap, mindMaps, onChangeMindMaps]
  );

  const updateMapRef = useRef(updateMap);
  updateMapRef.current = updateMap;

  const screenToWorld = useCallback((clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return {x: 0, y: 0};
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    return {
      x: (clientX - rect.left - cx - panRef.current.x) / zoomRef.current,
      y: (clientY - rect.top - cy - panRef.current.y) / zoomRef.current,
    };
  }, []);

  // Global Pointer Listeners for smooth node dragging and canvas panning on web & touch
  useEffect(() => {
    const handleMove = (e: PointerEvent) => {
      if (nodeDragRef.current) {
        const d = nodeDragRef.current;
        const dx = (e.clientX - d.startClientX) / zoomRef.current;
        const dy = (e.clientY - d.startClientY) / zoomRef.current;
        updateMapRef.current((m) => ({
          ...m,
          nodes: m.nodes.map((n) =>
            n.id === d.nodeId ? {...n, x: Math.round(d.origX + dx), y: Math.round(d.origY + dy)} : n
          ),
        }));
        return;
      }
      if (panDragRef.current) {
        const p = panDragRef.current;
        setPan({x: p.origX + (e.clientX - p.startX), y: p.origY + (e.clientY - p.startY)});
        return;
      }
      if (connectingFromId) {
        setCursorWorld(screenToWorld(e.clientX, e.clientY));
      }
    };

    const handleUp = () => {
      if (nodeDragRef.current || panDragRef.current) {
        document.body.style.userSelect = '';
        document.body.style.cursor = '';
      }
      nodeDragRef.current = null;
      panDragRef.current = null;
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
  }, [connectingFromId, screenToWorld]);

  const startNodeDrag = (e: React.PointerEvent, node: MindMapNode) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
    nodeDragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
  };

  const startPan = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-mm-interactive]')) return;
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    if (connectingFromId) {
      setConnectingFromId(null);
      setCursorWorld(null);
    }
    panDragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pan.x,
      origY: pan.y,
    };
    document.body.style.userSelect = 'none';
    document.body.style.cursor = 'grabbing';
  };

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.09 : 0.92;
    setZoom((prev) => Math.max(0.4, Math.min(2.2, Number((prev * factor).toFixed(2)))));
  };

  const resetView = () => {
    setPan({x: 0, y: 0});
    setZoom(1);
  };

  const nextNodePosition = () => {
    const count = activeMap?.nodes.length ?? 0;
    const angle = count * 1.15;
    const radius = Math.min(260, 45 + count * 28);
    return {
      x: Math.round(Math.cos(angle) * radius - pan.x / zoom),
      y: Math.round(Math.sin(angle) * radius - pan.y / zoom),
    };
  };

  const handleAddCustomNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMap) return;
    const label = newNodeLabel.trim();
    if (!label) return;
    const pos = nextNodePosition();
    const catId = newNodeCategoryId || activeMap.categories[0]?.id || 'cat-idea';
    const node: MindMapNode = {
      id: generateId('mmn'),
      label,
      categoryId: catId,
      x: pos.x,
      y: pos.y,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}));
    setNewNodeLabel('');
    setSelectedNodeId(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${label}" to mind map.`);
  };

  const handleImportCharacter = (char: CharacterProfile) => {
    if (!activeMap) return;
    const existing = activeMap.nodes.find((n) => n.linkedCharacterId === char.id);
    if (existing) {
      setSelectedNodeId(existing.id);
      setAddMenuOpen(false);
      onNotice(`"${char.name}" is already on this map.`);
      return;
    }
    const charCat =
      activeMap.categories.find((c) => c.name.toLowerCase() === 'character') ??
      activeMap.categories[0];
    const pos = nextNodePosition();
    const node: MindMapNode = {
      id: generateId('mmn'),
      label: char.name,
      notes: char.role || '',
      categoryId: charCat?.id ?? 'cat-character',
      x: pos.x,
      y: pos.y,
      linkedCharacterId: char.id,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}));
    setSelectedNodeId(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${char.name}" to mind map.`);
  };

  const handleImportEvent = (timelineId: string, ev: Timeline['events'][number]) => {
    if (!activeMap) return;
    const existing = activeMap.nodes.find((n) => n.linkedEventId === ev.id);
    if (existing) {
      setSelectedNodeId(existing.id);
      setAddMenuOpen(false);
      onNotice(`"${ev.title}" is already on this map.`);
      return;
    }
    const evCat =
      activeMap.categories.find((c) => c.name.toLowerCase() === 'event') ??
      activeMap.categories[0];
    const pos = nextNodePosition();
    const node: MindMapNode = {
      id: generateId('mmn'),
      label: ev.title,
      notes: ev.dateLabel ? `${ev.dateLabel}${ev.summary ? ' — ' + ev.summary : ''}` : ev.summary,
      categoryId: evCat?.id ?? 'cat-event',
      x: pos.x,
      y: pos.y,
      linkedEventId: ev.id,
      linkedTimelineId: timelineId,
    };
    updateMap((m) => ({...m, nodes: [...m.nodes, node]}));
    setSelectedNodeId(node.id);
    setAddMenuOpen(false);
    onNotice(`Added "${ev.title}" to mind map.`);
  };

  const handleConnectClick = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (!activeMap) return;
    if (!connectingFromId) {
      setConnectingFromId(nodeId);
      setSelectedNodeId(null);
      setSelectedEdgeId(null);
      return;
    }
    if (connectingFromId === nodeId) {
      setConnectingFromId(null);
      setCursorWorld(null);
      return;
    }
    const duplicate = activeMap.edges.some(
      (ed) =>
        (ed.fromId === connectingFromId && ed.toId === nodeId) ||
        (ed.fromId === nodeId && ed.toId === connectingFromId)
    );
    if (duplicate) {
      onNotice('Those two nodes are already connected.');
      setConnectingFromId(null);
      setCursorWorld(null);
      return;
    }
    const fromNode = activeMap.nodes.find((n) => n.id === connectingFromId);
    const fromCat = fromNode ? categoryMap.get(fromNode.categoryId) : undefined;
    const edge: MindMapEdge = {
      id: generateId('mme'),
      fromId: connectingFromId,
      toId: nodeId,
      style: edgeStyleDefault,
      color: fromCat?.color ?? '#0071e3',
      label: '',
    };
    updateMap((m) => ({...m, edges: [...m.edges, edge]}));
    setConnectingFromId(null);
    setCursorWorld(null);
    setSelectedEdgeId(edge.id);
  };

  const handleNodeBodyClick = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    if (connectingFromId) {
      handleConnectClick(e, nodeId);
      return;
    }
    setSelectedNodeId(nodeId);
    setSelectedEdgeId(null);
  };

  const handleDeleteNode = (nodeId: string) => {
    updateMap((m) => ({
      ...m,
      nodes: m.nodes.filter((n) => n.id !== nodeId),
      edges: m.edges.filter((ed) => ed.fromId !== nodeId && ed.toId !== nodeId),
    }));
    setSelectedNodeId(null);
  };

  const handleDeleteEdge = (edgeId: string) => {
    updateMap((m) => ({...m, edges: m.edges.filter((ed) => ed.id !== edgeId)}));
    setSelectedEdgeId(null);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name || !activeMap) return;
    const cat: MindMapCategory = {id: generateId('mmc'), name, color: newCatColor};
    updateMap((m) => ({...m, categories: [...m.categories, cat]}));
    setNewCatName('');
    setNewNodeCategoryId(cat.id);
  };

  const selectedNode = activeMap?.nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = activeMap?.edges.find((ed) => ed.id === selectedEdgeId) ?? null;
  const connectingSource = activeMap?.nodes.find((n) => n.id === connectingFromId) ?? null;

  if (!activeMap) {
    return (
      <div className="animate-glass-note flex h-full flex-col items-center justify-center p-8 text-center">
        <span className="glass-btn flex h-14 w-14 items-center justify-center rounded-3xl text-zinc-600 dark:text-zinc-200">
          <Share2 className="h-6 w-6" />
        </span>
        <h2
          className="mt-4 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50"
          style={{fontFamily: 'var(--font-display)'}}
        >
          No mind maps yet
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-zinc-600 dark:text-zinc-300/80">
          Connect characters, events, places, and factions visually with color-coded categories and custom line styles.
        </p>
        <button
          type="button"
          onClick={() => onCreateMindMap('Story Web')}
          className="glass-btn-primary mt-5 px-5 py-2 text-sm font-medium"
        >
          <Plus className="h-4 w-4" />
          New Mind Map
        </button>
      </div>
    );
  }

  return (
    <div className="animate-glass-note relative flex h-full min-h-0 flex-col overflow-hidden">
      {/* Top Toolbar */}
      <div className="shrink-0 border-b border-white/35 px-4 py-2.5 sm:px-5 dark:border-white/10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Map Selector */}
          <div className="flex min-w-0 items-center gap-1.5">
            <select
              value={activeMap.id}
              onChange={(e) => onSelectMindMap(e.target.value)}
              aria-label="Choose mind map"
              className="glass-input max-w-[190px] cursor-pointer py-1.5 pl-3 pr-7 text-sm font-semibold text-zinc-900 outline-none dark:text-zinc-50"
              style={{fontFamily: 'var(--font-display)'}}
            >
              {mindMaps.map((m) => (
                <option
                  key={m.id}
                  value={m.id}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  {m.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setCreateMapDraft('');
                setCreateMapOpen(true);
              }}
              title="New mind map"
              aria-label="New mind map"
              className="glass-icon-btn h-7 w-7"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setRenameDraft(activeMap.name);
                setRenameOpen(true);
              }}
              title="Rename mind map"
              aria-label="Rename mind map"
              className="glass-icon-btn h-7 w-7"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            {mindMaps.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteMindMap(activeMap)}
                title="Delete mind map"
                aria-label="Delete mind map"
                className="glass-icon-btn h-7 w-7 hover:!bg-red-500/20 hover:!text-red-600 dark:hover:!text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <select
              value={edgeStyleDefault}
              onChange={(e) => setEdgeStyleDefault(e.target.value as MindMapEdgeStyle)}
              aria-label="Default line style"
              title="Default connection line style"
              className="glass-input hidden cursor-pointer py-1.5 pl-2.5 pr-6 text-xs text-zinc-700 outline-none sm:block dark:text-zinc-200"
            >
              {EDGE_STYLE_OPTIONS.map((opt) => (
                <option
                  key={opt.id}
                  value={opt.id}
                  className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                >
                  Line: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setCategoriesOpen(true)}
              className="glass-btn px-3 py-1.5 text-xs font-medium"
            >
              <Palette className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Categories</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setAddMenuOpen((prev) => !prev)}
                className="glass-btn-primary px-3.5 py-1.5 text-xs font-medium"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Node
              </button>

              {addMenuOpen && (
                <div
                  data-mm-interactive
                  className="absolute right-0 top-10 z-30 w-72 rounded-2xl border border-white/60 bg-white/92 p-3 shadow-[0_24px_56px_-16px_rgba(15,23,42,0.35)] backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/95"
                >
                  <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl bg-zinc-900/[0.06] p-1 dark:bg-white/[0.08]">
                    {(
                      [
                        {id: 'custom', label: 'Custom'},
                        {id: 'characters', label: 'Cast'},
                        {id: 'events', label: 'Events'},
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setAddTab(tab.id)}
                        className={`rounded-lg py-1 text-[11.5px] font-medium transition-colors ${
                          addTab === tab.id
                            ? 'bg-white text-[#0058B8] shadow-sm dark:bg-white/20 dark:text-white'
                            : 'text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {addTab === 'custom' ? (
                    <form onSubmit={handleAddCustomNode} className="space-y-2.5">
                      <input
                        type="text"
                        autoFocus
                        value={newNodeLabel}
                        onChange={(e) => setNewNodeLabel(e.target.value)}
                        placeholder="Node name (place, faction, idea...)"
                        className="glass-input w-full px-3 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                      />
                      <select
                        value={newNodeCategoryId}
                        onChange={(e) => setNewNodeCategoryId(e.target.value)}
                        className="glass-input w-full cursor-pointer px-3 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                      >
                        {activeMap.categories.map((cat) => (
                          <option
                            key={cat.id}
                            value={cat.id}
                            className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {cat.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!newNodeLabel.trim()}
                        className="glass-btn-primary w-full py-1.5 text-xs font-medium disabled:opacity-45"
                      >
                        Place on Canvas
                      </button>
                    </form>
                  ) : addTab === 'characters' ? (
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {characters.length === 0 ? (
                        <p className="py-4 text-center text-xs text-zinc-500">
                          No characters added yet.
                        </p>
                      ) : (
                        characters.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleImportCharacter(c)}
                            className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.1]"
                          >
                            <CharacterAvatar
                              name={c.name}
                              avatarUrl={c.avatarUrl}
                              accentColor={c.accentColor}
                              className="h-6 w-6 shrink-0 rounded-full"
                              textClassName="text-[9px]"
                            />
                            <span className="truncate font-medium">{c.name}</span>
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="max-h-56 space-y-1 overflow-y-auto">
                      {allTimelineEvents.length === 0 ? (
                        <p className="py-4 text-center text-xs text-zinc-500">
                          No timeline events yet.
                        </p>
                      ) : (
                        allTimelineEvents.map(({timelineId, timelineName, event}) => (
                          <button
                            key={event.id}
                            type="button"
                            onClick={() => handleImportEvent(timelineId, event)}
                            className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-xs text-zinc-800 hover:bg-zinc-900/[0.06] dark:text-zinc-100 dark:hover:bg-white/[0.1]"
                          >
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{backgroundColor: event.color}}
                            />
                            <span className="min-w-0 flex-1 truncate">
                              <span className="block truncate font-medium">{event.title}</span>
                              <span className="block truncate text-[10px] text-zinc-500">
                                {event.dateLabel ? `${event.dateLabel} · ` : ''}
                                {timelineName}
                              </span>
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden items-center gap-0.5 rounded-full bg-zinc-900/[0.06] p-0.5 md:flex dark:bg-white/[0.08]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.4, Number((z - 0.15).toFixed(2))))}
                aria-label="Zoom out"
                className="glass-icon-btn h-6 w-6"
              >
                <Minus className="h-3 w-3" />
              </button>
              <span className="w-10 text-center text-[11px] font-medium tabular-nums text-zinc-700 dark:text-zinc-200">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                aria-label="Zoom in"
                className="glass-icon-btn h-6 w-6"
              >
                <Plus className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={resetView}
                title="Reset view"
                aria-label="Reset view"
                className="glass-icon-btn h-6 w-6"
              >
                <Crosshair className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Category Color Legend */}
        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-zinc-600 dark:text-zinc-300/80">
          {activeMap.categories.map((cat) => (
            <span key={cat.id} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{backgroundColor: cat.color}}
                aria-hidden="true"
              />
              <span>{cat.name}</span>
            </span>
          ))}
        </div>
      </div>

      {/* Connecting Mode Banner */}
      {connectingSource && (
        <div className="absolute left-1/2 top-24 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#007AFF]/45 bg-white/92 px-4 py-1.5 text-xs font-medium text-zinc-900 shadow-lg backdrop-blur-xl dark:border-[#5AC8FA]/45 dark:bg-zinc-900/92 dark:text-zinc-50">
          <Link2 className="h-3.5 w-3.5 text-[#007AFF] dark:text-[#5AC8FA]" />
          <span>
            Tap another node to connect from <strong>{connectingSource.label}</strong>
          </span>
          <button
            type="button"
            onClick={() => {
              setConnectingFromId(null);
              setCursorWorld(null);
            }}
            className="text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            Cancel
          </button>
        </div>
      )}

      {/* Interactive Pan/Zoom Stage */}
      <div
        ref={stageRef}
        onPointerDown={startPan}
        onWheel={handleWheel}
        className="relative min-h-0 flex-1 cursor-grab overflow-hidden active:cursor-grabbing"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgba(120,130,150,0.28) 1px, transparent 1px)',
          backgroundSize: `${Math.round(24 * zoom)}px ${Math.round(24 * zoom)}px`,
          backgroundPosition: `${Math.round(pan.x)}px ${Math.round(pan.y)}px`,
          touchAction: 'none',
        }}
      >
        {/* Empty canvas prompt */}
        {activeMap.nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6 text-center">
            <Share2 className="mb-3 h-8 w-8 text-zinc-400/70" />
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              Start mapping your story
            </p>
            <p className="mt-1 max-w-xs text-xs text-zinc-500 dark:text-zinc-400">
              Click <strong>Add Node</strong> to drop characters, events, or custom places, then use the link icon on any node to draw connections.
            </p>
          </div>
        )}

        {/* World Layer centered in stage */}
        <div
          className="absolute left-1/2 top-1/2"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: '0 0',
          }}
        >
          {/* SVG Connections Layer */}
          <svg
            className="pointer-events-none absolute -left-[2000px] -top-[2000px] overflow-visible"
            width={4000}
            height={4000}
            viewBox="-2000 -2000 4000 4000"
          >
            <defs>
              {activeMap.edges.map((edge) =>
                edge.style === 'arrow' ? (
                  <marker
                    key={`marker-${edge.id}`}
                    id={`mm-arrow-${edge.id}`}
                    markerWidth="10"
                    markerHeight="10"
                    refX="8"
                    refY="3.5"
                    orient="auto"
                    markerUnits="strokeWidth"
                  >
                    <polygon points="0 0, 9 3.5, 0 7" fill={edge.color} />
                  </marker>
                ) : null
              )}
            </defs>

            {activeMap.edges.map((edge) => {
              const from = activeMap.nodes.find((n) => n.id === edge.fromId);
              const to = activeMap.nodes.find((n) => n.id === edge.toId);
              if (!from || !to) return null;
              const isSelected = selectedEdgeId === edge.id;
              const end =
                edge.style === 'arrow'
                  ? trimLineToRect(from.x, from.y, to.x, to.y, NODE_HALF_W + 6, NODE_HALF_H + 6)
                  : {x: to.x, y: to.y};
              const midX = (from.x + to.x) / 2;
              const midY = (from.y + to.y) / 2;

              return (
                <g key={edge.id} className="pointer-events-auto cursor-pointer" data-mm-interactive>
                  {/* Generous invisible hit area for mouse & touch */}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="transparent"
                    strokeWidth={18}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }}
                  />
                  {/* Selection glow */}
                  {isSelected && (
                    <line
                      x1={from.x}
                      y1={from.y}
                      x2={end.x}
                      y2={end.y}
                      stroke={edge.color}
                      strokeWidth={edge.style === 'bold' ? 10 : 8}
                      strokeOpacity={0.28}
                      strokeLinecap="round"
                    />
                  )}
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={end.x}
                    y2={end.y}
                    stroke={edge.color}
                    strokeWidth={edge.style === 'bold' ? 4 : 2.25}
                    strokeDasharray={edgeDashArray(edge.style)}
                    strokeLinecap="round"
                    markerEnd={edge.style === 'arrow' ? `url(#mm-arrow-${edge.id})` : undefined}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedEdgeId(edge.id);
                      setSelectedNodeId(null);
                    }}
                  />
                  {edge.label && (
                    <g
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeId(null);
                      }}
                    >
                      <rect
                        x={midX - Math.max(24, edge.label.length * 3.8 + 10)}
                        y={midY - 10}
                        width={Math.max(48, edge.label.length * 7.6 + 20)}
                        height={20}
                        rx={10}
                        fill="rgba(24, 24, 30, 0.86)"
                        stroke={edge.color}
                        strokeWidth={1}
                      />
                      <text
                        x={midX}
                        y={midY + 3.5}
                        textAnchor="middle"
                        fontSize={10.5}
                        fontWeight={600}
                        fill="#f8fafc"
                      >
                        {edge.label}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}

            {/* Live dashed connection preview */}
            {connectingSource && cursorWorld && (
              <line
                x1={connectingSource.x}
                y1={connectingSource.y}
                x2={cursorWorld.x}
                y2={cursorWorld.y}
                stroke="#007AFF"
                strokeWidth={2}
                strokeDasharray="6 6"
                strokeLinecap="round"
              />
            )}
          </svg>

          {/* Nodes Layer */}
          {activeMap.nodes.map((node) => {
            const cat = categoryMap.get(node.categoryId);
            const color = cat?.color ?? '#0071e3';
            const isSelected = selectedNodeId === node.id;
            const isSource = connectingFromId === node.id;
            const linkedChar = node.linkedCharacterId
              ? characterMap.get(node.linkedCharacterId)
              : undefined;

            return (
              <div
                key={node.id}
                data-mm-interactive
                onClick={(e) => handleNodeBodyClick(e, node.id)}
                className={`group absolute flex w-[176px] -translate-x-1/2 -translate-y-1/2 select-none items-center gap-1.5 rounded-2xl border px-2 py-2 shadow-[0_10px_28px_-12px_rgba(15,23,42,0.32)] backdrop-blur-xl transition-shadow ${
                  isSelected || isSource
                    ? 'ring-2 ring-[#007AFF] dark:ring-[#5AC8FA]'
                    : 'hover:shadow-[0_14px_34px_-12px_rgba(15,23,42,0.42)]'
                } bg-white/88 text-zinc-900 dark:bg-zinc-900/88 dark:text-zinc-50`}
                style={{
                  left: node.x,
                  top: node.y,
                  borderColor: `${color}88`,
                }}
              >
                {/* Explicit Drag Handle */}
                <button
                  type="button"
                  onPointerDown={(e) => startNodeDrag(e, node)}
                  onClick={(e) => e.stopPropagation()}
                  title={`Move ${node.label}`}
                  aria-label={`Move ${node.label}`}
                  style={{touchAction: 'none'}}
                  className="flex h-7 w-5 shrink-0 cursor-grab items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-900/[0.08] hover:text-zinc-700 active:cursor-grabbing dark:hover:bg-white/[0.1] dark:hover:text-zinc-200"
                >
                  <GripVertical className="h-3.5 w-3.5" />
                </button>

                {linkedChar ? (
                  <CharacterAvatar
                    name={linkedChar.name}
                    avatarUrl={linkedChar.avatarUrl}
                    accentColor={linkedChar.accentColor}
                    className="h-6 w-6 shrink-0 rounded-full"
                    textClassName="text-[9px]"
                  />
                ) : (
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{backgroundColor: color}}
                    aria-hidden="true"
                  />
                )}

                <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold leading-tight">
                  {node.label}
                </span>

                {/* Explicit Connect Handle */}
                <button
                  type="button"
                  onClick={(e) => handleConnectClick(e, node.id)}
                  title={isSource ? 'Cancel connection' : `Connect from ${node.label}`}
                  aria-label={`Connect from ${node.label}`}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors ${
                    isSource
                      ? 'bg-[#007AFF] text-white'
                      : 'text-zinc-400 hover:bg-[#007AFF]/15 hover:text-[#007AFF] dark:hover:text-[#5AC8FA]'
                  }`}
                >
                  <Link2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>

        {/* Floating Inspector for Selected Node */}
        {selectedNode && (
          <div
            data-mm-interactive
            className="absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/92 p-3.5 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.35)] backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/94"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Node
              </span>
              <button
                type="button"
                onClick={() => setSelectedNodeId(null)}
                aria-label="Close inspector"
                className="glass-icon-btn h-6 w-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                value={selectedNode.label}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    nodes: m.nodes.map((n) =>
                      n.id === selectedNode.id ? {...n, label: e.target.value} : n
                    ),
                  }))
                }
                aria-label="Node label"
                className="glass-input w-full px-2.5 py-1.5 text-xs font-medium text-zinc-900 outline-none dark:text-zinc-100"
              />
              <select
                value={selectedNode.categoryId}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    nodes: m.nodes.map((n) =>
                      n.id === selectedNode.id ? {...n, categoryId: e.target.value} : n
                    ),
                  }))
                }
                aria-label="Node category"
                className="glass-input w-full cursor-pointer px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              >
                {activeMap.categories.map((cat) => (
                  <option
                    key={cat.id}
                    value={cat.id}
                    className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                  >
                    {cat.name}
                  </option>
                ))}
              </select>
              <textarea
                rows={3}
                value={selectedNode.notes ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    nodes: m.nodes.map((n) =>
                      n.id === selectedNode.id ? {...n, notes: e.target.value} : n
                    ),
                  }))
                }
                placeholder="Notes..."
                className="glass-input w-full resize-none px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />

              {selectedNode.linkedCharacterId && (
                <button
                  type="button"
                  onClick={() => onOpenCharacter(selectedNode.linkedCharacterId!)}
                  className="glass-btn w-full py-1.5 text-xs font-medium"
                >
                  <Users className="h-3.5 w-3.5" />
                  Open Character
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </button>
              )}

              {selectedNode.linkedEventId && selectedNode.linkedTimelineId && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenTimelineEvent(selectedNode.linkedTimelineId!, selectedNode.linkedEventId!)
                  }
                  className="glass-btn w-full py-1.5 text-xs font-medium"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  Open Event
                  <ExternalLink className="h-3 w-3 opacity-60" />
                </button>
              )}

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={(e) => handleConnectClick(e, selectedNode.id)}
                  className="glass-btn flex-1 py-1.5 text-xs font-medium"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                  Connect
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteNode(selectedNode.id)}
                  aria-label="Delete node"
                  className="glass-btn h-8 w-8 p-0 text-red-600 hover:!bg-red-500/15 dark:text-red-400"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Inspector for Selected Edge */}
        {selectedEdge && (
          <div
            data-mm-interactive
            className="absolute right-3 top-3 z-20 w-64 rounded-2xl border border-white/60 bg-white/92 p-3.5 shadow-[0_20px_50px_-16px_rgba(15,23,42,0.35)] backdrop-blur-2xl dark:border-white/15 dark:bg-zinc-900/94"
          >
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                Connection
              </span>
              <button
                type="button"
                onClick={() => setSelectedEdgeId(null)}
                aria-label="Close connection editor"
                className="glass-icon-btn h-6 w-6"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="space-y-2.5">
              <input
                type="text"
                value={selectedEdge.label ?? ''}
                onChange={(e) =>
                  updateMap((m) => ({
                    ...m,
                    edges: m.edges.map((ed) =>
                      ed.id === selectedEdge.id ? {...ed, label: e.target.value} : ed
                    ),
                  }))
                }
                placeholder="Label (e.g. rival, caused, ally)"
                className="glass-input w-full px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />
              <div>
                <span className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Line style
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {EDGE_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateMap((m) => ({
                          ...m,
                          edges: m.edges.map((ed) =>
                            ed.id === selectedEdge.id ? {...ed, style: opt.id} : ed
                          ),
                        }))
                      }
                      className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition-colors ${
                        selectedEdge.style === opt.id
                          ? 'border-[#007AFF] bg-[#007AFF]/12 text-[#0058B8] dark:border-[#5AC8FA] dark:text-[#5AC8FA]'
                          : 'border-zinc-900/10 text-zinc-600 hover:bg-zinc-900/[0.05] dark:border-white/12 dark:text-zinc-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Color
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() =>
                        updateMap((m) => ({
                          ...m,
                          edges: m.edges.map((ed) =>
                            ed.id === selectedEdge.id ? {...ed, color: swatch} : ed
                          ),
                        }))
                      }
                      aria-label={`Color ${swatch}`}
                      className={`h-6 w-6 rounded-full transition-transform ${
                        selectedEdge.color === swatch ? 'scale-110 ring-2 ring-zinc-900/60 dark:ring-white' : ''
                      }`}
                      style={{backgroundColor: swatch}}
                    />
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteEdge(selectedEdge.id)}
                className="glass-btn w-full py-1.5 text-xs font-medium text-red-600 hover:!bg-red-500/15 dark:text-red-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Line
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Categories Modal */}
      {categoriesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setCategoriesOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-white/55 bg-white/95 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h3
                className="text-lg font-semibold text-zinc-900 dark:text-zinc-50"
                style={{fontFamily: 'var(--font-display)'}}
              >
                Mind Map Categories
              </h3>
              <button
                type="button"
                onClick={() => setCategoriesOpen(false)}
                className="glass-icon-btn h-7 w-7"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-60 space-y-2 overflow-y-auto">
              {activeMap.categories.map((cat) => (
                <div key={cat.id} className="flex items-center gap-2">
                  <input
                    type="color"
                    value={cat.color}
                    onChange={(e) =>
                      updateMap((m) => ({
                        ...m,
                        categories: m.categories.map((c) =>
                          c.id === cat.id ? {...c, color: e.target.value} : c
                        ),
                      }))
                    }
                    aria-label={`Color for ${cat.name}`}
                    className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={cat.name}
                    onChange={(e) =>
                      updateMap((m) => ({
                        ...m,
                        categories: m.categories.map((c) =>
                          c.id === cat.id ? {...c, name: e.target.value} : c
                        ),
                      }))
                    }
                    className="glass-input flex-1 px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
                  />
                  {activeMap.categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateMap((m) => ({
                          ...m,
                          categories: m.categories.filter((c) => c.id !== cat.id),
                        }))
                      }
                      aria-label={`Delete ${cat.name}`}
                      className="glass-icon-btn h-7 w-7 hover:!text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <form onSubmit={handleAddCategory} className="mt-4 flex items-center gap-2 border-t border-zinc-900/10 pt-3 dark:border-white/10">
              <input
                type="color"
                value={newCatColor}
                onChange={(e) => setNewCatColor(e.target.value)}
                className="h-8 w-8 shrink-0 cursor-pointer rounded-lg border-0 bg-transparent p-0"
                aria-label="New category color"
              />
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category..."
                className="glass-input flex-1 px-2.5 py-1.5 text-xs text-zinc-900 outline-none dark:text-zinc-100"
              />
              <button
                type="submit"
                disabled={!newCatName.trim()}
                className="glass-btn-primary px-3 py-1.5 text-xs font-medium disabled:opacity-45"
              >
                Add
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rename Mind Map Modal */}
      {renameOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setRenameOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = renameDraft.trim();
              if (!next) return;
              updateMap((m) => ({...m, name: next}));
              setRenameOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/95 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              Rename Mind Map
            </h3>
            <input
              type="text"
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="glass-input w-full px-3 py-2 text-sm text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameOpen(false)}
                className="glass-btn px-3.5 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Mind Map Modal */}
      {createMapOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-sm"
          onClick={() => setCreateMapOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const next = createMapDraft.trim();
              if (!next) return;
              onCreateMindMap(next);
              setCreateMapOpen(false);
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-3xl border border-white/55 bg-white/95 p-5 shadow-2xl dark:border-white/15 dark:bg-zinc-900/95"
          >
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
              New Mind Map
            </h3>
            <input
              type="text"
              autoFocus
              value={createMapDraft}
              onChange={(e) => setCreateMapDraft(e.target.value)}
              placeholder="e.g. Character Web, Book 1 Arc..."
              className="glass-input w-full px-3 py-2 text-sm text-zinc-900 outline-none dark:text-zinc-100"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateMapOpen(false)}
                className="glass-btn px-3.5 py-1.5 text-xs font-medium"
              >
                Cancel
              </button>
              <button type="submit" className="glass-btn-primary px-4 py-1.5 text-xs font-medium">
                Create
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
